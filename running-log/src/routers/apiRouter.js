// adding an api router to meet the requirement of creating an api
const express = require("express");
const router = express.Router();

// bringing in the corresponding api controller
const apiController = require("../controllers/apiController");

// getting all runs (similiar to the run router)
router.get("/runs", apiController.getRuns);
// getting filtered runs
router.get("/runs/stats", apiController.getRunStats);

// posting new runs
router.post("/runs", apiController.createRun);

// updating an existing run
router.put('/runs/:id', apiController.updateRun);

// deleting a run
router.delete('/runs/:id', apiController.deleteRun);

module.exports = router;
