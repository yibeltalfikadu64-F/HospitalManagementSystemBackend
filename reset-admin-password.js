const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function resetAdminPassword() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB\n');
    
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    
    // Find admin user
    const admin = await usersCollection.findOne({ email: 'admin@gmail.com' });
    
    if (!admin) {
      console.log('❌ Admin user not found!');
      return;
    }
    
    console.log('📋 Admin user found:');
    console.log(`   Email: ${admin.email}`);
    console.log(`   Role: ${admin.role}`);
    console.log(`   Current password hash: ${admin.password.substring(0, 30)}...\n`);
    
    // Hash new password
    const newPassword = 'admin123';
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password
    await usersCollection.updateOne(
      { email: 'admin@gmail.com' },
      { $set: { password: hashedPassword } }
    );
    
    console.log('✅ Admin password has been reset!');
    console.log(`   Email: admin@gmail.com`);
    console.log(`   Password: ${newPassword}`);
    
    // Verify the new password works
    const isValid = await bcrypt.compare(newPassword, hashedPassword);
    console.log(`\n🔐 Password verification: ${isValid ? '✅ Valid' : '❌ Invalid'}`);
    
    await mongoose.disconnect();
    console.log('\n✅ Done!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

resetAdminPassword();