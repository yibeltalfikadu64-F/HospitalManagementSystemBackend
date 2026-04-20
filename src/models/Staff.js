const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  employeeId: {
    type: String,
    unique: true,
    required: true
  },
  position: {
    type: String,
    required: true
  },
  department: {
    type: String,
    required: true
  },
  joinDate: {
    type: Date,
    required: true
  },
  salary: {
    type: Number,
    required: true
  },
  bankAccount: {
    accountNumber: String,
    bankName: String,
    ifscCode: String
  },
  performance: {
    type: String,
    enum: ['Excellent', 'Good', 'Satisfactory', 'Needs Improvement', 'Poor'],
    default: 'Satisfactory'
  },
  attendance: [{
    date: Date,
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'half-day']
    },
    checkIn: Date,
    checkOut: Date
  }],
  leaves: [{
    type: {
      type: String,
      enum: ['annual', 'sick', 'casual', 'emergency']
    },
    startDate: Date,
    endDate: Date,
    reason: String,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  documents: [{
    name: String,
    url: String,
    uploadedAt: Date
  }]
}, {
  timestamps: true
});

// Generate unique employee ID before saving
staffSchema.pre('save', async function(next) {
  if (!this.employeeId) {
    const count = await mongoose.model('Staff').countDocuments();
    this.employeeId = `EMP${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Staff', staffSchema);