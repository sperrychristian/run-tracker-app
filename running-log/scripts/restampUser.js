// one-off script to move my runs, shoes, and routes from an old mongo user id to my current one
// usage: node scripts/restampUser.js --email=myemail@gmail.com --from=OLDMONGOID [--dry]

// loading my environment variables first so the database connections have their credentials
require("dotenv").config();
require("reflect-metadata");

const mongoose = require("mongoose");

// pulling in the postgres connection, the three owned entities, and the mongo user model
const postgres = require("../src/app-data-source");
const RunTable = require("../src/entities/Run.entities");
const ShoeTable = require("../src/entities/Shoe.entities");
const RouteTable = require("../src/entities/Route.entities");
const User = require("../src/models/User");

// the google email i signed in with, this is how the script finds my current mongo user
const emailArg = process.argv.find((arg) => arg.startsWith("--email="));
const userEmail = emailArg ? emailArg.replace("--email=", "") : null;

// the old mongo id my rows are stamped with right now
const fromArg = process.argv.find((arg) => arg.startsWith("--from="));
const fromUserId = fromArg ? fromArg.replace("--from=", "") : null;

// --dry just prints the counts and saves nothing
const isDryRun = process.argv.includes("--dry");

async function restampUser() {
  if (!userEmail || !fromUserId) {
    console.log("pass both --email=myemail@gmail.com and --from=oldMongoId");
    process.exit(1);
  }

  // finding my current user in mongo, i have to sign in with google once before this works
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ email: userEmail });
  if (!user) {
    console.log("no user with that email, sign in with google once first");
    await mongoose.disconnect();
    process.exit(1);
  }
  const newUserId = user.id;
  console.log("moving rows to:", user.displayName, newUserId);

  // nothing to do if the ids already match
  if (newUserId === fromUserId) {
    console.log("the old id and the current id are the same, nothing to move");
    await mongoose.disconnect();
    process.exit(0);
  }

  await postgres.initialize();
  const runRepo = postgres.getRepository(RunTable);
  const shoeRepo = postgres.getRepository(ShoeTable);
  const routeRepo = postgres.getRepository(RouteTable);

  // counting what is stamped with the old id right now
  const runCount = await runRepo.count({ where: { userId: fromUserId } });
  const shoeCount = await shoeRepo.count({ where: { userId: fromUserId } });
  const routeCount = await routeRepo.count({ where: { userId: fromUserId } });
  console.log("found with the old id, runs:", runCount, "| shoes:", shoeCount, "| routes:", routeCount);

  if (isDryRun) {
    console.log("dry run, nothing saved");
  } else {
    // swapping the old id for my current one on every table
    await runRepo.update({ userId: fromUserId }, { userId: newUserId });
    await shoeRepo.update({ userId: fromUserId }, { userId: newUserId });
    await routeRepo.update({ userId: fromUserId }, { userId: newUserId });
    console.log("moved runs:", runCount, "| shoes:", shoeCount, "| routes:", routeCount);
  }

  // closing both connections so the script exits
  await postgres.destroy();
  await mongoose.disconnect();
}

restampUser().catch((error) => {
  console.log("restamp failed", error);
  process.exit(1);
});