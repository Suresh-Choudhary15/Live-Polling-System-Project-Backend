const express = require("express");
const router = express.Router();
const historyController = require("../controllers/historyController");

// Get all poll history with pagination
router.get("/", historyController.getPollHistory);

// Get specific poll from history
router.get("/:pollId", historyController.getPollById);

// Delete poll from history
router.delete("/:pollId", historyController.deletePollHistory);

// Get poll statistics
router.get("/stats/overview", historyController.getPollStatistics);

module.exports = router;
