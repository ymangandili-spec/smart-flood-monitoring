const fs = require("fs");
const path = require("path");
const express = require("express");
const multer = require("multer");
const env = require("../config/env");
const controller = require("../controllers/firmware.controller");
const { requireAuth, requireRole } = require("../middleware/auth");
const { requireDeviceOtaToken } = require("../middleware/device-ota-auth");

const router = express.Router();
const storageDir = path.resolve(__dirname, "../..", env.firmwareStorageDir);
fs.mkdirSync(storageDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: storageDir,
    filename(req, file, callback) {
      callback(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    callback(null, file.originalname.toLowerCase().endsWith(".bin"));
  },
});

router.get("/latest", requireDeviceOtaToken, controller.latest);
router.get("/:id/download", requireDeviceOtaToken, controller.download);
router.get("/", requireAuth, requireRole("ADMIN"), controller.list);
router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  upload.single("firmware"),
  controller.upload,
);

module.exports = router;
