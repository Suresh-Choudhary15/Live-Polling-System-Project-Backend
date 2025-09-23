const socketService = require("../services/socketService");

const setupSocket = (io) => {
  console.log("🔌 Setting up Socket.IO - NO RESTRICTIONS");

  io.on("connection", (socket) => {
    console.log("✅ User connected:", socket.id);

    // SIMPLIFIED - NO VALIDATION, ALWAYS WORKS
    socket.on("join-teacher", () => {
      console.log("👩‍🏫 Teacher joining:", socket.id);
      socketService.joinTeacher(socket, io);
    });

    socket.on("join-student", (data) => {
      console.log("👨‍🎓 Student joining:", socket.id, data);
      socketService.joinStudent(socket, io, data || { name: "Anonymous" });
    });

    socket.on("create-poll", (data) => {
      console.log("📊 Creating poll:", socket.id, data);
      socketService.createPoll(socket, io, data);
    });

    // ADD THIS NEW EVENT HANDLER:
    socket.on("start-poll", (data) => {
      console.log("🚀 Starting poll broadcast:", socket.id, data);
      socketService.startPoll(socket, io, data);
    });

    socket.on("submit-answer", (data) => {
      console.log("📝 Submitting answer:", socket.id, data);
      socketService.submitAnswer(socket, io, data);
    });

    socket.on("remove-student", (data) => {
      console.log("🚫 Removing student:", socket.id, data);
      socketService.removeStudent(socket, io, data);
    });

    socket.on("get-poll-history", () => {
      console.log("📚 Getting poll history:", socket.id);
      socketService.getPollHistory(socket);
    });

    socket.on("disconnect", (reason) => {
      console.log("👋 User disconnected:", socket.id, "Reason:", reason);
      socketService.handleDisconnect(socket, io);
    });

    // Send welcome message
    socket.emit("welcome", {
      message: "Connected successfully",
      socketId: socket.id,
    });
  });

  console.log("✅ Socket.IO setup completed - ALL REQUESTS ALLOWED");
};

module.exports = setupSocket;
