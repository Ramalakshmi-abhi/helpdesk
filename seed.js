require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Ticket = require('./models/Ticket');

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Clear existing data (optional, but good for a fresh start)
        await User.deleteMany({});
        await Ticket.deleteMany({});
        console.log('Cleared existing data');

        const salt = await bcrypt.genSalt(10);
        // The default password in old SQL was Admin@1234
        const defaultPassword = await bcrypt.hash('Admin@1234', salt);

        const users = await User.insertMany([
            { name: 'Super Admin', email: 'admin@helpdesk.com', password: defaultPassword, role: 'admin', department: 'Management' },
            { name: 'John Agent', email: 'agent@helpdesk.com', password: defaultPassword, role: 'agent', department: 'Support' },
            { name: 'Jane Agent', email: 'jane@helpdesk.com', password: defaultPassword, role: 'agent', department: 'Technical' },
            { name: 'Alice Customer', email: 'customer@helpdesk.com', password: defaultPassword, role: 'customer' }
        ]);

        console.log(`Seeded ${users.length} users successfully!`);

        mongoose.connection.close();
    } catch (err) {
        console.error('Seeding error:', err);
        process.exit(1);
    }
}

seed();
