const db = require("../config/db");
const dashboardService = require("../services/dashboard.service");

async function getOverview(req, res, next) {
  try {
    res.json(await dashboardService.getOverview());
  } catch (error) {
    next(error);
  }
}

async function getHistory(req, res, next) {
  try {
    res.json(await dashboardService.getHistory());
  } catch (error) {
    next(error);
  }
}

async function getCenters(req, res, next) {
  try {
    const [rows] = await db.execute("SELECT * FROM evacuation_centers ORDER BY name");
    res.json(
      rows.map((row) => ({
        ...row,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
      })),
    );
  } catch (error) {
    next(error);
  }
}

async function getRoutes(req, res, next) {
  try {
    const [rows] = await db.execute(`
      SELECT routes.*, evacuation_centers.name AS center_name,
             evacuation_centers.address AS center_address,
             evacuation_centers.capacity AS center_capacity
      FROM routes
      JOIN evacuation_centers ON evacuation_centers.id = routes.to_center_id
      ORDER BY routes.name
    `);
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function createRoute(req, res, next) {
  try {
    const { name, from_area, to_center_id, instructions, status = "open" } = req.body;
    const [result] = await db.execute(
      `INSERT INTO routes (name, from_area, to_center_id, instructions, status)
       VALUES (?, ?, ?, ?, ?)`,
      [name, from_area, to_center_id, instructions, status],
    );
    res.status(201).json({ ok: true, id: result.insertId });
  } catch (error) {
    next(error);
  }
}

async function updateRouteStatus(req, res, next) {
  try {
    await db.execute("UPDATE routes SET status = ? WHERE id = ?", [
      req.body.status,
      req.body.route_id,
    ]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function createCenter(req, res, next) {
  try {
    const { name, address, latitude, longitude, capacity } = req.body;
    const [result] = await db.execute(
      `INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity)
       VALUES (?, ?, ?, ?, ?)`,
      [name, address, latitude, longitude, capacity],
    );
    res.status(201).json({ ok: true, id: result.insertId });
  } catch (error) {
    next(error);
  }
}

async function getResidents(req, res, next) {
  try {
    const [rows] = await db.execute(`
      SELECT residents.*, evacuation_centers.name AS assigned_center_name
      FROM residents
      LEFT JOIN evacuation_centers ON evacuation_centers.id = residents.assigned_center_id
      ORDER BY residents.full_name
    `);
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function createResident(req, res, next) {
  try {
    const body = req.body;
    const [result] = await db.execute(
      `INSERT INTO residents (
        full_name, contact_number, barangay, address, household_size, senior_count,
        child_count, pwd_count, pregnant_count, risk_level, evacuation_status,
        assigned_center_id, emergency_contact
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        body.full_name, body.contact_number, body.barangay, body.address,
        body.household_size || 1, body.senior_count || 0, body.child_count || 0,
        body.pwd_count || 0, body.pregnant_count || 0, body.risk_level || "safe",
        body.evacuation_status || "not_evacuated", body.assigned_center_id || null,
        body.emergency_contact || null,
      ],
    );
    res.status(201).json({ ok: true, id: result.insertId });
  } catch (error) {
    next(error);
  }
}

async function updateResidentStatus(req, res, next) {
  try {
    await db.execute("UPDATE residents SET evacuation_status = ? WHERE id = ?", [
      req.body.status,
      req.body.resident_id,
    ]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function getNotifications(req, res, next) {
  try {
    const [rows] = await db.execute(`
      SELECT notifications.*, residents.full_name, residents.contact_number
      FROM notifications
      JOIN residents ON residents.id = notifications.resident_id
      ORDER BY notifications.created_at DESC, notifications.id DESC
      LIMIT 20
    `);
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function updateNotificationStatus(req, res, next) {
  try {
    await db.execute("UPDATE notifications SET delivery_status = ? WHERE id = ?", [
      req.body.status,
      req.body.notification_id,
    ]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function updateSensor(req, res, next) {
  try {
    const body = req.body;
    await db.execute(
      `UPDATE devices
       SET sensor_name = ?, location = ?, latitude = ?, longitude = ?,
           warning_level = ?, critical_level = ?, is_active = ?
       WHERE id = ?`,
      [
        body.name,
        body.location,
        body.latitude,
        body.longitude,
        body.warning_level,
        body.critical_level,
        body.is_active ? 1 : 0,
        body.sensor_id,
      ],
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function deleteSensor(req, res, next) {
  try {
    const [[reading]] = await db.execute(
      "SELECT id FROM readings WHERE device_id = ? LIMIT 1",
      [req.body.sensor_id],
    );
    if (reading) {
      return res.status(409).json({
        error: "Sensor has reading history. Deactivate it instead of deleting.",
      });
    }
    await db.execute("DELETE FROM devices WHERE id = ?", [req.body.sensor_id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getOverview,
  getHistory,
  getCenters,
  getRoutes,
  createRoute,
  updateRouteStatus,
  createCenter,
  getResidents,
  createResident,
  updateResidentStatus,
  getNotifications,
  updateNotificationStatus,
  updateSensor,
  deleteSensor,
};
