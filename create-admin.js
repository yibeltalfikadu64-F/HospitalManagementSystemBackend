const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');
    
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    
    // Check if admin exists
    const existingAdmin = await usersCollection.findOne({ email: 'admin@gmail.com' });
    
    if (existingAdmin) {
      console.log('⚠️ Admin already exists');
      console.log('Admin email: admin@gmail.com');
      console.log('Admin password: admin123');
    } else {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await usersCollection.insertOne({
        name: 'System Admin',
        email: 'admin@gmail.com',
        password: hashedPassword,
        phone: '',
        role: 'admin',
        isActive: true,
        createdAt: new Date()
      });
      console.log('✅ Admin user created successfully!');
      console.log('📋 Admin Credentials:');
      console.log('   Email: admin@gmail.com');
      console.log('   Password: admin123');
    }
    
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

createAdmin();