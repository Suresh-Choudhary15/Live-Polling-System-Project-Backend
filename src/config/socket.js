const socketService = require("../services/socketService");

const setupSocket = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Join as teacher
    socket.on("join-teacher", () => {
      socketService.joinTeacher(socket, io);
    });

    // Join as student
    socket.on("join-student", (data) => {
      socketService.joinStudent(socket, io, data);
    });

    // Create poll
    socket.on("create-poll", (data) => {
      socketService.createPoll(socket, io, data);
    });

    // Submit answer
    socket.on("submit-answer", (data) => {
      socketService.submitAnswer(socket, io, data);
    });

    // Remove student
    socket.on("remove-student", (data) => {
      socketService.removeStudent(socket, io, data);
    });

    // Get poll history
    socket.on("get-poll-history", () => {
      socketService.getPollHistory(socket);
    });

    // Handle disconnect
    socket.on("disconnect", () => {
      socketService.handleDisconnect(socket, io);
    });
  });
};

module.exports = setupSocket;
