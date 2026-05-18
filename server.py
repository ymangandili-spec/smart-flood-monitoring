from __future__ import annotations

import json
import hashlib
import random
import re
import secrets
import sqlite3
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse


ROOT = Path(__file__).parent
DB_PATH = ROOT / "flood_monitoring.db"
HOST = "0.0.0.0"
PORT = 8000
SESSIONS: dict[str, str] = {}
BINDING_CODE_PATTERN = re.compile(r"^FS-\d{4}$")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS sensors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                location TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                warning_level REAL NOT NULL,
                critical_level REAL NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sensor_id INTEGER NOT NULL,
                water_level REAL NOT NULL,
                recorded_at TEXT NOT NULL,
                device_id INTEGER,
                distance_cm REAL,
                water_depth_cm REAL,
                status TEXT,
                FOREIGN KEY(sensor_id) REFERENCES sensors(id)
            );

            CREATE TABLE IF NOT EXISTS devices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sensor_id INTEGER NOT NULL UNIQUE,
                sensor_name TEXT NOT NULL,
                location TEXT NOT NULL,
                binding_code TEXT NOT NULL UNIQUE,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL,
                FOREIGN KEY(sensor_id) REFERENCES sensors(id)
            );

            CREATE TABLE IF NOT EXISTS evacuation_centers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                address TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                capacity INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS routes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                from_area TEXT NOT NULL,
                to_center_id INTEGER NOT NULL,
                instructions TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                FOREIGN KEY(to_center_id) REFERENCES evacuation_centers(id)
            );

            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sensor_id INTEGER NOT NULL,
                severity TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(sensor_id) REFERENCES sensors(id)
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS residents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                contact_number TEXT NOT NULL,
                barangay TEXT NOT NULL,
                address TEXT NOT NULL,
                household_size INTEGER NOT NULL DEFAULT 1,
                senior_count INTEGER NOT NULL DEFAULT 0,
                child_count INTEGER NOT NULL DEFAULT 0,
                pwd_count INTEGER NOT NULL DEFAULT 0,
                pregnant_count INTEGER NOT NULL DEFAULT 0,
                risk_level TEXT NOT NULL DEFAULT 'safe',
                evacuation_status TEXT NOT NULL DEFAULT 'not_evacuated',
                assigned_center_id INTEGER,
                emergency_contact TEXT,
                FOREIGN KEY(assigned_center_id) REFERENCES evacuation_centers(id)
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                resident_id INTEGER NOT NULL,
                alert_id INTEGER NOT NULL,
                message TEXT NOT NULL,
                delivery_status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(resident_id) REFERENCES residents(id),
                FOREIGN KEY(alert_id) REFERENCES alerts(id)
            );
            """
        )

        sensor_count = conn.execute("SELECT COUNT(*) FROM sensors").fetchone()[0]
        sensor_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(sensors)").fetchall()
        }
        if "is_active" not in sensor_columns:
            conn.execute("ALTER TABLE sensors ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1")
        reading_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(readings)").fetchall()
        }
        for column, ddl in {
            "device_id": "ALTER TABLE readings ADD COLUMN device_id INTEGER",
            "distance_cm": "ALTER TABLE readings ADD COLUMN distance_cm REAL",
            "water_depth_cm": "ALTER TABLE readings ADD COLUMN water_depth_cm REAL",
            "status": "ALTER TABLE readings ADD COLUMN status TEXT",
        }.items():
            if column not in reading_columns:
                conn.execute(ddl)
        resident_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(residents)").fetchall()
        }
        for column, ddl in {
            "household_size": "ALTER TABLE residents ADD COLUMN household_size INTEGER NOT NULL DEFAULT 1",
            "senior_count": "ALTER TABLE residents ADD COLUMN senior_count INTEGER NOT NULL DEFAULT 0",
            "child_count": "ALTER TABLE residents ADD COLUMN child_count INTEGER NOT NULL DEFAULT 0",
            "pwd_count": "ALTER TABLE residents ADD COLUMN pwd_count INTEGER NOT NULL DEFAULT 0",
            "pregnant_count": "ALTER TABLE residents ADD COLUMN pregnant_count INTEGER NOT NULL DEFAULT 0",
            "risk_level": "ALTER TABLE residents ADD COLUMN risk_level TEXT NOT NULL DEFAULT 'safe'",
            "evacuation_status": "ALTER TABLE residents ADD COLUMN evacuation_status TEXT NOT NULL DEFAULT 'not_evacuated'",
            "assigned_center_id": "ALTER TABLE residents ADD COLUMN assigned_center_id INTEGER",
            "emergency_contact": "ALTER TABLE residents ADD COLUMN emergency_contact TEXT",
        }.items():
            if column not in resident_columns:
                conn.execute(ddl)
        if sensor_count == 0:
            conn.executemany(
                """
                INSERT INTO sensors
                (name, location, latitude, longitude, warning_level, critical_level)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    ("Rio Grande Sensor", "Poblacion Riverside", 7.0520, 124.6720, 0.5, 1.0),
                    ("Lowland Sensor", "Fort Pikit Lowland", 7.0355, 124.6812, 1.2, 1.9),
                    ("Bridge Sensor", "National Highway Bridge", 7.0444, 124.6890, 1.4, 2.0),
                ],
            )

        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if user_count == 0:
            conn.execute(
                """
                INSERT INTO users (username, password_hash, full_name, role)
                VALUES (?, ?, ?, ?)
                """,
                ("admin", hash_password("admin123"), "MDRRMO Administrator", "admin"),
            )
            conn.executemany(
                """
                INSERT INTO evacuation_centers
                (name, address, latitude, longitude, capacity)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    ("Pikit Central School", "Poblacion, Pikit", 7.0507, 124.6751, 450),
                    ("Municipal Gymnasium", "Municipal Compound, Pikit", 7.0518, 124.6737, 600),
                    ("Fort Pikit Covered Court", "Fort Pikit, Pikit", 7.0376, 124.6797, 300),
                ],
            )

            conn.executemany(
                """
                INSERT INTO routes
                (name, from_area, to_center_id, instructions, status)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        "Riverside Route A",
                        "Poblacion Riverside",
                        1,
                        "Proceed to Maharlika Highway, turn east at the public market, continue to Pikit Central School.",
                        "open",
                    ),
                    (
                        "Lowland Route B",
                        "Fort Pikit Lowland",
                        3,
                        "Use the barangay road toward Fort Pikit Covered Court. Avoid creek-side footpaths.",
                        "open",
                    ),
                    (
                        "Bridge Route C",
                        "National Highway Bridge",
                        2,
                        "Move north along the highway shoulder and enter the Municipal Compound gate.",
                        "open",
                    ),
                ],
            )
            conn.executemany(
                """
                INSERT INTO readings (sensor_id, water_level, recorded_at)
                VALUES (?, ?, ?)
                """,
                [
                    (1, 0.7, utc_now()),
                    (2, 0.5, utc_now()),
                    (3, 0.8, utc_now()),
                ],
            )

        conn.execute(
            """
            DELETE FROM evacuation_centers
            WHERE id NOT IN (
                SELECT MIN(id)
                FROM evacuation_centers
                GROUP BY name, address, latitude, longitude, capacity
            )
            """
        )
        conn.execute(
            """
            DELETE FROM routes
            WHERE id NOT IN (
                SELECT MIN(id)
                FROM routes
                GROUP BY name, from_area, to_center_id, instructions
            )
            """
        )


def row_to_dict(row: sqlite3.Row) -> dict:
    return {key: row[key] for key in row.keys()}


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path in {"/", "/index.html"} and not self.current_user():
            self.redirect("/login.html")
            return
        if parsed.path == "/api/public/overview":
            self.send_json(self.get_overview())
            return
        if parsed.path == "/api/public/routes":
            self.send_json(self.get_routes())
            return
        if parsed.path == "/api/public/centers":
            self.send_json(self.get_centers())
            return
        if parsed.path == "/api/public/alerts":
            self.send_json(self.get_alerts())
            return
        if parsed.path == "/api/session":
            user = self.current_user()
            self.send_json({"authenticated": bool(user), "user": user})
            return
        if parsed.path == "/api/overview":
            if not self.require_auth():
                return
            self.send_json(self.get_overview())
            return
        if parsed.path == "/api/readings":
            self.send_json(self.get_readings())
            return
        if parsed.path == "/api/centers":
            if not self.require_auth():
                return
            self.send_json(self.get_centers())
            return
        if parsed.path == "/api/routes":
            if not self.require_auth():
                return
            self.send_json(self.get_routes())
            return
        if parsed.path == "/api/alerts":
            if not self.require_auth():
                return
            self.send_json(self.get_alerts())
            return
        if parsed.path == "/api/history":
            if not self.require_auth():
                return
            self.send_json(self.get_history())
            return
        if parsed.path == "/api/residents":
            if not self.require_auth():
                return
            self.send_json(self.get_residents())
            return
        if parsed.path == "/api/notifications":
            if not self.require_auth():
                return
            self.send_json(self.get_notifications())
            return
        if parsed.path == "/api/devices":
            if not self.require_auth():
                return
            self.send_json(self.get_devices())
            return
        return super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/login":
            self.login()
            return
        if parsed.path == "/api/logout":
            self.logout()
            return
        if parsed.path == "/api/readings":
            self.create_reading()
            return
        if parsed.path == "/api/routes/status":
            if not self.require_auth():
                return
            self.update_route_status()
            return
        if parsed.path == "/api/routes":
            if not self.require_auth():
                return
            self.create_route()
            return
        if parsed.path == "/api/centers":
            if not self.require_auth():
                return
            self.create_center()
            return
        if parsed.path == "/api/residents":
            if not self.require_auth():
                return
            self.create_resident()
            return
        if parsed.path == "/api/residents/status":
            if not self.require_auth():
                return
            self.update_resident_status()
            return
        if parsed.path == "/api/notifications/status":
            if not self.require_auth():
                return
            self.update_notification_status()
            return
        if parsed.path == "/api/sensors":
            if not self.require_auth():
                return
            self.update_sensor()
            return
        if parsed.path == "/api/sensors/delete":
            if not self.require_auth():
                return
            self.delete_sensor()
            return
        if parsed.path == "/api/devices":
            if not self.require_auth():
                return
            self.create_device()
            return
        self.send_error(HTTPStatus.NOT_FOUND, "Unknown endpoint")

    def send_json(self, payload: object, status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def redirect(self, path: str) -> None:
        self.send_response(HTTPStatus.SEE_OTHER)
        self.send_header("Location", path)
        self.end_headers()

    def current_user(self) -> dict | None:
        cookie_header = self.headers.get("Cookie", "")
        cookies = {}
        for part in cookie_header.split(";"):
            if "=" in part:
                key, value = part.strip().split("=", 1)
                cookies[key] = value
        username = SESSIONS.get(cookies.get("session_id", ""))
        if not username:
            return None
        with get_db() as conn:
            row = conn.execute(
                "SELECT username, full_name, role FROM users WHERE username = ?",
                (username,),
            ).fetchone()
        return row_to_dict(row) if row else None

    def require_auth(self) -> bool:
        if self.current_user():
            return True
        self.send_json({"error": "Authentication required"}, HTTPStatus.UNAUTHORIZED)
        return False

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8"))

    def get_overview(self) -> dict:
        with get_db() as conn:
            sensors = conn.execute(
                """
                SELECT s.*,
                       r.water_level,
                       r.recorded_at
                FROM sensors s
                JOIN readings r ON r.id = (
                    SELECT id FROM readings
                    WHERE sensor_id = s.id
                    ORDER BY recorded_at DESC, id DESC
                    LIMIT 1
                )
                WHERE s.is_active = 1
                ORDER BY s.id
                """
            ).fetchall()
            alerts = conn.execute(
                """
                SELECT a.*, s.name AS sensor_name, s.location
                FROM alerts a
                JOIN sensors s ON s.id = a.sensor_id
                WHERE s.is_active = 1
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT 5
                """
            ).fetchall()
        return {
            "sensors": [row_to_dict(row) for row in sensors],
            "alerts": [row_to_dict(row) for row in alerts],
        }

    def get_readings(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT r.*, s.name AS sensor_name
                FROM readings r
                JOIN sensors s ON s.id = r.sensor_id
                ORDER BY r.recorded_at DESC, r.id DESC
                LIMIT 50
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_centers(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute("SELECT * FROM evacuation_centers ORDER BY name").fetchall()
        return [row_to_dict(row) for row in rows]

    def get_routes(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT routes.*,
                       evacuation_centers.name AS center_name,
                       evacuation_centers.address AS center_address,
                       evacuation_centers.capacity AS center_capacity
                FROM routes
                JOIN evacuation_centers ON evacuation_centers.id = routes.to_center_id
                ORDER BY routes.name
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_alerts(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT a.*, s.name AS sensor_name, s.location
                FROM alerts a
                JOIN sensors s ON s.id = a.sensor_id
                WHERE s.is_active = 1
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT 20
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_history(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT sensor_id, sensor_name, water_level, recorded_at
                FROM (
                    SELECT r.sensor_id,
                           s.name AS sensor_name,
                           r.water_level,
                           r.recorded_at,
                           ROW_NUMBER() OVER (
                               PARTITION BY r.sensor_id
                               ORDER BY r.recorded_at DESC, r.id DESC
                           ) AS rn
                    FROM readings r
                    JOIN sensors s ON s.id = r.sensor_id
                    WHERE s.is_active = 1
                )
                WHERE rn <= 12
                ORDER BY sensor_id, recorded_at
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_residents(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT residents.*, evacuation_centers.name AS assigned_center_name
                FROM residents
                LEFT JOIN evacuation_centers ON evacuation_centers.id = residents.assigned_center_id
                ORDER BY residents.full_name
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_notifications(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT n.*, r.full_name, r.contact_number
                FROM notifications n
                JOIN residents r ON r.id = n.resident_id
                ORDER BY n.created_at DESC, n.id DESC
                LIMIT 20
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def get_devices(self) -> list[dict]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT d.*, s.latitude, s.longitude, s.warning_level, s.critical_level, s.is_active
                FROM devices d
                JOIN sensors s ON s.id = d.sensor_id
                ORDER BY d.created_at DESC, d.id DESC
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]

    def login(self) -> None:
        payload = self.read_json()
        username = payload.get("username", "")
        password = payload.get("password", "")
        with get_db() as conn:
            user = conn.execute(
                """
                SELECT username, full_name, role
                FROM users
                WHERE username = ? AND password_hash = ?
                """,
                (username, hash_password(password)),
            ).fetchone()
        if user is None:
            self.send_json({"error": "Invalid username or password"}, HTTPStatus.UNAUTHORIZED)
            return

        session_id = secrets.token_urlsafe(24)
        SESSIONS[session_id] = username
        payload = {"ok": True, "user": row_to_dict(user)}
        body = json.dumps(payload).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Set-Cookie", f"session_id={session_id}; HttpOnly; Path=/; SameSite=Lax")
        self.end_headers()
        self.wfile.write(body)

    def logout(self) -> None:
        cookie_header = self.headers.get("Cookie", "")
        for part in cookie_header.split(";"):
            if part.strip().startswith("session_id="):
                session_id = part.strip().split("=", 1)[1]
                SESSIONS.pop(session_id, None)
        body = json.dumps({"ok": True}).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Set-Cookie", "session_id=; Max-Age=0; Path=/")
        self.end_headers()
        self.wfile.write(body)

    def create_resident(self) -> None:
        payload = self.read_json()
        required = ["full_name", "contact_number", "barangay", "address"]
        if any(not payload.get(field) for field in required):
            self.send_json({"error": "All resident fields are required"}, HTTPStatus.BAD_REQUEST)
            return
        household_size = max(1, int(payload.get("household_size", 1)))
        vulnerable_counts = {
            "senior_count": max(0, int(payload.get("senior_count", 0))),
            "child_count": max(0, int(payload.get("child_count", 0))),
            "pwd_count": max(0, int(payload.get("pwd_count", 0))),
            "pregnant_count": max(0, int(payload.get("pregnant_count", 0))),
        }
        risk_level = str(payload.get("risk_level", "safe")).strip().lower()
        if risk_level not in {"safe", "warning", "high"}:
            self.send_json({"error": "Invalid risk level"}, HTTPStatus.BAD_REQUEST)
            return
        evacuation_status = str(payload.get("evacuation_status", "not_evacuated")).strip().lower()
        if evacuation_status not in {"not_evacuated", "contacted", "evacuated", "needs_assistance"}:
            self.send_json({"error": "Invalid evacuation status"}, HTTPStatus.BAD_REQUEST)
            return
        assigned_center_id = payload.get("assigned_center_id")
        with get_db() as conn:
            if assigned_center_id not in {None, ""}:
                center = conn.execute(
                    "SELECT 1 FROM evacuation_centers WHERE id = ?",
                    (int(assigned_center_id),),
                ).fetchone()
                if center is None:
                    self.send_json({"error": "Assigned center not found"}, HTTPStatus.NOT_FOUND)
                    return
            cursor = conn.execute(
                """
                INSERT INTO residents (
                    full_name, contact_number, barangay, address, household_size,
                    senior_count, child_count, pwd_count, pregnant_count, risk_level,
                    evacuation_status, assigned_center_id, emergency_contact
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["full_name"].strip(),
                    payload["contact_number"].strip(),
                    payload["barangay"].strip(),
                    payload["address"].strip(),
                    household_size,
                    vulnerable_counts["senior_count"],
                    vulnerable_counts["child_count"],
                    vulnerable_counts["pwd_count"],
                    vulnerable_counts["pregnant_count"],
                    risk_level,
                    evacuation_status,
                    int(assigned_center_id) if assigned_center_id not in {None, ""} else None,
                    str(payload.get("emergency_contact", "")).strip() or None,
                ),
            )
        self.send_json({"ok": True, "id": cursor.lastrowid}, HTTPStatus.CREATED)

    def update_resident_status(self) -> None:
        payload = self.read_json()
        resident_id = int(payload.get("resident_id", 0))
        status = str(payload.get("status", "")).strip().lower()
        if status not in {"not_evacuated", "contacted", "evacuated", "needs_assistance"}:
            self.send_json({"error": "Invalid evacuation status"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            updated = conn.execute(
                "UPDATE residents SET evacuation_status = ? WHERE id = ?",
                (status, resident_id),
            ).rowcount
        if not updated:
            self.send_json({"error": "Resident not found"}, HTTPStatus.NOT_FOUND)
            return
        self.send_json({"ok": True})

    def update_notification_status(self) -> None:
        payload = self.read_json()
        notification_id = int(payload["notification_id"])
        status = payload["status"]
        if status not in {"queued", "sent", "failed"}:
            self.send_json({"error": "Invalid delivery status"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            updated = conn.execute(
                "UPDATE notifications SET delivery_status = ? WHERE id = ?",
                (status, notification_id),
            ).rowcount
        if not updated:
            self.send_json({"error": "Notification not found"}, HTTPStatus.NOT_FOUND)
            return
        self.send_json({"ok": True})

    def create_route(self) -> None:
        payload = self.read_json()
        required = ["name", "from_area", "to_center_id", "instructions"]
        if any(payload.get(field) in {None, ""} for field in required):
            self.send_json({"error": "All route fields are required"}, HTTPStatus.BAD_REQUEST)
            return
        status = str(payload.get("status", "open")).strip().lower()
        if status not in {"open", "caution", "closed"}:
            self.send_json({"error": "Invalid route status"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            center = conn.execute(
                "SELECT 1 FROM evacuation_centers WHERE id = ?",
                (int(payload["to_center_id"]),),
            ).fetchone()
            if center is None:
                self.send_json({"error": "Evacuation center not found"}, HTTPStatus.NOT_FOUND)
                return
            cursor = conn.execute(
                """
                INSERT INTO routes (name, from_area, to_center_id, instructions, status)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    str(payload["name"]).strip(),
                    str(payload["from_area"]).strip(),
                    int(payload["to_center_id"]),
                    str(payload["instructions"]).strip(),
                    status,
                ),
            )
        self.send_json({"ok": True, "id": cursor.lastrowid}, HTTPStatus.CREATED)

    def create_center(self) -> None:
        payload = self.read_json()
        required = ["name", "address", "latitude", "longitude", "capacity"]
        if any(payload.get(field) in {None, ""} for field in required):
            self.send_json({"error": "All center fields are required"}, HTTPStatus.BAD_REQUEST)
            return
        capacity = int(payload["capacity"])
        if capacity <= 0:
            self.send_json({"error": "capacity must be greater than zero"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            cursor = conn.execute(
                """
                INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    str(payload["name"]).strip(),
                    str(payload["address"]).strip(),
                    float(payload["latitude"]),
                    float(payload["longitude"]),
                    capacity,
                ),
            )
        self.send_json({"ok": True, "id": cursor.lastrowid}, HTTPStatus.CREATED)

    def update_sensor(self) -> None:
        payload = self.read_json()
        required = [
            "sensor_id",
            "name",
            "location",
            "latitude",
            "longitude",
            "warning_level",
            "critical_level",
        ]
        if any(payload.get(field) in {None, ""} for field in required):
            self.send_json({"error": "All sensor fields are required"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            updated = conn.execute(
                """
                UPDATE sensors
                SET name = ?,
                    location = ?,
                    latitude = ?,
                    longitude = ?,
                    warning_level = ?,
                    critical_level = ?,
                    is_active = ?
                WHERE id = ?
                """,
                (
                    payload["name"].strip(),
                    payload["location"].strip(),
                    float(payload["latitude"]),
                    float(payload["longitude"]),
                    float(payload["warning_level"]),
                    float(payload["critical_level"]),
                    1 if payload.get("is_active", True) else 0,
                    int(payload["sensor_id"]),
                ),
            ).rowcount
        if not updated:
            self.send_json({"error": "Sensor not found"}, HTTPStatus.NOT_FOUND)
            return
        self.send_json({"ok": True})

    def delete_sensor(self) -> None:
        payload = self.read_json()
        sensor_id = int(payload.get("sensor_id", 0))
        if sensor_id <= 0:
            self.send_json({"error": "Valid sensor_id is required"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            sensor = conn.execute("SELECT * FROM sensors WHERE id = ?", (sensor_id,)).fetchone()
            if sensor is None:
                self.send_json({"error": "Sensor not found"}, HTTPStatus.NOT_FOUND)
                return
            linked_device = conn.execute(
                "SELECT 1 FROM devices WHERE sensor_id = ?",
                (sensor_id,),
            ).fetchone()
            linked_reading = conn.execute(
                "SELECT 1 FROM readings WHERE sensor_id = ? LIMIT 1",
                (sensor_id,),
            ).fetchone()
            if linked_device or linked_reading:
                self.send_json(
                    {
                        "error": "Sensor has linked device or reading history. Deactivate it instead of deleting.",
                    },
                    HTTPStatus.CONFLICT,
                )
                return
            conn.execute("DELETE FROM sensors WHERE id = ?", (sensor_id,))
        self.send_json({"ok": True})

    def generate_binding_code(self, conn: sqlite3.Connection) -> str:
        for _ in range(100):
            code = f"FS-{random.randint(0, 9999):04d}"
            exists = conn.execute(
                "SELECT 1 FROM devices WHERE binding_code = ?",
                (code,),
            ).fetchone()
            if exists is None:
                return code
        raise RuntimeError("Unable to generate unique binding code")

    def create_device(self) -> None:
        payload = self.read_json()
        sensor_name = str(payload.get("sensor_name", "")).strip()
        location = str(payload.get("location", "")).strip()
        if not sensor_name or not location:
            self.send_json(
                {"error": "sensor_name and location are required"},
                HTTPStatus.BAD_REQUEST,
            )
            return
        latitude = float(payload.get("latitude", 0))
        longitude = float(payload.get("longitude", 0))
        warning_level = float(payload.get("warning_level", 0.5))
        critical_level = float(payload.get("critical_level", 1.0))
        status = str(payload.get("status", "pending")).strip().lower()
        if status not in {"pending", "bound", "inactive"}:
            self.send_json({"error": "Invalid device status"}, HTTPStatus.BAD_REQUEST)
            return
        if warning_level < 0 or critical_level <= warning_level:
            self.send_json(
                {"error": "critical_level must be greater than warning_level"},
                HTTPStatus.BAD_REQUEST,
            )
            return
        with get_db() as conn:
            sensor_cursor = conn.execute(
                """
                INSERT INTO sensors
                (name, location, latitude, longitude, warning_level, critical_level, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    sensor_name,
                    location,
                    latitude,
                    longitude,
                    warning_level,
                    critical_level,
                    0 if status == "inactive" else 1,
                ),
            )
            sensor_id = sensor_cursor.lastrowid
            binding_code = self.generate_binding_code(conn)
            conn.execute(
                """
                INSERT INTO devices
                (sensor_id, sensor_name, location, binding_code, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (sensor_id, sensor_name, location, binding_code, status, utc_now()),
            )
        self.send_json(
            {
                "ok": True,
                "sensor_id": sensor_id,
                "binding_code": binding_code,
                "status": status,
            },
            HTTPStatus.CREATED,
        )

    def create_reading(self) -> None:
        payload = self.read_json()
        binding_code = str(payload.get("binding_code", "")).strip().upper()
        now = utc_now()

        if binding_code:
            if not BINDING_CODE_PATTERN.fullmatch(binding_code):
                self.send_json({"error": "Invalid binding_code format"}, HTTPStatus.BAD_REQUEST)
                return
            required = ["distance_cm", "water_depth_cm", "status"]
            if any(payload.get(field) in {None, ""} for field in required):
                self.send_json(
                    {"error": "distance_cm, water_depth_cm, and status are required"},
                    HTTPStatus.BAD_REQUEST,
                )
                return
            distance_cm = float(payload["distance_cm"])
            water_depth_cm = float(payload["water_depth_cm"])
            device_status = str(payload["status"]).strip().upper()
            if distance_cm < 0 or water_depth_cm < 0:
                self.send_json({"error": "Reading values must be non-negative"}, HTTPStatus.BAD_REQUEST)
                return
            if device_status not in {"SAFE", "WARNING", "DANGER", "DANGER FLOOD"}:
                self.send_json({"error": "Invalid reading status"}, HTTPStatus.BAD_REQUEST)
                return
            water_level = water_depth_cm / 100.0
            with get_db() as conn:
                device = conn.execute(
                    """
                    SELECT d.id AS device_id,
                           d.sensor_id,
                           d.binding_code,
                           d.status AS device_status,
                           s.name,
                           s.location,
                           s.warning_level,
                           s.critical_level
                    FROM devices d
                    JOIN sensors s ON s.id = d.sensor_id
                    WHERE d.binding_code = ?
                    """,
                    (binding_code,),
                ).fetchone()
                if device is None:
                    self.send_json({"error": "Unknown binding_code"}, HTTPStatus.NOT_FOUND)
                    return
                sensor_id = device["sensor_id"]
                conn.execute(
                    "UPDATE devices SET status = 'bound' WHERE id = ?",
                    (device["device_id"],),
                )
                sensor = device
                conn.execute(
                    """
                    INSERT INTO readings
                    (sensor_id, water_level, recorded_at, device_id, distance_cm, water_depth_cm, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        sensor_id,
                        water_level,
                        now,
                        device["device_id"],
                        distance_cm,
                        water_depth_cm,
                        device_status,
                    ),
                )
                alert = self.create_alert_if_needed(conn, sensor, water_level, now)
            self.send_json({"ok": True, "alert": alert}, HTTPStatus.CREATED)
            return

        # Backward-compatible legacy payload support.
        sensor_id = int(payload["sensor_id"])
        water_level = float(payload["water_level"])
        now = utc_now()

        with get_db() as conn:
            sensor = conn.execute("SELECT * FROM sensors WHERE id = ?", (sensor_id,)).fetchone()
            if sensor is None:
                self.send_json({"error": "Sensor not found"}, HTTPStatus.NOT_FOUND)
                return

            conn.execute(
                "INSERT INTO readings (sensor_id, water_level, recorded_at) VALUES (?, ?, ?)",
                (sensor_id, water_level, now),
            )
            alert = self.create_alert_if_needed(conn, sensor, water_level, now)

        self.send_json({"ok": True, "alert": alert}, HTTPStatus.CREATED)

    def create_alert_if_needed(
        self,
        conn: sqlite3.Connection,
        sensor: sqlite3.Row,
        water_level: float,
        now: str,
    ) -> dict | None:
        severity = None
        if water_level >= sensor["critical_level"]:
            severity = "critical"
        elif water_level >= sensor["warning_level"]:
            severity = "warning"
        if not severity:
            return None
        message = (
            f"{sensor['location']} water level is {water_level:.2f} m. "
            f"{severity.title()} threshold reached. Prepare for evacuation."
        )
        cursor = conn.execute(
            """
            INSERT INTO alerts (sensor_id, severity, message, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (sensor["sensor_id"] if "sensor_id" in sensor.keys() else sensor["id"], severity, message, now),
        )
        alert_id = cursor.lastrowid
        residents = conn.execute("SELECT id FROM residents").fetchall()
        conn.executemany(
            """
            INSERT INTO notifications
            (resident_id, alert_id, message, delivery_status, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            [(resident["id"], alert_id, message, "queued", now) for resident in residents],
        )
        return {
            "sensor_id": sensor["sensor_id"] if "sensor_id" in sensor.keys() else sensor["id"],
            "severity": severity,
            "message": message,
            "created_at": now,
        }

    def update_route_status(self) -> None:
        payload = self.read_json()
        route_id = int(payload["route_id"])
        status = payload["status"]
        if status not in {"open", "caution", "closed"}:
            self.send_json({"error": "Invalid route status"}, HTTPStatus.BAD_REQUEST)
            return
        with get_db() as conn:
            updated = conn.execute(
                "UPDATE routes SET status = ? WHERE id = ?",
                (status, route_id),
            ).rowcount
        if not updated:
            self.send_json({"error": "Route not found"}, HTTPStatus.NOT_FOUND)
            return
        self.send_json({"ok": True})


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Smart Flood Monitoring running at http://{HOST}:{PORT}")
    server.serve_forever()
