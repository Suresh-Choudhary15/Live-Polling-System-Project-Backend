const express = require("express");
const router = express.Router();
const pollController = require("../controllers/pollController");
const { validatePoll, validateAnswer } = require("../middleware/validation");

// Create a new poll
router.post("/", validatePoll, pollController.createPoll);

// Get current active poll
router.get("/current", pollController.getCurrentPoll);

// Submit answer to poll
router.post("/answer", validateAnswer, pollController.submitAnswer);

// Get poll results
router.get("/:pollId/results", pollController.getPollResults);

// End current poll
router.post("/end", pollController.endPoll);

module.exports = router;
