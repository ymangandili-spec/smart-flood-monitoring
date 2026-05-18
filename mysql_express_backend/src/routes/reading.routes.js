const express = require("express");
const validateReading = require("../middleware/validateReading");
const { requireDeviceIngestToken } = require("../middleware/device-ingest-auth");
const readingController = require("../controllers/reading.controller");

const router = express.Router();

router.post("/", requireDeviceIngestToken, validateReading, readingController.createReading);
router.get("/", readingController.getReadings);

module.exports = router;
