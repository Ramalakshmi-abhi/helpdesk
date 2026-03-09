const mongoose = require('mongoose');
const uri = "mongodb+srv://ramalakshmirjpm_db_user:d53olugnKLESJcdk@cluster0.f3wglzc.mongodb.net/zendesk";

console.log('Testing connection to:', uri.substring(0, 30) + '...');
mongoose.connect(uri)
    .then(() => {
        console.log('SUCCESS: Connected to MongoDB Atlas');
        process.exit(0);
    })
    .catch(err => {
        console.error('FAILURE: Connection error', err);
        process.exit(1);
    });

setTimeout(() => {
    console.error('FAILURE: Connection timed out after 10s');
    process.exit(1);
}, 10000);
