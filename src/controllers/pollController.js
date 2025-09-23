const Poll = require("../models/Poll");
const Student = require("../models/Student");
const PollHistory = require("../models/PollHistory");

const pollController = {
  // Create a new poll
  async createPoll(req, res) {
    try {
      const { question, options, timeLimit = 60 } = req.body;

      // Validate input
      if (!question || !options || options.length < 2) {
        return res.status(400).json({
          error: "Question and at least 2 options are required",
        });
      }

      // Check if there's an active poll
      const activePoll = await Poll.findOne({ isActive: true });
      if (activePoll) {
        return res.status(400).json({
          error: "There is already an active poll. Please end it first.",
        });
      }

      // Get current student count
      const studentCount = await Student.countDocuments({ isConnected: true });

      // Create new poll
      const poll = new Poll({
        question,
        options: options.map((text) => ({ text, votes: 0, voters: [] })),
        timeLimit,
        isActive: true,
        startedAt: new Date(),
        totalStudents: studentCount,
      });

      await poll.save();

      // Reset all students' answer status
      await Student.updateMany(
        { isConnected: true },
        {
          hasAnswered: false,
          currentAnswer: {},
        }
      );

      res.status(201).json({
        success: true,
        poll: {
          id: poll._id,
          question: poll.question,
          options: poll.options.map((opt) => ({ text: opt.text })),
          timeLimit: poll.timeLimit,
          totalStudents: poll.totalStudents,
        },
      });
    } catch (error) {
      console.error("Create poll error:", error);
      res.status(500).json({ error: "Failed to create poll" });
    }
  },

  // Get current active poll
  async getCurrentPoll(req, res) {
    try {
      const poll = await Poll.findOne({ isActive: true });

      if (!poll) {
        return res.status(404).json({ error: "No active poll found" });
      }

      res.json({
        success: true,
        poll: {
          id: poll._id,
          question: poll.question,
          options: poll.options.map((opt) => ({ text: opt.text })),
          timeLimit: poll.timeLimit,
          startedAt: poll.startedAt,
          totalStudents: poll.totalStudents,
          answeredStudents: poll.answeredStudents,
        },
      });
    } catch (error) {
      console.error("Get current poll error:", error);
      res.status(500).json({ error: "Failed to get current poll" });
    }
  },

  // Submit answer to poll
  async submitAnswer(req, res) {
    try {
      const { pollId, optionIndex, studentId } = req.body;

      // Find the poll and student
      const poll = await Poll.findById(pollId);
      const student = await Student.findOne({ socketId: studentId });

      if (!poll || !poll.isActive) {
        return res.status(404).json({ error: "Poll not found or not active" });
      }

      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }

      if (student.hasAnswered) {
        return res.status(400).json({ error: "Student has already answered" });
      }

      if (optionIndex < 0 || optionIndex >= poll.options.length) {
        return res.status(400).json({ error: "Invalid option index" });
      }

      // Update poll with the vote
      poll.options[optionIndex].votes += 1;
      poll.options[optionIndex].voters.push(studentId);
      poll.answeredStudents += 1;

      // Update student
      await student.submitAnswer(pollId, optionIndex);

      // Check if all students have answered
      if (poll.isAllAnswered()) {
        poll.isActive = false;
        poll.isCompleted = true;
        poll.endedAt = new Date();
      }

      await poll.save();

      res.json({
        success: true,
        results: poll.getResults(),
        isCompleted: poll.isCompleted,
      });
    } catch (error) {
      console.error("Submit answer error:", error);
      res.status(500).json({ error: "Failed to submit answer" });
    }
  },

  // Get poll results
  async getPollResults(req, res) {
    try {
      const { pollId } = req.params;
      const poll = await Poll.findById(pollId);

      if (!poll) {
        return res.status(404).json({ error: "Poll not found" });
      }

      res.json({
        success: true,
        results: poll.getResults(),
        totalStudents: poll.totalStudents,
        answeredStudents: poll.answeredStudents,
        isCompleted: poll.isCompleted,
      });
    } catch (error) {
      console.error("Get poll results error:", error);
      res.status(500).json({ error: "Failed to get poll results" });
    }
  },

  // End current poll
  async endPoll(req, res) {
    try {
      const poll = await Poll.findOne({ isActive: true });

      if (!poll) {
        return res.status(404).json({ error: "No active poll found" });
      }

      // End the poll
      poll.isActive = false;
      poll.isCompleted = true;
      poll.endedAt = new Date();
      await poll.save();

      // Save to history
      const historyEntry = new PollHistory({
        question: poll.question,
        options: poll.getResults(),
        totalParticipants: poll.totalStudents,
        totalVotes: poll.answeredStudents,
        timeLimit: poll.timeLimit,
        startedAt: poll.startedAt,
        endedAt: poll.endedAt,
      });

      await historyEntry.save();

      res.json({
        success: true,
        message: "Poll ended successfully",
        results: poll.getResults(),
      });
    } catch (error) {
      console.error("End poll error:", error);
      res.status(500).json({ error: "Failed to end poll" });
    }
  },
};

module.exports = pollController;
