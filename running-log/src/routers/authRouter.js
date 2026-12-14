// bringing in express and passport 
const express = require('express');
const passport = require('passport');

// making router as a variable 
const router = express.Router(); 

// sends the user over to google to sign in
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

// google sends the user back here after they sign in
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/login" }),
  (req, res) => {
    res.redirect("/");
  }
);

// logging out, passport needs a callback for this
router.post("/logout", (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    res.redirect("/login");
  });
});

module.exports = router;