// router and express for stats page 
const express = require("express");
const router = express.Router();

// bringing in the stats controller
const statsController = require("../controllers/statsController");

// if i understood how this works right, the route will just be '/' because I'll mount this to '/stats' 
router.get('/', statsController.showStats);

module.exports = router;