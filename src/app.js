const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
require("dotenv").config();

const pollRoutes = require("./routes/pollRoutes");
const studentRoutes = require("./routes/studentRoutes");
const historyRoutes = require("./routes/historyRoutes");

const app = express();

// Middleware
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
  })
);

// SIMPLE CORS - ALLOW EVERYTHING
app.use(
  cors({
    origin: true, // Allow all origins
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["*"], // Allow all headers
    optionsSuccessStatus: 200,
  })
);

app.use(morgan("combined"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Routes
app.use("/api/polls", pollRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/history", historyRoutes);

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

// Test endpoint
app.get("/test", (req, res) => {
  res.json({ message: "Backend is working", origin: req.headers.origin });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Error occurred:", err.stack);
  res.status(500).json({
    error: "Something went wrong!",
    message: err.message,
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({ error: "Route not found", path: req.originalUrl });
});

module.exports = app;
