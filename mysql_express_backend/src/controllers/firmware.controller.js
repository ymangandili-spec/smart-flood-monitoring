const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const firmwareService = require("../services/firmware.service");

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

async function latest(req, res, next) {
  try {
    const firmware = await firmwareService.latestFirmware(req.query.device_type);
    if (!firmware) {
      return res.status(404).json({ ok: false, error: "No active firmware found" });
    }
    const currentVersion = req.query.current_version || "0.0.0";
    res.json({
      ok: true,
      data: {
        ...firmware,
        update_available:
          firmwareService.compareVersions(firmware.version, currentVersion) > 0,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function list(req, res, next) {
  try {
    res.json({ ok: true, data: await firmwareService.listFirmware() });
  } catch (error) {
    next(error);
  }
}

async function upload(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Firmware file is required" });
    }
    if (!/^\d+\.\d+\.\d+$/.test(req.body.version || "")) {
      return res.status(400).json({ error: "Version must use semantic format like 1.2.3" });
    }
    const checksum = sha256File(req.file.path);
    const id = await firmwareService.createFirmware({
      version: req.body.version,
      deviceType: req.body.device_type || "esp32-flood-sensor",
      releaseNotes: req.body.release_notes,
      file: req.file,
      checksum,
    });
    res.status(201).json({ ok: true, id, checksum_sha256: checksum });
  } catch (error) {
    next(error);
  }
}

async function download(req, res, next) {
  try {
    const firmware = await firmwareService.getById(req.params.id);
    if (!firmware || !firmware.is_active) {
      return res.status(404).json({ error: "Firmware not found" });
    }
    res.download(path.resolve(firmware.file_path), firmware.original_name);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  latest,
  list,
  upload,
  download,
};
