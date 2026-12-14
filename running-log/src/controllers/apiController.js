// importing typeorm filters that make it easy to filter between a range
const { Between, MoreThanOrEqual, LessThanOrEqual, IsNull } = require("typeorm");

// setting up postgres variable
const postgres = require("../app-data-source");

// connecting to the run table
const RunTable = require("../entities/Run.entities");
const runRepo = postgres.manager.getRepository(RunTable);

// get for /api/runs, this thus returns all of the signed in users runs
async function getRuns(req, res) {
  const runs = await runRepo.find({
    where: { userId: req.user.id },
    order: { runDate: "DESC" },
  });

  // responding with json data instead of rendering an ejs page like the rest of my routes
  res.json(runs);
}

// getting /api/runs/stats, totals for the signed in user's runs with filters
async function getRunStats(req, res) {
  // the page defuault will always just be starting with just the signed in user's runs
  const filters = { userId: req.user.id };

  // filter by shoe if one was sent
  if (req.query.shoeId) {
    const shoeId = Number(req.query.shoeId);
    if (isNaN(shoeId)) {
      return res.status(400).json({ error: "shoeId must be a number" });
    }
    filters.shoe = { id: shoeId };
  }

  // filtering by date range using the built in typeORM filtering syntax, making it so user doesnt have to fill out both the from and to fields if they don't want to
  if (req.query.from && req.query.to) {
    filters.runDate = Between(req.query.from, req.query.to);
  } else if (req.query.from) {
    filters.runDate = MoreThanOrEqual(req.query.from);
  } else if (req.query.to) {
    filters.runDate = LessThanOrEqual(req.query.to);
  }

  // applying all filters at once
  const runs = await runRepo.find({ where: filters });

  // adding up the totals similiar to the dashboard, just based on the custom filtered query instead
  let totalMiles = 0;
  let totalMinutes = 0;
  let longestRun = 0;
  for (let run of runs) {
    const miles = parseFloat(run.distanceMiles);
    totalMiles += miles;
    totalMinutes += parseFloat(run.durationMinutes);
    if (miles > longestRun) {
      longestRun = miles;
    }
  }

  // pace is total minutes over total miles, guarding against dividing by zero - had to look up padstart syntax
  const paceSeconds =
    totalMiles > 0 ? Math.round((totalMinutes / totalMiles) * 60) : 0;
  const averagePace =
    Math.floor(paceSeconds / 60) +
    ":" +
    String(paceSeconds % 60).padStart(2, "0");

  // sending the filtered json response for our stats page
  res.json({
    runCount: runs.length,
    totalMiles: Number(totalMiles.toFixed(1)),
    totalMinutes: Number(totalMinutes.toFixed(1)),
    longestRun: Number(longestRun.toFixed(1)),
    averagePace: averagePace,
  });
}

// function to handle creating an new run via the api
async function createRun(req, res) {
  // confirming runDate, distanceMiles, and durationMinutes are all their before we try to add to the database
  if (
    !req.body.runDate ||
    !req.body.distanceMiles ||
    !req.body.durationMinutes
  ) {
    return res
      .status(400)
      .json({
        error: "missing either run date, distance miles, or duration minutes",
      });
  }
  const newRun = runRepo.create();
  // stamping the run with the signed in user so only they can see it
  newRun.userId = req.user.id;

  // add fields to the new run
  newRun.runDate = req.body.runDate;
  newRun.distanceMiles = req.body.distanceMiles;
  newRun.durationMinutes = req.body.durationMinutes;

  // empty effort comes in as an empty string so i turn it into null
  newRun.effort = req.body.effort ? parseInt(req.body.effort) : null;
  newRun.notes = req.body.notes;

  // tags is an array of objects with just the id in each
  newRun.tags = []
    .concat(req.body.tags || [])
    .map((tagId) => ({ id: parseInt(tagId) }));

  // save and write the new line to the runs table
  await runRepo.save(newRun);

  // sending back json data in my post request
  res.status(201).json(newRun);
}

// function to update a run (from the api)
async function updateRun(req, res) {
    const id = Number(req.params.id);

    // confirm id is a number from url 
    if (isNaN(id)) {
        return res
      .status(400)
      .json({
        error: "this run id isn't valid",
      });
    }

    // query the run we are updating
   const updateRun = await runRepo.findOne({ where: { id: id, userId: req.user.id } })

   // confirming update run didn't return null
   if (!updateRun) {
    return res
      .status(404)
      .json({
        error: "couldn't find the run you want to update in the database",
      });
  }

    // confirming runDate, distanceMiles, and durationMinutes are all their before we try to update the database
  if (
    !req.body.runDate ||
    !req.body.distanceMiles ||
    !req.body.durationMinutes
  ) {
    return res
      .status(400)
      .json({
        error: "missing either run date, distance miles, or duration minutes",
      });
  }

    // update fields on existing run
  updateRun.id = id;
  updateRun.runDate = req.body.runDate;
  updateRun.distanceMiles = req.body.distanceMiles;
  updateRun.durationMinutes = req.body.durationMinutes;
  updateRun.effort = req.body.effort ? parseInt(req.body.effort) : null;
  updateRun.notes = req.body.notes || null;

  // save the new run to the database
  await runRepo.save(updateRun);
  
  // response for the update run
  res.status(200).json(updateRun)
}

// function to delete an existing run (from the api)
async function deleteRun(req, res) {
    const id = Number(req.params.id);

    // confirm id is a number from url 
    if (isNaN(id)) {
        return res
      .status(400)
      .json({
        error: "this run id isn't valid",
      });
    }

    // delete the run
   const deleteResult = await runRepo.delete({ id: id, userId: req.user.id })

   // send appropriate response based on whether or not deletion worked 
   if (deleteResult.affected > 0) {
    res.status(204).send();
   } else {
    res.status(404).json({error: 'error deleting run from database'})
   }
}

module.exports = { getRuns, getRunStats, createRun, updateRun, deleteRun };
