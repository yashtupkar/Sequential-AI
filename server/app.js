const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const app = express();

const authRoutes = require("./src/routes/v1/auth.routes");
const tasksRoutes = require("./src/routes/v1/tasks.routes");
const apikeysRoutes = require("./src/routes/v1/apikeys.routes");
const organizationsRoutes = require("./src/routes/v1/organizations.routes");
const paymentRoutes = require("./src/routes/v1/payment.routes");
const adminRoutes = require("./src/routes/v1/admin.routes");
const monitorsRoutes = require("./src/routes/v1/monitors.routes");
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : null;

app.use(express.json());
app.use(
    cors(
        allowedOrigins && allowedOrigins.length > 0
            ? {
                  origin: (origin, callback) => {
                      if (!origin || allowedOrigins.includes(origin)) {
                          return callback(null, true);
                      }
                      return callback(new Error("Not allowed by CORS"));
                  },
              }
            : undefined
    )
);

// Mount Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tasks", tasksRoutes);
app.use("/api/v1/apikeys", apikeysRoutes);
app.use("/api/v1/organizations", organizationsRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/monitors", monitorsRoutes);
app.get("/", (req, res) => {
    res.json({
        message: "success",
        data: {
            name: "Sequential",
            version: "1.0.0",
            author: "Your Name",
            year: new Date().getFullYear(),
        },
    });
});

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on port ${PORT}`)
    
    // Initialize BullMQ Processors
    require("./src/orchestrator/processor");
    const { reconcileActiveMonitors } = require("./src/orchestrator/monitor.processor");
    require("./src/orchestrator/webhook.processor");
    reconcileActiveMonitors();
    console.log("BullMQ processors initialized.");
})
// Trigger nodemon restart 2
