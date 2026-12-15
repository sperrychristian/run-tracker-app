Final project requirements

1. A NoSQL database. I used MongoDB similiar to what we did in class through the Mongoose library. src/mongo.js connects to it and src/models/User.js is the Mongoose model for my users (googleId, displayName, email, avatar). A user document is created the first time someone signs in with Google. The sessions are also stored in MongoDB.

2. Sessions and cookies. I use express-session in src/app.js with connect-mongo as the store, so session data lives in MongoDB and the browser only holds a cookie with the session id (connect.sid). I had to set trust proxy because Render sits in front of my app.

3. Third party authentication. I used Google sign in with passport and passport-google-oauth20. The strategy is in src/auth.js and the routes (/auth/google, /auth/google/callback, and /auth/logout) are in src/routers/authRouter.js. There is no local username and password login anywhere. When Google sends someone back, I find or create their user in MongoDB with findOneAndUpdate and Passport saves the user id in the session. (had to go back to the passport docs, lecture, and look in other resources big time for this)

4. At least one route that requires sign in. src/middleware/requireLogin.js checks req.isAuthenticated() and sends signed out people to /login. In app.js it protects /runs, /shoes, /routes, /stats, /api, and the dashboard at /. The only way to use any features of this bad boy is to actually sign in through google. 

5. An api router. src/routers/apiRouter.js holds the api routes and is mounted at /api in app.js.

6. An api controller. src/controllers/apiController.js has the api functions (getRuns, getRunStats, createRun, updateRun, deleteRun). They return JSON and status codes instead of rendering pages.

7. A GET request. GET /api/runs returns my runs. GET /api/runs/stats returns totals (run count, total miles, longest run, average pace) and can be filtered with shoeId, from, and to in the query string. The /stats page calls these with fetch every time a filter changes for immediate response to new data on the page.

8. A POST request. POST /api/runs creates a run (createRun). The "Quick log a run" form on the stats page sends it with fetch and the totals update without reloading the page.

9. A PUT request. PUT /api/runs/:id updates a run (updateRun). The Edit button in the recent runs table loads a run into the form, and the form sends the PUT when I save.

10. A DELETE request. DELETE /api/runs/:id deletes a run (deleteRun). The Delete button in the recent runs table sends it after a confirm popup.

11. Hosted, including every data source. The app runs on Render exactly how we did it in class. The MongoDB data lives on MongoDB Atlas, and the Postgres data is on the class database server from the midterm. The secrets (database logins, Google client id and secret, session secret) are set as environment variables in Render and are not in the repo. The Google client has the Render callback url added as an authorized redirect. 

12. A library that was not taught in class. I used express-rate-limit in app.js. The api is limited to 300 requests per 15 minutes per visitor and the /auth routes are limited to 30. I added it because the api is open for the world to use now, and it keeps one user from abbusing the app. It returns a JSON error so the api keeps answering in JSON.

14. Architectural decision on the last line. It is the very last line of this file.

More notes on the final project
- Pages vs api. The pages (/runs, /shoes, /routes) use POST for creating, editing, and deleting because HTML forms can only send GET and POST. The api uses real PUT and DELETE because it is called with fetch, which can send any method.
- Each user only sees their own data. The run, shoe, and route rows in Postgres have a userId column, and every controller filters with userId: req.user.id (including the api). Edit and delete also check the id, so someone can't change another user's run by guessing its url. Tags are shared on purpose, so they don't have a userId.
- Seeding. scripts/importGarmin.js now attaches my old runs to my Google user and adds new ones from my Garmin export. scripts/restampUser.js moves rows from one user id to another (I needed it after my MongoDB user id changed).
- Midterm architectural decisions I made prior: I defined my models with TypeORM's EntitySchema, and I load each page's relations in its own controller query (for example relations: { runs: true } for the shoes page), because this keeps the entity files as plain descriptions of the tables, keeps the logic in the controllers, and means each page only fetches the data it actually displays.
Architectural decision

I kept my users and sessions in MongoDB but left all of my running data in Postgres. I connect the two by saving the Mongo user id as a plain userId column on the run, shoe, and route rows (every controller filters on it), because the two databases cannot join each other and this lets the relational tables and the TypeORM code from the midterm stay almost unchanged while still making each user's data private. 