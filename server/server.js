require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const mongoose = require("mongoose");

const { validateEnv, getCorsOrigins } = require("./config/env");
const connectDB = require("./config/db");
const Appointment = require("./models/Appointment");
const Testimonial = require("./models/Testimonial");
const Invoice = require("./models/Invoice");
const { protect } = require("./middleware/auth");
const { migrateLegacyBookings } = require("./utils/bookingReservations");
const { notFound, errorHandler } = require("./middleware/errorHandler");

validateEnv();

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const dentistRoutes = require("./routes/dentistRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const articleRoutes = require("./routes/articleRoutes");
const testimonialRoutes = require("./routes/testimonialRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const prescriptionRoutes = require("./routes/prescriptionRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const clinicSettingsRoutes = require("./routes/clinicSettingsRoutes");
const dentistLeaveRoutes = require("./routes/dentistLeaveRoutes");

const app = express();

const parseTrustProxy = (value) => {
  if (!value) return false;
  if (value === "true") return true;
  if (value === "false") return false;
  const numeric = Number(value);
  return Number.isNaN(numeric) ? value : numeric;
};

app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());

const allowedOrigins = getCorsOrigins();
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      // cors() controls headers/preflight only; enforcement is centralized in
      // the middleware below so rejected origins get a clear 403 on all methods.
      return cb(null, false);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin || allowedOrigins.includes(origin)) return next();
  return res.status(403).json({ success: false, message: 'Origin is not allowed' });
});
app.use(mongoSanitize({ replaceWith: "_" }));
if (process.env.NODE_ENV !== "test") {
  app.use(morgan("dev", {
    skip: (req) => /^\/api\/auth\/reset-password\//i.test(req.path),
  }));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  // Skip webhook + health so Midtrans retries and uptime probes never hit 429.
  skip: (req) =>
    req.path === "/payments/notification" ||
    req.path === "/payments/notification/" ||
    req.path === "/health",
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many auth attempts, please try again later.",
  },
});

app.use("/api/", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use("/api/auth/reset-password", authLimiter);

// Serve uploaded images. In local-disk (non-Cloudinary) mode these files may
// contain patient-adjacent data, so they must not be publicly reachable. We
// serve them behind authentication and sanitize the path to prevent traversal.
const uploadsDir = path.join(__dirname, "uploads");

app.use(
  "/uploads",
  protect,
  (req, res, next) => {
    const relPath = (req.path || "").replace(/^\/+/, "");
    const filePath = path.join(uploadsDir, relPath);
    // Resolve and reject any traversal outside the uploads directory.
    if (!filePath.startsWith(uploadsDir + path.sep)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    res.sendFile(filePath, { cacheControl: false }, (err) => {
      if (!err) return;
      if (err.code === "ENOENT" || err.code === "EISDIR") {
        return res.status(404).json({ success: false, message: "File not found" });
      }
      next(err);
    });
  },
);

// API documentation (Swagger UI). Default ON in dev, OFF in production unless
// ENABLE_SWAGGER=true is explicitly set, to avoid leaking the API surface.
const swaggerEnabled =
  process.env.NODE_ENV !== "test" &&
  process.env.DISABLE_SWAGGER !== "true" &&
  (process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_SWAGGER === "true");
if (swaggerEnabled) {
  try {
    const swaggerUi = require("swagger-ui-express");
    const YAML = require("yamljs");
    const openapi = YAML.load(path.join(__dirname, "docs", "openapi.yaml"));
    app.use(
      "/api/docs",
      swaggerUi.serve,
      swaggerUi.setup(openapi, { customSiteTitle: "DentalCare API Docs" }),
    );
    app.get("/api/docs.json", (req, res) => res.json(openapi));
  } catch (err) {
    console.warn("[swagger] disabled:", err.message);
  }
}

// Health check — includes database connectivity status
app.get("/api/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const dbState = mongoose.connection.readyState;
  const ok = dbState === 1;
  res.status(ok ? 200 : 503).json({
    success: ok,
    status: ok ? "ok" : "degraded",
    uptime: process.uptime(),
    database: dbStates[dbState] || "unknown",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/dentists", dentistRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/articles", articleRoutes);
app.use("/api/testimonials", testimonialRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/clinic-settings", clinicSettingsRoutes);
app.use("/api/dentist-leaves", dentistLeaveRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '0.0.0.0';

const { startReminderScheduler } = require("./utils/reminderJob");

let server;

const start = async () => {
  try {
    await connectDB();
    await Promise.all([Appointment.init(), Testimonial.init(), Invoice.init()]);
    const { conflicts, invalidTimes } = await migrateLegacyBookings();
    if (conflicts || invalidTimes) {
      console.warn(`[booking] Existing visits need schedule review: ${conflicts} overlap(s), ${invalidTimes} invalid time(s).`);
    }
    server = app.listen(PORT, HOST, () =>
      console.log(`API server listening on ${HOST}:${PORT}`),
    );
    if (process.env.DISABLE_REMINDER !== "true") startReminderScheduler();
  } catch (err) {
    console.error("Startup error:", err.message);
    process.exit(1);
  }
};

// Graceful shutdown — close HTTP server and MongoDB connection on termination signals
const shutdown = async (signal) => {
  console.log(`\n[shutdown] ${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(() => {
      console.log("[shutdown] HTTP server closed.");
      mongoose.connection.close(false).then(() => {
        console.log("[shutdown] MongoDB connection closed.");
        process.exit(0);
      });
    });
    // Force exit after 10 seconds if graceful shutdown hangs
    setTimeout(() => {
      console.error("[shutdown] Forced exit after timeout.");
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

if (require.main === module) {
  start();
}

module.exports = app;
