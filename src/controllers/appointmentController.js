const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { logAudit } = require('../config/logger');

// @desc    Get all appointments
// @route   GET /api/appointments
// @access  Private
exports.getAppointments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { status, doctorId, patientId, startDate, endDate } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (doctorId) query.doctor = doctorId;
    if (patientId) query.patient = patientId;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const appointments = await Appointment.find(query)
      .populate('patient', 'name patientId')
      .populate('doctor', 'name specialization')
      .skip(skip)
      .limit(limit)
      .sort('date time');

    const total = await Appointment.countDocuments(query);

    res.json({
      success: true,
      data: {
        appointments,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get appointment by ID
// @route   GET /api/appointments/:id
// @access  Private
exports.getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'name patientId phone email')
      .populate('doctor', 'name specialization consultationFee');

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      data: { appointment }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create appointment
// @route   POST /api/appointments
// @access  Private
exports.createAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.create(req.body);

    logAudit('APPOINTMENT_CREATE', req.user.id, { appointmentId: appointment._id });

    res.status(201).json({
      success: true,
      data: { appointment },
      message: 'Appointment booked successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update appointment
// @route   PUT /api/appointments/:id
// @access  Private
exports.updateAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    logAudit('APPOINTMENT_UPDATE', req.user.id, { appointmentId: appointment._id });

    res.json({
      success: true,
      data: { appointment },
      message: 'Appointment updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete appointment
// @route   DELETE /api/appointments/:id
// @access  Private
exports.deleteAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    logAudit('APPOINTMENT_DELETE', req.user.id, { appointmentId: appointment._id });

    res.json({
      success: true,
      message: 'Appointment deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Reschedule appointment
// @route   POST /api/appointments/:id/reschedule
// @access  Private
exports.rescheduleAppointment = async (req, res) => {
  try {
    const { newDate, newTime, reason } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    appointment.rescheduleHistory.push({
      oldDate: appointment.date,
      oldTime: appointment.time,
      newDate: new Date(newDate),
      newTime,
      reason,
      rescheduledBy: req.user.id
    });

    appointment.date = new Date(newDate);
    appointment.time = newTime;
    appointment.status = 'scheduled';
    await appointment.save();

    logAudit('APPOINTMENT_RESCHEDULE', req.user.id, { appointmentId: appointment._id });

    res.json({
      success: true,
      data: { appointment },
      message: 'Appointment rescheduled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Cancel appointment
// @route   POST /api/appointments/:id/cancel
// @access  Private
exports.cancelAppointment = async (req, res) => {
  try {
    const { reason } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    appointment.status = 'cancelled';
    appointment.cancelledReason = reason;
    await appointment.save();

    logAudit('APPOINTMENT_CANCEL', req.user.id, { appointmentId: appointment._id, reason });

    res.json({
      success: true,
      message: 'Appointment cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get doctor appointments
// @route   GET /api/appointments/doctor/:doctorId
// @access  Private
exports.getDoctorAppointments = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date, status } = req.query;
    
    let query = { doctor: doctorId };
    if (date) query.date = { $gte: new Date(date), $lt: new Date(new Date(date).setDate(new Date(date).getDate() + 1)) };
    if (status) query.status = status;

    const appointments = await Appointment.find(query)
      .populate('patient', 'name patientId')
      .sort('time');

    res.json({
      success: true,
      data: { appointments }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get patient appointments
// @route   GET /api/appointments/patient/:patientId
// @access  Private
exports.getPatientAppointments = async (req, res) => {
  try {
    const { patientId } = req.params;
    
    const appointments = await Appointment.find({ patient: patientId })
      .populate('doctor', 'name specialization')
      .sort('-date');

    res.json({
      success: true,
      data: { appointments }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get available slots
// @route   GET /api/appointments/available-slots
// @access  Public
exports.getAvailableSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    const dayOfWeek = new Date(date).getDay();
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const daySchedule = doctor.availability[days[dayOfWeek]];
    
    if (!daySchedule || !daySchedule.isAvailable) {
      return res.json({
        success: true,
        data: { slots: [] }
      });
    }

    const slots = [];
    let currentTime = new Date(`${date} ${daySchedule.start}`);
    const endTime = new Date(`${date} ${daySchedule.end}`);
    
    while (currentTime < endTime) {
      const timeStr = currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      
      const existingAppointment = await Appointment.findOne({
        doctor: doctorId,
        date: { $gte: new Date(date), $lt: new Date(new Date(date).setDate(new Date(date).getDate() + 1)) },
        time: timeStr
      });
      
      if (!existingAppointment) {
        slots.push(timeStr);
      }
      
      currentTime.setMinutes(currentTime.getMinutes() + 30);
    }

    res.json({
      success: true,
      data: { slots }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get appointment statistics
// @route   GET /api/appointments/statistics
// @access  Private/Admin
exports.getAppointmentStatistics = async (req, res) => {
  try {
    const total = await Appointment.countDocuments();
    const scheduled = await Appointment.countDocuments({ status: 'scheduled' });
    const completed = await Appointment.countDocuments({ status: 'completed' });
    const cancelled = await Appointment.countDocuments({ status: 'cancelled' });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayAppointments = await Appointment.countDocuments({
      date: { $gte: today, $lt: new Date(today.setDate(today.getDate() + 1)) }
    });

    res.json({
      success: true,
      data: {
        total,
        scheduled,
        completed,
        cancelled,
        todayAppointments
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get calendar view
// @route   GET /api/appointments/calendar
// @access  Private
exports.getCalendarView = async (req, res) => {
  try {
    const { month, year } = req.query;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    
    const appointments = await Appointment.find({
      date: { $gte: startDate, $lte: endDate }
    }).populate('patient', 'name')
      .populate('doctor', 'name');

    // Group appointments by date
    const calendarData = {};
    appointments.forEach(apt => {
      const dateStr = apt.date.toISOString().split('T')[0];
      if (!calendarData[dateStr]) calendarData[dateStr] = [];
      calendarData[dateStr].push(apt);
    });

    res.json({
      success: true,
      data: { calendar: calendarData }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};