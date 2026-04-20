const mongoose = require('mongoose');

const nurseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  nurseId: {
    type: String,
    unique: true,
    required: true
  },
  designation: {
    type: String,
    required: true
  },
  department: {
    type: String,
    required: true
  },
  shift: {
    type: String,
    enum: ['Morning', 'Evening', 'Night', 'Rotating'],
    required: true
  },
  specialization: String,
  qualifications: [{
    degree: String,
    institution: String,
    year: Number
  }],
  experience: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['on-duty', 'off-duty', 'on-break', 'on-leave'],
    default: 'off-duty'
  },
  assignedWards: [String],
  assignedPatients: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient'
  }],
  certifications: [String],
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String
  }
}, {
  timestamps: true
});

// Generate unique nurse ID before saving
nurseSchema.pre('save', async function(next) {
  if (!this.nurseId) {
    const count = await mongoose.model('Nurse').countDocuments();
    this.nurseId = `N${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Nurse', nurseSchema);