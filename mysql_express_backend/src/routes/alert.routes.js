const express = require("express");
const alertController = require("../controllers/alert.controller");

const router = express.Router();

router.get("/", alertController.getAlerts);

module.exports = router;

