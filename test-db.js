const mongoose = require('mongoose');
require('dotenv').config();

const testConnection = async () => {
  try {
    console.log('🔄 Connecting to MongoDB...');
    console.log(`📡 Connection string: ${process.env.MONGO_URI.replace(/admin1234/, '****')}`);
    
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected successfully!');
    
    const db = mongoose.connection.db;
    console.log(`📊 Database name: ${db.databaseName}`);
    
    // List all collections
    const collections = await db.listCollections().toArray();
    console.log(`📚 Collections found: ${collections.length}`);
    collections.forEach(col => console.log(`   - ${col.name}`));
    
    await mongoose.disconnect();
    console.log('✅ Disconnected');
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
  }
};

testConnection();