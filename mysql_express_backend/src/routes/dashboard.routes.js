const express = require("express");
const controller = require("../controllers/dashboard.controller");

const router = express.Router();

router.get("/overview", controller.getOverview);
router.get("/history", controller.getHistory);
router.get("/centers", controller.getCenters);
router.post("/centers", controller.createCenter);
router.get("/routes", controller.getRoutes);
router.post("/routes", controller.createRoute);
router.post("/routes/status", controller.updateRouteStatus);
router.get("/residents", controller.getResidents);
router.post("/residents", controller.createResident);
router.post("/residents/status", controller.updateResidentStatus);
router.get("/notifications", controller.getNotifications);
router.post("/notifications/status", controller.updateNotificationStatus);
router.post("/sensors", controller.updateSensor);
router.post("/sensors/delete", controller.deleteSensor);

module.exports = router;
