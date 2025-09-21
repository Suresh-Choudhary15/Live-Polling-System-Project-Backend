const express = require("express");
const router = express.Router();
const studentController = require("../controllers/studentController");
const { validateStudent } = require("../middleware/validation");

// Register a new student
router.post("/register", validateStudent, studentController.registerStudent);

// Get all connected students
router.get("/", studentController.getConnectedStudents);

// Get student by socket ID
router.get("/socket/:socketId", studentController.getStudentBySocket);

// Remove a student
router.delete("/:studentId", studentController.removeStudent);

// Update student connection status
router.patch("/:socketId/connection", studentController.updateConnectionStatus);

module.exports = router;
