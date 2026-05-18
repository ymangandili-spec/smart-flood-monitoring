const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const path = require("path");
const db = require("./config/db");
const env = require("./config/env");
const readingRoutes = require("./routes/reading.routes");
const deviceRoutes = require("./routes/device.routes");
const alertRoutes = require("./routes/alert.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const authRoutes = require("./routes/auth.routes");
const firmwareRoutes = require("./routes/firmware.routes");
const { requireAuth, requirePageAuth, requireRole } = require("./middleware/auth");
const dashboardController = require("./controllers/dashboard.controller");

const app = express();

if (env.trustProxy) {
  app.set("trust proxy", 1);
}
app.disable("x-powered-by");

if (env.forceHttps) {
  app.use((req, res, next) => {
    if (req.secure || req.headers["x-forwarded-proto"] === "https") return next();
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  });
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://unpkg.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
        imgSrc: ["'self'", "data:", "https://*.tile.openstreetmap.org"],
        connectSrc: ["'self'", "ws:", "wss:"],
      },
    },
  }),
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || !env.allowedOrigins.length || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
  }),
);
app.use(compression());
app.use(cookieParser());
app.use(morgan(env.isProduction ? "combined" : "dev"));
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/health", async (req, res) => {
  try {
    await db.execute("SELECT 1");
    res.json({ ok: true, status: "healthy" });
  } catch (error) {
    res.status(503).json({ ok: false, status: "database_unavailable" });
  }
});

app.use("/api/readings", readingRoutes);
app.use("/api", authRoutes);
app.use("/api/firmware", firmwareRoutes);
app.get("/api/public/overview", dashboardController.getOverview);
app.get("/api/public/centers", dashboardController.getCenters);
app.get("/api/public/routes", dashboardController.getRoutes);
app.get("/api/public/alerts", require("./controllers/alert.controller").getAlerts);
app.use("/api/devices", requireAuth, requireRole("ADMIN"), deviceRoutes);
app.use("/api/alerts", requireAuth, requireRole("ADMIN"), alertRoutes);
app.use("/api", requireAuth, requireRole("ADMIN"), dashboardRoutes);

app.get(["/", "/index.html"], requirePageAuth, (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../index.html"));
});
app.get("/firmware.html", requirePageAuth, requireRole("ADMIN"), (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../firmware.html"));
});
app.get("/login.html", (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../login.html"));
});
app.get("/resident.html", (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../resident.html"));
});
app.use(
  express.static(path.resolve(__dirname, "../.."), {
    index: false,
  }),
);

app.use((req, res) => {
  res.status(404).json({ ok: false, error: "Not found" });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.statusCode || 500).json({
    ok: false,
    error: env.isProduction && !error.statusCode ? "Internal server error" : error.message || "Internal server error",
  });
});

module.exports = app;
