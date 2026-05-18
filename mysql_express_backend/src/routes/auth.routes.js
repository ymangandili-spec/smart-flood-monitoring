const express = require("express");
const rateLimit = require("express-rate-limit");
const controller = require("../controllers/auth.controller");

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/login", loginLimiter, controller.login);
router.get("/session", controller.session);
router.post("/logout", controller.logout);

module.exports = router;
