const Poll = require("../models/Poll");
const Student = require("../models/Student");
const PollHistory = require("../models/PollHistory");

class PollService {
  // Check if teacher can create a new poll
  static async canCreateNewPoll() {
    const activePoll = await Poll.findOne({ isActive: true });
    if (activePoll) {
      // Check if all students have answered
      return activePoll.isAllAnswered();
    }
    return true;
  }

  // Create a new poll
  static async createPoll(question, options, timeLimit = 60) {
    try {
      // End any existing active poll
      await this.endActivePoll();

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

      return poll;
    } catch (error) {
      console.error("Poll service create error:", error);
      throw error;
    }
  }

  // End the currently active poll
  static async endActivePoll() {
    try {
      const activePoll = await Poll.findOne({ isActive: true });
      if (!activePoll) return null;

      activePoll.isActive = false;
      activePoll.isCompleted = true;
      activePoll.endedAt = new Date();
      await activePoll.save();

      // Save to history
      await this.savePollToHistory(activePoll);

      return activePoll;
    } catch (error) {
      console.error("End active poll error:", error);
      throw error;
    }
  }

  // Save completed poll to history
  static async savePollToHistory(poll) {
    try {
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
      return historyEntry;
    } catch (error) {
      console.error("Save to history error:", error);
      throw error;
    }
  }

  // Submit an answer to the active poll
  static async submitAnswer(studentSocketId, optionIndex) {
    try {
      const activePoll = await Poll.findOne({ isActive: true });
      const student = await Student.findOne({ socketId: studentSocketId });

      if (!activePoll) {
        throw new Error("No active poll found");
      }

      if (!student || !student.isConnected) {
        throw new Error("Student not found or not connected");
      }

      if (student.hasAnswered) {
        throw new Error("Student has already answered");
      }

      if (optionIndex < 0 || optionIndex >= activePoll.options.length) {
        throw new Error("Invalid option index");
      }

      // Update poll with the vote
      activePoll.options[optionIndex].votes += 1;
      activePoll.options[optionIndex].voters.push(studentSocketId);
      activePoll.answeredStudents += 1;

      // Update student
      await student.submitAnswer(activePoll._id, optionIndex);

      // Check if all students have answered
      if (activePoll.isAllAnswered()) {
        activePoll.isActive = false;
        activePoll.isCompleted = true;
        activePoll.endedAt = new Date();
      }

      await activePoll.save();

      return {
        poll: activePoll,
        results: activePoll.getResults(),
        isCompleted: activePoll.isCompleted,
      };
    } catch (error) {
      console.error("Submit answer error:", error);
      throw error;
    }
  }

  // Get current poll status
  static async getCurrentPollStatus() {
    try {
      const activePoll = await Poll.findOne({ isActive: true });
      if (!activePoll) return null;

      const connectedStudents = await Student.countDocuments({
        isConnected: true,
      });
      const answeredStudents = await Student.countDocuments({
        isConnected: true,
        hasAnswered: true,
      });

      return {
        poll: activePoll,
        connectedStudents,
        answeredStudents,
        results: activePoll.getResults(),
        timeRemaining: this.getTimeRemaining(activePoll),
      };
    } catch (error) {
      console.error("Get current poll status error:", error);
      throw error;
    }
  }

  // Calculate time remaining for active poll
  static getTimeRemaining(poll) {
    if (!poll || !poll.isActive || !poll.startedAt) return 0;

    const elapsed = Math.floor((Date.now() - poll.startedAt.getTime()) / 1000);
    const remaining = Math.max(0, poll.timeLimit - elapsed);

    return remaining;
  }

  // Auto-end poll when time limit is reached
  static async checkAndEndExpiredPolls() {
    try {
      const activePoll = await Poll.findOne({ isActive: true });
      if (!activePoll) return;

      const timeRemaining = this.getTimeRemaining(activePoll);
      if (timeRemaining <= 0) {
        await this.endActivePoll();
        return activePoll;
      }

      return null;
    } catch (error) {
      console.error("Check expired polls error:", error);
      throw error;
    }
  }
}

module.exports = PollService;
