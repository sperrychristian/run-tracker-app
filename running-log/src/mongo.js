// pulling in mongodb to my project 
const mongoose = require('mongoose');

async function connectToMongo() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('successfully connected to mongo db');
}

module.exports = connectToMongo; 