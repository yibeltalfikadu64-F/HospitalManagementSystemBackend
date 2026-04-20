const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(express.json());

// MongoDB Connection
let db;
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB Connected');
    db = mongoose.connection.db;
    console.log('📦 Database:', db.databaseName);
  })
  .catch(err => console.error('MongoDB Error:', err));

// ============ AUTH ROUTES ============

// LOGIN ROUTE
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    console.log('🔐 Login attempt:', email);
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      });
    }
    
    const usersCollection = db.collection('users');
    const user = await usersCollection.findOne({ email });
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }
    
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }
    
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      'my_secret_key',
      { expiresIn: '30d' }
    );
    
    const { password: _, ...userWithoutPassword } = user;
    
    console.log('✅ Login successful:', email, 'Role:', user.role);
    
    res.json({
      success: true,
      message: 'Login successful',
      data: { 
        user: userWithoutPassword, 
        token 
      }
    });
    
  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ADMIN REGISTRATION ROUTE
app.post('/api/auth/admin/register', async (req, res) => {
  try {
    const { name, email, password, phone, role } = req.body;
    
    console.log('📝 Admin registration attempt for:', email);
    
    // Get token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authorization token required' 
      });
    }
    
    const token = authHeader.split(' ')[1];
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired token' 
      });
    }
    
    // Check if requester is admin
    const usersCollection = db.collection('users');
    const adminUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }
    
    // Validate input
    if (!name || !email || !password || !role) {
      return res.status(400).json({ 
        success: false, 
        message: 'Name, email, password and role are required' 
      });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'Password must be at least 6 characters' 
      });
    }
    
    // Check if user already exists
    const existingUser = await usersCollection.findOne({ email });
    
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'User already exists with this email' 
      });
    }
    
    // Hash password and create user
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const newUser = {
      name,
      email,
      password: hashedPassword,
      phone: phone || '',
      role: role,
      isActive: true,
      createdBy: adminUser._id,
      createdAt: new Date()
    };
    
    const result = await usersCollection.insertOne(newUser);
    
    console.log(`✅ New ${role} created: ${email} by admin ${adminUser.email}`);
    
    res.status(201).json({
      success: true,
      message: `${role} registered successfully`,
      data: { 
        user: { ...newUser, _id: result.insertedId, password: undefined }
      }
    });
    
  } catch (error) {
    console.error('❌ Admin registration error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Registration failed' 
    });
  }
});

// GET all users (Protected - Admin only)
app.get('/api/users', async (req, res) => {
  try {
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authorization required' 
      });
    }
    
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired token' 
      });
    }
    
    // Check if user is admin
    const usersCollection = db.collection('users');
    const requestingUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }
    
    // Get all users (excluding passwords)
    const users = await usersCollection.find({}).toArray();
    const safeUsers = users.map(({ password, ...rest }) => rest);
    
    console.log(`📊 Users fetched: ${safeUsers.length} users`);
    
    res.json({ 
      success: true, 
      data: safeUsers,
      count: safeUsers.length
    });
    
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET user by role (Protected - Admin only)
app.get('/api/users/role/:role', async (req, res) => {
  try {
    const { role } = req.params;
    
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    
    // Check if user is admin
    const usersCollection = db.collection('users');
    const requestingUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    // Get users by role
    const users = await usersCollection.find({ role: role }).toArray();
    const safeUsers = users.map(({ password, ...rest }) => rest);
    
    res.json({ 
      success: true, 
      data: safeUsers,
      count: safeUsers.length
    });
    
  } catch (error) {
    console.error('Error fetching users by role:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET user statistics (Protected - Admin only)
app.get('/api/users/statistics', async (req, res) => {
  try {
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    
    // Check if user is admin
    const usersCollection = db.collection('users');
    const requestingUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    // Get statistics
    const totalUsers = await usersCollection.countDocuments();
    const doctors = await usersCollection.countDocuments({ role: 'doctor' });
    const patients = await usersCollection.countDocuments({ role: 'patient' });
    const nurses = await usersCollection.countDocuments({ role: 'nurse' });
    const hr = await usersCollection.countDocuments({ role: 'hr' });
    const reception = await usersCollection.countDocuments({ role: 'reception' });
    const admins = await usersCollection.countDocuments({ role: 'admin' });
    
    console.log('📊 Statistics calculated:', { totalUsers, doctors, patients, nurses, hr, reception, admins });
    
    res.json({ 
      success: true, 
      data: {
        totalUsers,
        doctors,
        patients,
        nurses,
        hr,
        reception,
        admins
      }
    });
    
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE user (Protected - Admin only)
app.delete('/api/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    
    // Check if user is admin
    const usersCollection = db.collection('users');
    const requestingUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    // Delete user
    const result = await usersCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    console.log(`🗑️ User deleted: ${id}`);
    
    res.json({ 
      success: true, 
      message: 'User deleted successfully'
    });
    
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE user (Protected - Admin only)
app.put('/api/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone, role, isActive } = req.body;
    
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, 'my_secret_key');
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    
    // Check if user is admin
    const usersCollection = db.collection('users');
    const requestingUser = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
    
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    // Update user
    const updateData = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (phone) updateData.phone = phone;
    if (role) updateData.role = role;
    if (typeof isActive === 'boolean') updateData.isActive = isActive;
    
    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    console.log(`✏️ User updated: ${id}`);
    
    res.json({ 
      success: true, 
      message: 'User updated successfully'
    });
    
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// CREATE DEMO USERS (Run once via API)
app.post('/api/auth/create-demo-users', async (req, res) => {
  try {
    const usersCollection = db.collection('users');
    
    const demoUsers = [
      { name: 'Admin User', email: 'admin@gmail.com', password: 'admin123', role: 'admin' },
      { name: 'Doctor Smith', email: 'doctor@gmail.com', password: 'doctor123', role: 'doctor' },
      { name: 'Nurse Johnson', email: 'nurse@gmail.com', password: 'nurse123', role: 'nurse' },
      { name: 'Patient John', email: 'patient@gmail.com', password: 'patient123', role: 'patient' },
      { name: 'HR Manager', email: 'hr@gmail.com', password: 'hr123', role: 'hr' },
      { name: 'Receptionist', email: 'reception@gmail.com', password: 'reception123', role: 'reception' }
    ];
    
    let created = 0;
    let existing = 0;
    
    for (const user of demoUsers) {
      const existingUser = await usersCollection.findOne({ email: user.email });
      
      if (!existingUser) {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        await usersCollection.insertOne({
          name: user.name,
          email: user.email,
          password: hashedPassword,
          phone: '',
          role: user.role,
          isActive: true,
          createdAt: new Date()
        });
        created++;
        console.log(`✅ Created ${user.role}: ${user.email}`);
      } else {
        existing++;
        console.log(`⚠️ Already exists: ${user.email}`);
      }
    }
    
    res.json({ 
      success: true, 
      message: `Created ${created} new users, ${existing} already existed`,
      data: { created, existing }
    });
    
  } catch (error) {
    console.error('Error creating demo users:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// TEST ROUTE
app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'API is working!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.url}` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ success: false, message: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`🏥 Hospital Management System API`);
  console.log(`========================================`);
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`📝 Test API: http://localhost:${PORT}/api/test`);
  console.log(`👥 Users API: http://localhost:${PORT}/api/users`);
  console.log(`📊 Stats API: http://localhost:${PORT}/api/users/statistics`);
  console.log(`========================================\n`);
});