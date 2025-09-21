const Student = require("../models/Student");
const PollService = require("./pollService");
const PollHistory = require("../models/PollHistory");

class SocketService {
  constructor() {
    this.teachers = new Set();
    this.students = new Map(); // socketId -> student data
    this.pollTimers = new Map(); // pollId -> timer
  }

  // Teacher joins the session
  async joinTeacher(socket, io) {
    try {
      this.teachers.add(socket.id);
      socket.join("teachers");

      console.log(`Teacher joined: ${socket.id}`);

      // Send current poll status
      const pollStatus = await PollService.getCurrentPollStatus();
      socket.emit("poll-status", pollStatus);

      // Send connected students list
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
      console.error("Teacher join error:", error);
      socket.emit("error", { message: "Failed to join as teacher" });
    }
  }

  // Student joins the session
  async joinStudent(socket, io, data) {
    try {
      const { name } = data;

      if (!name || name.trim().length === 0) {
        socket.emit("error", { message: "Name is required" });
        return;
      }

      // Register or update student
      let student = await Student.findOne({ socketId: socket.id });

      if (student) {
        student.name = name.trim();
        student.isConnected = true;
        await student.save();
      } else {
        student = new Student({
          name: name.trim(),
          socketId: socket.id,
          isConnected: true,
        });
        await student.save();
      }

      this.students.set(socket.id, student);
      socket.join("students");

      console.log(`Student joined: ${student.name} (${socket.id})`);

      // Notify teachers about new student
      io.to("teachers").emit("student-joined", {
        id: student._id,
        name: student.name,
        socketId: student.socketId,
      });

      // Send current poll to student
      const pollStatus = await PollService.getCurrentPollStatus();
      if (pollStatus && pollStatus.poll.isActive) {
        socket.emit("new-poll", {
          id: pollStatus.poll._id,
          question: pollStatus.poll.question,
          options: pollStatus.poll.options.map((opt) => ({ text: opt.text })),
          timeRemaining: pollStatus.timeRemaining,
        });
      } else {
        socket.emit("waiting-for-poll");
      }

      // Update students list for teachers
      this.broadcastStudentsList(io);
    } catch (error) {
      console.error("Student join error:", error);
      socket.emit("error", { message: "Failed to join as student" });
    }
  }

  // Create a new poll
  async createPoll(socket, io, data) {
    try {
      if (!this.teachers.has(socket.id)) {
        socket.emit("error", { message: "Only teachers can create polls" });
        return;
      }

      const { question, options, timeLimit = 60 } = data;

      // Validate input
      if (!question || !options || options.length < 2) {
        socket.emit("error", {
          message: "Question and at least 2 options are required",
        });
        return;
      }

      // Check if teacher can create new poll
      const canCreate = await PollService.canCreateNewPoll();
      if (!canCreate) {
        socket.emit("error", {
          message:
            "Cannot create new poll. Current poll is still active and not all students have answered.",
        });
        return;
      }

      // Create the poll
      const poll = await PollService.createPoll(question, options, timeLimit);

      // Start poll timer
      this.startPollTimer(io, poll._id, timeLimit);

      // Notify all students about new poll
      io.to("students").emit("new-poll", {
        id: poll._id,
        question: poll.question,
        options: poll.options.map((opt) => ({ text: opt.text })),
        timeLimit: poll.timeLimit,
      });

      // Notify teachers
      io.to("teachers").emit("poll-created", {
        id: poll._id,
        question: poll.question,
        options: poll.options.map((opt) => ({ text: opt.text })),
        timeLimit: poll.timeLimit,
        totalStudents: poll.totalStudents,
      });

      console.log(`Poll created: ${question}`);
    } catch (error) {
      console.error("Create poll error:", error);
      socket.emit("error", { message: "Failed to create poll" });
    }
  }

  // Submit answer to poll
  async submitAnswer(socket, io, data) {
    try {
      const { pollId, optionIndex } = data;

      if (!this.students.has(socket.id)) {
        socket.emit("error", { message: "Only students can submit answers" });
        return;
      }

      const result = await PollService.submitAnswer(socket.id, optionIndex);

      // Send results to student
      socket.emit("answer-submitted", {
        results: result.results,
        isCompleted: result.isCompleted,
      });

      // Update teachers with live results
      io.to("teachers").emit("poll-results-update", {
        results: result.results,
        answeredStudents: result.poll.answeredStudents,
        totalStudents: result.poll.totalStudents,
        isCompleted: result.isCompleted,
      });

      // If poll completed, notify all students
      if (result.isCompleted) {
        this.clearPollTimer(pollId);
        io.to("students").emit("poll-completed", {
          results: result.results,
        });
        io.to("teachers").emit("poll-completed", {
          results: result.results,
        });
      }

      // Update students list for teachers
      this.broadcastStudentsList(io);
    } catch (error) {
      console.error("Submit answer error:", error);
      socket.emit("error", {
        message: error.message || "Failed to submit answer",
      });
    }
  }

  // Remove student
  async removeStudent(socket, io, data) {
    try {
      if (!this.teachers.has(socket.id)) {
        socket.emit("error", { message: "Only teachers can remove students" });
        return;
      }

      const { studentSocketId } = data;

      // Find and disconnect student
      const student = await Student.findOne({ socketId: studentSocketId });
      if (student) {
        student.isConnected = false;
        await student.save();

        // Remove from memory
        this.students.delete(studentSocketId);

        // Notify the student they've been removed
        io.to(studentSocketId).emit("student-removed", {
          message: "You have been removed from the poll",
        });

        // Disconnect the student
        const studentSocket = io.sockets.sockets.get(studentSocketId);
        if (studentSocket) {
          studentSocket.disconnect();
        }

        // Update students list
        this.broadcastStudentsList(io);

        console.log(`Student removed: ${student.name}`);
      }
    } catch (error) {
      console.error("Remove student error:", error);
      socket.emit("error", { message: "Failed to remove student" });
    }
  }

  // Get poll history
  async getPollHistory(socket) {
    try {
      if (!this.teachers.has(socket.id)) {
        socket.emit("error", {
          message: "Only teachers can view poll history",
        });
        return;
      }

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
      console.error("Get poll history error:", error);
      socket.emit("error", { message: "Failed to get poll history" });
    }
  }

  // Handle disconnect
  async handleDisconnect(socket, io) {
    try {
      if (this.teachers.has(socket.id)) {
        this.teachers.delete(socket.id);
        console.log(`Teacher disconnected: ${socket.id}`);
      }

      if (this.students.has(socket.id)) {
        const student = this.students.get(socket.id);
        this.students.delete(socket.id);

        // Update student status in database
        await Student.updateOne(
          { socketId: socket.id },
          { isConnected: false }
        );

        // Update students list for teachers
        this.broadcastStudentsList(io);

        console.log(`Student disconnected: ${student?.name || socket.id}`);
      }
    } catch (error) {
      console.error("Disconnect handling error:", error);
    }
  }

  // Start poll timer
  startPollTimer(io, pollId, timeLimit) {
    // Clear existing timer if any
    this.clearPollTimer(pollId);

    const timer = setTimeout(async () => {
      try {
        await PollService.endActivePoll();

        // Get final results
        const pollStatus = await PollService.getCurrentPollStatus();
        if (pollStatus) {
          // Notify all users that time is up
          io.emit("poll-time-up", {
            results: pollStatus.results,
          });
        }

        this.clearPollTimer(pollId);
      } catch (error) {
        console.error("Poll timer error:", error);
      }
    }, timeLimit * 1000);

    this.pollTimers.set(pollId.toString(), timer);
  }

  // Clear poll timer
  clearPollTimer(pollId) {
    const timer = this.pollTimers.get(pollId.toString());
    if (timer) {
      clearTimeout(timer);
      this.pollTimers.delete(pollId.toString());
    }
  }

  // Broadcast students list to all teachers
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
      console.error("Broadcast students list error:", error);
    }
  }
}

// Export singleton instance
const socketService = new SocketService();
module.exports = socketService;
