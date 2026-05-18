const express = require("express");
const deviceController = require("../controllers/device.controller");

const router = express.Router();

router.get("/", deviceController.getDevices);
router.post("/", deviceController.createDevice);

module.exports = router;
