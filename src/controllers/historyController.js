const PollHistory = require("../models/PollHistory");

const historyController = {
  // Get all poll history
  async getPollHistory(req, res) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const history = await PollHistory.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await PollHistory.countDocuments();

      res.json({
        success: true,
        history: history.map((poll) => ({
          id: poll._id,
          question: poll.question,
          options: poll.options,
          totalParticipants: poll.totalParticipants,
          totalVotes: poll.totalVotes,
          timeLimit: poll.timeLimit,
          duration: poll.duration,
          startedAt: poll.startedAt,
          endedAt: poll.endedAt,
          createdAt: poll.createdAt,
        })),
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasMore: skip + history.length < total,
        },
      });
    } catch (error) {
      console.error("Get poll history error:", error);
      res.status(500).json({ error: "Failed to get poll history" });
    }
  },

  // Get specific poll from history
  async getPollById(req, res) {
    try {
      const { pollId } = req.params;

      const poll = await PollHistory.findById(pollId);
      if (!poll) {
        return res.status(404).json({ error: "Poll not found in history" });
      }

      res.json({
        success: true,
        poll: {
          id: poll._id,
          question: poll.question,
          options: poll.options,
          totalParticipants: poll.totalParticipants,
          totalVotes: poll.totalVotes,
          timeLimit: poll.timeLimit,
          duration: poll.duration,
          startedAt: poll.startedAt,
          endedAt: poll.endedAt,
          createdAt: poll.createdAt,
        },
      });
    } catch (error) {
      console.error("Get poll by ID error:", error);
      res.status(500).json({ error: "Failed to get poll" });
    }
  },

  // Delete poll from history
  async deletePollHistory(req, res) {
    try {
      const { pollId } = req.params;

      const deletedPoll = await PollHistory.findByIdAndDelete(pollId);
      if (!deletedPoll) {
        return res.status(404).json({ error: "Poll not found in history" });
      }

      res.json({
        success: true,
        message: "Poll deleted from history successfully",
      });
    } catch (error) {
      console.error("Delete poll history error:", error);
      res.status(500).json({ error: "Failed to delete poll from history" });
    }
  },

  // Get poll statistics
  async getPollStatistics(req, res) {
    try {
      const totalPolls = await PollHistory.countDocuments();

      const stats = await PollHistory.aggregate([
        {
          $group: {
            _id: null,
            totalPolls: { $sum: 1 },
            totalParticipants: { $sum: "$totalParticipants" },
            totalVotes: { $sum: "$totalVotes" },
            avgDuration: { $avg: "$duration" },
            avgParticipants: { $avg: "$totalParticipants" },
          },
        },
      ]);

      const recentPolls = await PollHistory.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select("question totalParticipants totalVotes createdAt");

      res.json({
        success: true,
        statistics: {
          totalPolls,
          totalParticipants: stats[0]?.totalParticipants || 0,
          totalVotes: stats[0]?.totalVotes || 0,
          averageDuration: Math.round(stats[0]?.avgDuration || 0),
          averageParticipants: Math.round(stats[0]?.avgParticipants || 0),
          recentPolls: recentPolls.map((poll) => ({
            id: poll._id,
            question: poll.question,
            participants: poll.totalParticipants,
            votes: poll.totalVotes,
            date: poll.createdAt,
          })),
        },
      });
    } catch (error) {
      console.error("Get poll statistics error:", error);
      res.status(500).json({ error: "Failed to get poll statistics" });
    }
  },
};

module.exports = historyController;
