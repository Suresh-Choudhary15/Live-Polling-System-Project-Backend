const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    socketId: {
      type: String,
      required: true,
      unique: true,
    },
    isConnected: {
      type: Boolean,
      default: true,
    },
    hasAnswered: {
      type: Boolean,
      default: false,
    },
    currentAnswer: {
      pollId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Poll",
      },
      optionIndex: {
        type: Number,
      },
      answeredAt: {
        type: Date,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Reset answer status for new poll
studentSchema.methods.resetForNewPoll = function () {
  this.hasAnswered = false;
  this.currentAnswer = {};
  return this.save();
};

// Submit answer for current poll
studentSchema.methods.submitAnswer = function (pollId, optionIndex) {
  this.hasAnswered = true;
  this.currentAnswer = {
    pollId,
    optionIndex,
    answeredAt: new Date(),
  };
  return this.save();
};

module.exports = mongoose.model("Student", studentSchema);
