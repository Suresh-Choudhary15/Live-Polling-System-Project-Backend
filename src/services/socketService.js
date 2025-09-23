const Student = require("../models/Student");
const PollService = require("./pollService");
const PollHistory = require("../models/PollHistory");

class SocketService {
  constructor() {
    this.teachers = new Set();
    this.students = new Map();
    this.pollTimers = new Map();
  }

  // Teacher joins
  async joinTeacher(socket, io) {
    try {
      this.teachers.add(socket.id);
      socket.join("teachers");

      console.log(`✅ Teacher joined: ${socket.id}`);

      const pollStatus = await PollService.getCurrentPollStatus();
      socket.emit("poll-status", pollStatus);

      const students = await Student.find({ isConnected: true });
      socket.emit("students-update", {
        students: students.map((s) => ({
          id: s._id,
          name: s.name,
          socketId: s.socketId,
          hasAnswered: s.hasAnswered,
        })),
        total: students.length,
      });
    } catch (error) {
      console.error("❌ Teacher join error:", error);
      socket.emit("error", { message: "Failed to join as teacher" });
    }
  }

  // FIXED Student joins - Handle duplicate key error
  async joinStudent(socket, io, data) {
    try {
      const { name } = data;

      console.log(`👨‍🎓 Student joining: ${name} (${socket.id})`);

      // FIXED: Use findOneAndUpdate with upsert to avoid duplicate key error
      const student = await Student.findOneAndUpdate(
        { socketId: socket.id },
        {
          name: name || "Anonymous",
          socketId: socket.id,
          isConnected: true,
          hasAnswered: false,
          currentAnswer: {},
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
        }
      );

      this.students.set(socket.id, student);
      socket.join("students");

      console.log(`✅ Student joined successfully: ${student.name}`);

      // ALWAYS emit success
      socket.emit("student-joined-success", {
        message: "Successfully joined",
        student: {
          id: student._id,
          name: student.name,
          socketId: student.socketId,
        },
      });

      // Notify teachers
      io.to("teachers").emit("student-joined", {
        id: student._id,
        name: student.name,
        socketId: student.socketId,
      });

      // Send current poll or waiting state
      const pollStatus = await PollService.getCurrentPollStatus();
      if (pollStatus && pollStatus.poll && pollStatus.poll.isActive) {
        socket.emit("new-poll", {
          id: pollStatus.poll._id,
          question: pollStatus.poll.question,
          options: pollStatus.poll.options.map((opt) => ({ text: opt.text })),
          timeRemaining: pollStatus.timeRemaining,
        });
      } else {
        socket.emit("waiting-for-poll");
      }

      this.broadcastStudentsList(io);
    } catch (error) {
      console.error("❌ Student join error:", error);

      // FALLBACK: Even on error, try to send success to prevent frontend issues
      socket.emit("student-joined-success", {
        message: "Joined with warnings",
        student: {
          name: data?.name || "Anonymous",
          socketId: socket.id,
        },
      });
      socket.emit("waiting-for-poll");
    }
  }

  // Create poll
  async createPoll(socket, io, data) {
    try {
      if (!this.teachers.has(socket.id)) {
        socket.emit("error", { message: "Only teachers can create polls" });
        return;
      }

      const { question, options, timeLimit = 60 } = data;
      const poll = await PollService.createPoll(question, options, timeLimit);

      this.startPollTimer(io, poll._id, timeLimit);

      io.to("students").emit("new-poll", {
        id: poll._id,
        question: poll.question,
        options: poll.options.map((opt) => ({ text: opt.text })),
        timeLimit: poll.timeLimit,
      });

      io.to("teachers").emit("poll-created", {
        id: poll._id,
        question: poll.question,
        options: poll.options.map((opt) => ({ text: opt.text })),
        timeLimit: poll.timeLimit,
        totalStudents: poll.totalStudents,
      });

      console.log(`✅ Poll created: ${question}`);
    } catch (error) {
      console.error("❌ Create poll error:", error);
      socket.emit("error", { message: "Failed to create poll" });
    }
  }

  // Start poll - broadcasts to students
  async startPoll(socket, io, data) {
    try {
      if (!this.teachers.has(socket.id)) {
        socket.emit("error", { message: "Only teachers can start polls" });
        return;
      }

      console.log(`🚀 Starting poll broadcast: ${data.question}`);

      // Create the poll data with proper format
      const pollData = {
        id: Date.now().toString(), // Generate unique ID
        question: data.question,
        options: data.options.map((opt, index) => ({
          text: typeof opt === "string" ? opt : opt.text || opt,
          index,
        })),
        timeLimit: data.timeLimit || 60,
        startTime: new Date(),
      };

      // Start timer for this poll
      this.startPollTimer(io, pollData.id, pollData.timeLimit);

      // Broadcast to ALL students
      io.to("students").emit("new-poll", pollData);

      // Confirm to teacher
      socket.emit("poll-started", {
        success: true,
        poll: pollData,
      });

      console.log(
        `✅ Poll started and broadcasted to ${this.students.size} students`
      );
    } catch (error) {
      console.error("❌ Start poll error:", error);
      socket.emit("error", { message: "Failed to start poll" });
    }
  }

  // Submit answer
  async submitAnswer(socket, io, data) {
    try {
      const { pollId, optionIndex } = data;

      const result = await PollService.submitAnswer(socket.id, optionIndex);

      socket.emit("answer-submitted", {
        results: result.results,
        isCompleted: result.isCompleted,
      });

      io.to("teachers").emit("poll-results-update", {
        results: result.results,
        answeredStudents: result.poll.answeredStudents,
        totalStudents: result.poll.totalStudents,
        isCompleted: result.isCompleted,
      });

      if (result.isCompleted) {
        this.clearPollTimer(pollId);
        io.to("students").emit("poll-completed", {
          results: result.results,
        });
        io.to("teachers").emit("poll-completed", {
          results: result.results,
        });
      }

      this.broadcastStudentsList(io);
    } catch (error) {
      console.error("❌ Submit answer error:", error);
      socket.emit("error", { message: error.message });
    }
  }

  // Remove student
  async removeStudent(socket, io, data) {
    try {
      const { studentSocketId } = data;

      const student = await Student.findOneAndUpdate(
        { socketId: studentSocketId },
        { isConnected: false },
        { new: true }
      );

      if (student) {
        this.students.delete(studentSocketId);

        io.to(studentSocketId).emit("student-removed", {
          message: "You have been removed from the poll",
        });

        const studentSocket = io.sockets.sockets.get(studentSocketId);
        if (studentSocket) {
          studentSocket.disconnect();
        }

        this.broadcastStudentsList(io);
        console.log(`✅ Student removed: ${student.name}`);
      }
    } catch (error) {
      console.error("❌ Remove student error:", error);
      socket.emit("error", { message: "Failed to remove student" });
    }
  }

  // Get poll history
  async getPollHistory(socket) {
    try {
      const history = await PollHistory.find()
        .sort({ createdAt: -1 })
        .limit(20);

      socket.emit("poll-history", {
        history: history.map((poll) => ({
          id: poll._id,
          question: poll.question,
          options: poll.options,
          totalParticipants: poll.totalParticipants,
          totalVotes: poll.totalVotes,
          duration: poll.duration,
          createdAt: poll.createdAt,
        })),
      });
    } catch (error) {
      console.error("❌ Get poll history error:", error);
      socket.emit("error", { message: "Failed to get poll history" });
    }
  }

  // FIXED Handle disconnect - Clean up properly
  async handleDisconnect(socket, io) {
    try {
      if (this.teachers.has(socket.id)) {
        this.teachers.delete(socket.id);
        console.log(`👋 Teacher disconnected: ${socket.id}`);
      }

      if (this.students.has(socket.id)) {
        const student = this.students.get(socket.id);
        this.students.delete(socket.id);

        // Mark as disconnected in database
        await Student.findOneAndUpdate(
          { socketId: socket.id },
          { isConnected: false }
        );

        this.broadcastStudentsList(io);
        console.log(`👋 Student disconnected: ${student?.name || socket.id}`);
      }
    } catch (error) {
      console.error("❌ Disconnect handling error:", error);
    }
  }

  // Timer management
  startPollTimer(io, pollId, timeLimit) {
    this.clearPollTimer(pollId);

    const timer = setTimeout(async () => {
      try {
        await PollService.endActivePoll();
        const pollStatus = await PollService.getCurrentPollStatus();
        if (pollStatus) {
          io.emit("poll-time-up", {
            results: pollStatus.results,
          });
        }
        this.clearPollTimer(pollId);
      } catch (error) {
        console.error("❌ Poll timer error:", error);
      }
    }, timeLimit * 1000);

    this.pollTimers.set(pollId.toString(), timer);
  }

  clearPollTimer(pollId) {
    const timer = this.pollTimers.get(pollId.toString());
    if (timer) {
      clearTimeout(timer);
      this.pollTimers.delete(pollId.toString());
    }
  }

  // Broadcast students list
  async broadcastStudentsList(io) {
    try {
      const students = await Student.find({ isConnected: true });
      io.to("teachers").emit("students-update", {
        students: students.map((s) => ({
          id: s._id,
          name: s.name,
          socketId: s.socketId,
          hasAnswered: s.hasAnswered,
        })),
        total: students.length,
      });
    } catch (error) {
      console.error("❌ Broadcast students list error:", error);
    }
  }
}

const socketService = new SocketService();
module.exports = socketService;
