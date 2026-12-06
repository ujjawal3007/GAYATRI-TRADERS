const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const User = require('./model/user.model');

dotenv.config();

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const adminEmail = 'ujjawalsingh@gmail.com'; // <-- Apna email (small letters me)
    const adminPassword = 'MyPassword123';       // <-- Apna password (kam se kam 8 characters)

    await User.deleteOne({ email: adminEmail.toLowerCase() });

    // authcontroller.js ki tarah bcrypt se hash karna
    const hashedPassword = await bcrypt.hash(adminPassword, 12);

    await User.create({
      name: 'Gayatri Admin',
      email: 'ujjawalsinghrajput2105@gmail.com'.toLowerCase(),
      password: 'ujjawal001',
      role: 'admin',
      verified: true,
      authProvider: 'password'
    });

    console.log('✅ ADMIN CREATED! Email:', adminEmail.toLowerCase(), '| Password:', adminPassword);
    process.exit();
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

createAdmin();
