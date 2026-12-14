// ai generated seeding script for my garmin runs
// seeding my runs from the garmin csv and making sure every row belongs to my google user
// usage: seed my runs 

// loading my environment variables first so the database connections have their credentials
require("dotenv").config();
require("reflect-metadata");

const fs = require("fs");
const path = require("path");
const dayjs = require("dayjs");
const mongoose = require("mongoose");
const { IsNull } = require("typeorm");
const { parse } = require("csv-parse/sync");

// pulling in the postgres connection, the three owned entities, and the mongo user model
const postgres = require("../src/app-data-source");
const RunTable = require("../src/entities/Run.entities");
const ShoeTable = require("../src/entities/Shoe.entities");
const RouteTable = require("../src/entities/Route.entities");
const User = require("../src/models/User");

// change this to true if my garmin account exports kilometers
const DISTANCE_IS_KM = false;

// the csv file sitting in the project root, can pass a different name as the first argument
const csvName = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "Activities 1.csv";
const csvPath = path.join(__dirname, "..", csvName);

// the google email i signed in with, this is how the script finds my mongo user
const emailArg = process.argv.find((arg) => arg.startsWith("--email="));
const userEmail = emailArg ? emailArg.replace("--email=", "") : null;

// --dry just prints what it would do and saves nothing
const isDryRun = process.argv.includes("--dry");

// turning a garmin time like 00:52:30 or 52:30 into decimal minutes
function timeToMinutes(timeText) {
  const parts = String(timeText).trim().split(":").map(parseFloat);
  if (parts.some(isNaN)) return null;
  if (parts.length === 3) return parts[0] * 60 + parts[1] + parts[2] / 60;
  if (parts.length === 2) return parts[0] + parts[1] / 60;
  return null;
}

async function seedRuns() {
  if (!userEmail) {
    console.log("pass my google email like --email=myemail@gmail.com");
    process.exit(1);
  }

  // reading the csv, bom true because garmin files can start with a hidden character
  const csvText = fs.readFileSync(csvPath, "utf-8");
  const rows = parse(csvText, { columns: true, skip_empty_lines: true, bom: true });
  console.log("rows in csv:", rows.length);

  // checking this is the activities export and not a monthly summary before touching the database
  const neededColumns = ["Activity Type", "Date", "Distance", "Time"];
  const missingColumns = neededColumns.filter((column) => !(rows[0] && column in rows[0]));
  if (missingColumns.length > 0) {
    console.log("this csv is missing columns:", missingColumns.join(", "));
    console.log("columns i found:", Object.keys(rows[0] || {}).join(", "));
    process.exit(1);
  }

  // finding my user in mongo, i have to sign in with google once before this works
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ email: userEmail });
  if (!user) {
    console.log("no user with that email, sign in with google once first");
    await mongoose.disconnect();
    process.exit(1);
  }
  const userId = user.id;
  console.log("seeding for:", user.displayName);

  await postgres.initialize();
  const runRepo = postgres.getRepository(RunTable);
  const shoeRepo = postgres.getRepository(ShoeTable);
  const routeRepo = postgres.getRepository(RouteTable);

  // loading my runs plus any runs with no owner yet, so i can skip anything already in the table
  const existingRuns = await runRepo.find({
    where: [{ userId: userId }, { userId: IsNull() }],
  });
  const existingKeys = new Set(
    existingRuns.map((run) => dayjs(run.runDate).format("YYYY-MM-DD") + "|" + Number(run.distanceMiles).toFixed(2))
  );

  // runs with no owner are the old imported ones, they get claimed below
  const unownedRuns = existingRuns.filter((run) => run.userId === null).length;

  let newRuns = [];
  let skipped = 0;

  for (let row of rows) {
    // only keeping running activities, this also catches trail running and treadmill running
    if (!String(row["Activity Type"]).includes("Running")) {
      skipped++;
      continue;
    }

    // distance can have commas in it, so i strip them before converting
    let distance = parseFloat(String(row["Distance"]).replace(/,/g, ""));
    if (DISTANCE_IS_KM) distance = distance * 0.621371;

    const minutes = timeToMinutes(row["Time"]);

    // skipping rows with no distance or a zero time since pace divides by distance, garmin has a 12 mile street running row with 00:00:00
    if (isNaN(distance) || distance <= 0 || minutes === null || minutes <= 0) {
      skipped++;
      continue;
    }

    const runDate = dayjs(row["Date"]).format("YYYY-MM-DD");
    const key = runDate + "|" + distance.toFixed(2);

    // skipping runs that are already in the table
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }
    existingKeys.add(key);

    newRuns.push(
      runRepo.create({
        userId: userId,
        runDate: runDate,
        distanceMiles: distance.toFixed(2),
        durationMinutes: minutes.toFixed(2),
        notes: row["Title"] || null,
        effort: null,
        shoe: null,
        route: null,
      })
    );
  }

  console.log("old runs to claim:", unownedRuns);
  console.log("new runs to add:", newRuns.length, "| skipped:", skipped);

  if (isDryRun) {
    // showing the first few so i can check the units and dates look right
    console.log(newRuns.slice(0, 5));
    console.log("dry run, nothing saved");
  } else {
    // claiming every row with no owner for me, runs first then shoes and routes
    const claimedRuns = await runRepo.update({ userId: IsNull() }, { userId: userId });
    const claimedShoes = await shoeRepo.update({ userId: IsNull() }, { userId: userId });
    const claimedRoutes = await routeRepo.update({ userId: IsNull() }, { userId: userId });
    console.log("claimed runs:", claimedRuns.affected, "| shoes:", claimedShoes.affected, "| routes:", claimedRoutes.affected);

    await runRepo.save(newRuns);
    console.log("saved", newRuns.length, "runs");
  }

  // closing both connections so the script exits
  await postgres.destroy();
  await mongoose.disconnect();
}

seedRuns().catch((error) => {
  console.log("seed failed", error);
  process.exit(1);
});