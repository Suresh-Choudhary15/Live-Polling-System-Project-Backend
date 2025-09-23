const mongoose = require("mongoose");

const optionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true,
  },
  votes: {
    type: Number,
    default: 0,
  },
  voters: [
    {
      type: String, // student socket id
    },
  ],
});

const pollSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
      trim: true,
    },
    options: [optionSchema],
    timeLimit: {
      type: Number,
      default: 60, // seconds
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    startedAt: {
      type: Date,
    },
    endedAt: {
      type: Date,
    },
    totalStudents: {
      type: Number,
      default: 0,
    },
    answeredStudents: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Calculate percentages for each option
pollSchema.methods.getResults = function () {
  const totalVotes = this.options.reduce(
    (sum, option) => sum + option.votes,
    0
  );

  return this.options.map((option) => ({
    text: option.text,
    votes: option.votes,
    percentage:
      totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0,
  }));
};

// Check if all students have answered
pollSchema.methods.isAllAnswered = function () {
  return this.answeredStudents >= this.totalStudents && this.totalStudents > 0;
};

module.exports = mongoose.model("Poll", pollSchema);
