const mongoose = require("mongoose");

const pollHistorySchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
    },
    options: [
      {
        text: String,
        votes: Number,
        percentage: Number,
      },
    ],
    totalParticipants: {
      type: Number,
      required: true,
    },
    totalVotes: {
      type: Number,
      required: true,
    },
    timeLimit: {
      type: Number,
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    endedAt: {
      type: Date,
      required: true,
    },
    duration: {
      type: Number, // in seconds
    },
  },
  {
    timestamps: true,
  }
);

// Calculate duration before saving
pollHistorySchema.pre("save", function (next) {
  if (this.startedAt && this.endedAt) {
    this.duration = Math.floor((this.endedAt - this.startedAt) / 1000);
  }
  next();
});

module.exports = mongoose.model("PollHistory", pollHistorySchema);
