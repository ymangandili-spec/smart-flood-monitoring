const readingService = require("../services/reading.service");

async function createReading(req, res, next) {
  try {
    const result = await readingService.ingestReading(req.body);
    res.status(201).json({
      ok: true,
      message: "Reading accepted",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function getReadings(req, res, next) {
  try {
    const readings = await readingService.listReadings(req.query.limit);
    res.json({ ok: true, data: readings });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createReading,
  getReadings,
};

