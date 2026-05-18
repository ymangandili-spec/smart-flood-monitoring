from __future__ import annotations

import json
import threading
from pathlib import Path
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from tempfile import TemporaryDirectory

import server

CLIENT_HOST = "127.0.0.1"


def request(method: str, path: str, payload: dict | None = None, cookie: str | None = None):
    conn = HTTPConnection(CLIENT_HOST, 8001, timeout=5)
    body = None if payload is None else json.dumps(payload)
    headers = {} if payload is None else {"Content-Type": "application/json"}
    if cookie:
        headers["Cookie"] = cookie
    conn.request(method, path, body=body, headers=headers)
    response = conn.getresponse()
    data = response.read().decode("utf-8")
    set_cookie = response.getheader("Set-Cookie")
    conn.close()
    return response.status, json.loads(data) if data else None, set_cookie


def main() -> None:
    temp_dir = TemporaryDirectory(ignore_cleanup_errors=True)
    server.DB_PATH = Path(temp_dir.name) / "flood_monitoring_test.db"
    server.init_db()
    test_server = ThreadingHTTPServer((server.HOST, 8001), server.Handler)
    thread = threading.Thread(target=test_server.serve_forever, daemon=True)
    thread.start()

    status, session, set_cookie = request(
        "POST",
        "/api/login",
        {"username": "admin", "password": "admin123"},
    )
    assert status == 200
    cookie = set_cookie.split(";", 1)[0]

    status, overview, _ = request("GET", "/api/overview", cookie=cookie)
    assert status == 200
    assert len(overview["sensors"]) >= 1

    status, created, _ = request(
        "POST",
        "/api/readings",
        {"sensor_id": 1, "water_level": 2.4},
    )
    assert status == 201
    assert created["alert"]["severity"] == "critical"

    status, routes, _ = request("GET", "/api/routes", cookie=cookie)
    assert status == 200
    assert len(routes) >= 3

    status, updated, _ = request(
        "POST",
        "/api/routes/status",
        {"route_id": 1, "status": "closed"},
        cookie=cookie,
    )
    assert status == 200
    assert updated["ok"] is True

    status, alerts, _ = request("GET", "/api/alerts", cookie=cookie)
    assert status == 200
    assert alerts[0]["severity"] == "critical"

    status, history, _ = request("GET", "/api/history", cookie=cookie)
    assert status == 200
    assert history

    status, centers, _ = request("GET", "/api/centers", cookie=cookie)
    assert status == 200
    assert centers

    status, resident, _ = request(
        "POST",
        "/api/residents",
        {
            "full_name": "Juan Dela Cruz",
            "contact_number": "09171234567",
            "barangay": "Poblacion",
            "address": "Riverside Zone 1",
        },
        cookie=cookie,
    )
    assert status == 201
    assert resident["ok"] is True

    status, residents, _ = request("GET", "/api/residents", cookie=cookie)
    assert status == 200
    assert residents

    status, created, _ = request(
        "POST",
        "/api/readings",
        {"sensor_id": 1, "water_level": 2.5},
    )
    assert status == 201
    assert created["alert"]["severity"] == "critical"

    status, notifications, _ = request("GET", "/api/notifications", cookie=cookie)
    assert status == 200
    assert notifications

    status, updated, _ = request(
        "POST",
        "/api/notifications/status",
        {"notification_id": notifications[0]["id"], "status": "sent"},
        cookie=cookie,
    )
    assert status == 200
    assert updated["ok"] is True

    status, sensor_update, _ = request(
        "POST",
        "/api/sensors",
        {
            "sensor_id": 1,
            "name": "Main River Sensor",
            "location": "Barangay Riverside",
            "latitude": 7.0521,
            "longitude": 124.6721,
            "warning_level": 1.4,
            "critical_level": 2.1,
        },
        cookie=cookie,
    )
    assert status == 200
    assert sensor_update["ok"] is True

    status, device, _ = request(
        "POST",
        "/api/devices",
        {
            "sensor_name": "Bound Test Sensor",
            "location": "Test Area",
            "latitude": 7.05,
            "longitude": 124.67,
            "warning_level": 0.5,
            "critical_level": 1.0,
        },
        cookie=cookie,
    )
    assert status == 201
    assert device["binding_code"].startswith("FS-")

    status, bound_reading, _ = request(
        "POST",
        "/api/readings",
        {
            "binding_code": device["binding_code"],
            "distance_cm": 80,
            "water_depth_cm": 70,
            "status": "WARNING",
        },
    )
    assert status == 201
    assert bound_reading["ok"] is True

    status, invalid_binding, _ = request(
        "POST",
        "/api/readings",
        {
            "binding_code": "FS-9999",
            "distance_cm": 80,
            "water_depth_cm": 70,
            "status": "WARNING",
        },
    )
    assert status == 404

    status, deletable_device, _ = request(
        "POST",
        "/api/devices",
        {
            "sensor_name": "Delete Guard Sensor",
            "location": "Delete Guard Area",
            "latitude": 7.05,
            "longitude": 124.67,
            "warning_level": 0.5,
            "critical_level": 1.0,
        },
        cookie=cookie,
    )
    assert status == 201

    status, delete_conflict, _ = request(
        "POST",
        "/api/sensors/delete",
        {"sensor_id": deletable_device["sensor_id"]},
        cookie=cookie,
    )
    assert status == 409

    test_server.shutdown()
    test_server.server_close()
    temp_dir.cleanup()
    print("verification passed")


if __name__ == "__main__":
    main()
