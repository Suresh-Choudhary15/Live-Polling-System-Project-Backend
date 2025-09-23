const app = require("./src/app");
const { createServer } = require("http");
const { Server } = require("socket.io");
const connectDB = require("./src/config/database");
const setupSocket = require("./src/config/socket");

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Create HTTP server
const server = createServer(app);

// SIMPLE Socket.IO Setup - ALLOW EVERYTHING
const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins
    methods: ["GET", "POST"],
    credentials: true,
  },
  allowEIO3: true,
  transports: ["websocket", "polling"],
});

// Setup socket handlers
setupSocket(io);

// Start server
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.IO enabled - ALL ORIGINS ALLOWED`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});

// Handle server errors
server.on("error", (err) => {
  console.error("❌ Server error:", err);
});

process.on("SIGTERM", () => {
  console.log("📤 SIGTERM received");
  server.close(() => {
    console.log("🛑 Server closed");
  });
});

process.on("SIGINT", () => {
  console.log("📤 SIGINT received");
  server.close(() => {
    console.log("🛑 Server closed");
  });
});
