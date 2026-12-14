// loading my environment variables from .env
require("dotenv").config();

// run the loading code for reflect meta-data
require('reflect-metadata')

// pulling in mongo connection function
const connectToMongo = require("./mongo");

// pulling in the database connection
const postgreSQL = require("./app-data-source");

// pulling in the rate limiter, the library i picked that wasn't taught in class
const { rateLimit } = require("express-rate-limit");

// establishing express as a variable
const express = require("express");

// pulling in sessions and the mongo session store
const session = require("express-session");
const { MongoStore } = require("connect-mongo");

// requiring passport for authentication 
const passport = require("./auth");

// listen for requests using app
const app = express();

// render sits in front of my app as a proxy, this makes express see the real visitor ip instead of render's
app.set("trust proxy", 1);

// pulling in path so i can point express at my views and public folders
const path = require("path");

// telling express to render pages with ejs from the views folder
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// middleware to read incoming json from post requests associated with the api
app.use(express.json());

// giving my css and chart js files from the public folder
app.use(express.static(path.join(__dirname, "..", "public")));

// utilizing a new library for the final!
// limiting calls on the api by user, 300 requests per 15 minutes per visitor, json error so the api keeps answering in json
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "too many requests, try again in a few minutes" },
});

// stricter limiter for sign in routes, 30 requests per 15 minutes per visitor
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

// pulling in each router file
const runRouter = require("./routers/runRouter");
const shoeRouter = require("./routers/shoeRouter");
const routeRouter = require("./routers/routeRouter");
const dashboardRouter = require("./routers/dashboardRouter");
const authRouter = require("./routers/authRouter");
const apiRouter = require("./routers/apiRouter");
const statsRouter = require("./routers/statsRouter");
const requireLogin = require("./middleware/requireLogin");

// lets me read form data from req.body on POST requests
app.use(express.urlencoded({ extended: true }));

// establishing a session storage, the cookie just has a session id and the data is stored in mongodb
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGO_URI }),
        cookie: {
      httpOnly: true,
      // secure cookies only over https, so only turned on in production when deployed
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

// turning on passport and letting it use my session
app.use(passport.initialize());
app.use(passport.session());

// putting the signed in user on every ejs page so the navbar can use it
app.use((req, res, next) => {
  res.locals.current_user = req.user;
  next();
});

// public routes, anyone user can reach these
app.use("/auth", authLimiter, authRouter);
app.get("/login", (req, res) => {
  res.render("login");
});

// protected routes, requireLogin runs first and sends signed out people to /login
app.use("/stats", requireLogin, statsRouter);
app.use("/runs", requireLogin, runRouter);
app.use("/shoes", requireLogin, shoeRouter);
app.use("/routes", requireLogin, routeRouter);
app.use("/api", apiLimiter, requireLogin, apiRouter);
app.use("/", requireLogin, dashboardRouter);


// connecting postgres and mongodb before starting the server
postgreSQL
  .initialize()
  .then(async () => {
    console.log("postgres connected");
    await connectToMongo();
    app.listen(process.env.PORT || 4000, () => {
      console.log("server is running on port " + (process.env.PORT || 4000));
    });
  })
  .catch((error) => {
    console.log("database connection failed", error);
  });

