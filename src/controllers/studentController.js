const Student = require("../models/Student");
const Poll = require("../models/Poll");

const studentController = {
  // Register a new student
  async registerStudent(req, res) {
    try {
      const { name, socketId } = req.body;

      if (!name || !socketId) {
        return res
          .status(400)
          .json({ error: "Name and socket ID are required" });
      }

      // Check if student with this socket ID already exists
      let student = await Student.findOne({ socketId });

      if (student) {
        // Update existing student
        student.name = name.trim();
        student.isConnected = true;
        await student.save();
      } else {
        // Create new student
        student = new Student({
          name: name.trim(),
          socketId,
          isConnected: true,
        });
        await student.save();
      }

      res.status(201).json({
        success: true,
        student: {
          id: student._id,
          name: student.name,
          socketId: student.socketId,
        },
      });
    } catch (error) {
      console.error("Register student error:", error);
      res.status(500).json({ error: "Failed to register student" });
    }
  },

  // Get all connected students
  async getConnectedStudents(req, res) {
    try {
      const students = await Student.find({ isConnected: true })
        .select("name socketId hasAnswered createdAt")
        .sort({ createdAt: 1 });

      res.json({
        success: true,
        students: students.map((student) => ({
          id: student._id,
          name: student.name,
          socketId: student.socketId,
          hasAnswered: student.hasAnswered,
          joinedAt: student.createdAt,
        })),
        total: students.length,
      });
    } catch (error) {
      console.error("Get connected students error:", error);
      res.status(500).json({ error: "Failed to get students" });
    }
  },

  // Remove a student
  async removeStudent(req, res) {
    try {
      const { studentId } = req.params;

      const student = await Student.findById(studentId);
      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }

      // Mark as disconnected instead of deleting
      student.isConnected = false;
      await student.save();

      // If there's an active poll, update the total student count
      const activePoll = await Poll.findOne({ isActive: true });
      if (activePoll) {
        activePoll.totalStudents = Math.max(0, activePoll.totalStudents - 1);
        await activePoll.save();
      }

      res.json({
        success: true,
        message: "Student removed successfully",
      });
    } catch (error) {
      console.error("Remove student error:", error);
      res.status(500).json({ error: "Failed to remove student" });
    }
  },

  // Update student connection status
  async updateConnectionStatus(req, res) {
    try {
      const { socketId } = req.params;
      const { isConnected } = req.body;

      const student = await Student.findOne({ socketId });
      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }

      student.isConnected = isConnected;
      await student.save();

      // Update poll total if there's an active poll
      if (!isConnected) {
        const activePoll = await Poll.findOne({ isActive: true });
        if (activePoll) {
          activePoll.totalStudents = Math.max(0, activePoll.totalStudents - 1);
          await activePoll.save();
        }
      }

      res.json({
        success: true,
        message: "Connection status updated",
      });
    } catch (error) {
      console.error("Update connection status error:", error);
      res.status(500).json({ error: "Failed to update connection status" });
    }
  },

  // Get student by socket ID
  async getStudentBySocket(req, res) {
    try {
      const { socketId } = req.params;

      const student = await Student.findOne({ socketId, isConnected: true });
      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }

      res.json({
        success: true,
        student: {
          id: student._id,
          name: student.name,
          hasAnswered: student.hasAnswered,
          currentAnswer: student.currentAnswer,
        },
      });
    } catch (error) {
      console.error("Get student by socket error:", error);
      res.status(500).json({ error: "Failed to get student" });
    }
  },
};

module.exports = studentController;
