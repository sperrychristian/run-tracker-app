// google authentication based on docs

// have to require passport and googlestrategy to login
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;

// pulling in my mongo user model for auth
const User = require("./models/User");

// passport instructions to log users in with google
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.BASE_URL + "/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      // finds the user by google id, or makes one if they don't exist yet
      const signed_in_user = await User.findOneAndUpdate(
        { googleId: profile.id },
        { displayName: profile.displayName, email: profile.emails[0].value },
        { upsert: true, returnDocument: "after" },
      );

      // done hands the user back to passport, null means no error
      done(null, signed_in_user);
    },
  ),
);

// sending the mongo id into the session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// on every request passport turns the id back into the full user
passport.deserializeUser(async (id, done) => {
  const foundUser = await User.findById(id);
  done(null, foundUser);
});

module.exports = passport;
