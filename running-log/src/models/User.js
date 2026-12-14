// database model to handle users in mongoose 
const mongoose = require('mongoose');

// creating a user the first time someone signs in with google 
const userSchema = new mongoose.Schema({
    googleId: { type: String, required: true, unique: true },
  displayName: String,
  email: String,
  avatar: String,
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('User', userSchema);