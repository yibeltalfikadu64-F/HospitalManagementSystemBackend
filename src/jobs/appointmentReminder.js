const cron = require('node-cron');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');
const { logInfo, logError, logWarn } = require('../config/logger');
const moment = require('moment');

class AppointmentReminderJob {
  constructor() {
    this.isRunning = false;
    this.reminderTimes = [24, 2]; // Hours before appointment: 24 hours and 2 hours
    this.batchSize = 100; // Process in batches of 100
  }

  // Initialize and start the cron job
  start() {
    // Run every 30 minutes
    cron.schedule('*/30 * * * *', async () => {
      await this.processReminders();
    });
    
    logInfo('Appointment reminder job scheduled to run every 30 minutes');
    
    // Also run once on startup to catch any missed reminders
    setTimeout(() => {
      this.processReminders();
    }, 60000); // Wait 1 minute after startup
  }

  // Main method to process reminders
  async processReminders() {
    if (this.isRunning) {
      logWarn('Appointment reminder job already running, skipping this cycle');
      return;
    }
    
    this.isRunning = true;
    const startTime = Date.now();
    
    try {
      logInfo('Starting appointment reminder job');
      
      for (const hoursBefore of this.reminderTimes) {
        await this.sendRemindersForTimeframe(hoursBefore);
      }
      
      const duration = Date.now() - startTime;
      logInfo(`Appointment reminder job completed in ${duration}ms`);
    } catch (error) {
      logError(`Appointment reminder job failed: ${error.message}`, { stack: error.stack });
    } finally {
      this.isRunning = false;
    }
  }

  // Send reminders for appointments happening in X hours
  async sendRemindersForTimeframe(hoursBefore) {
    try {
      const targetTime = moment().add(hoursBefore, 'hours');
      const startWindow = targetTime.clone().subtract(30, 'minutes');
      const endWindow = targetTime.clone().add(30, 'minutes');
      
      // Find appointments that haven't had reminders sent for this timeframe
      const query = {
        date: {
          $gte: startWindow.toDate(),
          $lte: endWindow.toDate()
        },
        status: { $in: ['scheduled', 'confirmed'] },
        reminderSent: { $ne: true }
      };
      
      // Add reminder tracking field if not exists
      const appointments = await Appointment.find(query)
        .populate('patient')
        .populate('doctor');
      
      if (appointments.length === 0) {
        logInfo(`No appointments found for ${hoursBefore} hour reminder`);
        return;
      }
      
      logInfo(`Found ${appointments.length} appointments for ${hoursBefore} hour reminder`);
      
      // Process appointments in batches
      for (let i = 0; i < appointments.length; i += this.batchSize) {
        const batch = appointments.slice(i, i + this.batchSize);
        await this.processBatch(batch, hoursBefore);
        
        // Add delay between batches to avoid rate limiting
        if (i + this.batchSize < appointments.length) {
          await this.sleep(1000);
        }
      }
      
    } catch (error) {
      logError(`Error sending reminders for ${hoursBefore} hours: ${error.message}`);
    }
  }

  // Process a batch of appointments
  async processBatch(appointments, hoursBefore) {
    const results = {
      success: 0,
      failed: 0,
      skipped: 0
    };
    
    for (const appointment of appointments) {
      try {
        const success = await this.sendReminder(appointment, hoursBefore);
        
        if (success) {
          results.success++;
          // Mark reminder as sent
          appointment.reminderSent = true;
          await appointment.save();
        } else {
          results.failed++;
        }
      } catch (error) {
        logError(`Failed to send reminder for appointment ${appointment._id}: ${error.message}`);
        results.failed++;
      }
    }
    
    logInfo(`Batch processed - Success: ${results.success}, Failed: ${results.failed}`);
    return results;
  }

  // Send reminder for a single appointment
  async sendReminder(appointment, hoursBefore) {
    try {
      const patient = appointment.patient;
      const doctor = appointment.doctor;
      
      if (!patient || !doctor) {
        logWarn(`Missing patient or doctor for appointment ${appointment._id}`);
        return false;
      }
      
      if (!patient.email && !patient.phone) {
        logWarn(`No contact method for patient ${patient._id}`);
        return false;
      }
      
      const reminderType = hoursBefore === 24 ? 'day_before' : 'two_hours_before';
      const appointmentDate = moment(appointment.date).format('MMMM Do, YYYY');
      const appointmentTime = appointment.time;
      
      // Send email reminder
      if (patient.email) {
        const emailSent = await this.sendEmailReminder(patient, doctor, appointment, reminderType, appointmentDate, appointmentTime);
        if (!emailSent) {
          logError(`Failed to send email reminder for appointment ${appointment._id}`);
        }
      }
      
      // Send SMS reminder
      if (patient.phone) {
        const smsSent = await this.sendSMSReminder(patient, doctor, appointment, reminderType, appointmentDate, appointmentTime);
        if (!smsSent) {
          logError(`Failed to send SMS reminder for appointment ${appointment._id}`);
        }
      }
      
      return true;
    } catch (error) {
      logError(`Error sending reminder: ${error.message}`);
      return false;
    }
  }

  // Send email reminder
  async sendEmailReminder(patient, doctor, appointment, reminderType, date, time) {
    try {
      let subject = '';
      let html = '';
      
      if (reminderType === 'day_before') {
        subject = 'Appointment Reminder - Tomorrow';
        html = this.getDayBeforeEmailTemplate(patient, doctor, appointment, date, time);
      } else {
        subject = 'Appointment Reminder - In 2 Hours';
        html = this.getTwoHoursEmailTemplate(patient, doctor, appointment, date, time);
      }
      
      const result = await emailService.sendEmail(patient.email, subject, html);
      return result.success;
    } catch (error) {
      logError(`Email sending failed: ${error.message}`);
      return false;
    }
  }

  // Send SMS reminder
  async sendSMSReminder(patient, doctor, appointment, reminderType, date, time) {
    try {
      let message = '';
      
      if (reminderType === 'day_before') {
        message = `🏥 HMS Appointment Reminder\n\nDear ${patient.name},\n\nYou have an appointment with Dr. ${doctor.name} tomorrow at ${time}.\n\nDate: ${date}\nLocation: ${doctor.officeLocation?.building || 'Main Hospital'}, Room ${doctor.officeLocation?.room || 'Please check at reception'}\n\nPlease bring your medical records.\n\nCall us if you need to reschedule.`;
      } else {
        message = `🔔 HMS Urgent Reminder\n\nDear ${patient.name},\n\nYour appointment with Dr. ${doctor.name} is in 2 hours at ${time}.\n\nPlease arrive on time.\n\nThank you.`;
      }
      
      const result = await smsService.sendSMS(patient.phone, message);
      return result.success;
    } catch (error) {
      logError(`SMS sending failed: ${error.message}`);
      return false;
    }
  }

  // Email template for day before reminder
  getDayBeforeEmailTemplate(patient, doctor, appointment, date, time) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .button { display: inline-block; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .important { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
          .contact { margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Appointment Reminder</h1>
            <p>Your healthcare, our priority</p>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>This is a friendly reminder about your upcoming appointment <strong>tomorrow</strong>.</p>
            
            <div class="details">
              <div class="detail-row">
                <strong>📅 Date:</strong>
                <span>${date}</span>
              </div>
              <div class="detail-row">
                <strong>⏰ Time:</strong>
                <span>${time}</span>
              </div>
              <div class="detail-row">
                <strong>👨‍⚕️ Doctor:</strong>
                <span>Dr. ${doctor.name}</span>
              </div>
              <div class="detail-row">
                <strong>🏥 Department:</strong>
                <span>${doctor.department}</span>
              </div>
              <div class="detail-row">
                <strong>📍 Location:</strong>
                <span>${doctor.officeLocation?.building || 'Main Hospital'}, ${doctor.officeLocation?.room ? `Room ${doctor.officeLocation.room}` : 'Please check at reception'}</span>
              </div>
              <div class="detail-row">
                <strong>🆔 Appointment ID:</strong>
                <span>${appointment.appointmentId}</span>
              </div>
            </div>
            
            <div class="important">
              <strong>📋 Please remember to bring:</strong>
              <ul>
                <li>Previous medical records (if any)</li>
                <li>Insurance card</li>
                <li>List of current medications</li>
                <li>Valid ID proof</li>
              </ul>
            </div>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL}/appointments/${appointment._id}" class="button">View Appointment Details</a>
            </div>
            
            <div class="contact">
              <p><strong>Need to reschedule?</strong><br>
              Please contact us at least 2 hours before your appointment time.<br>
              Call: ${process.env.HOSPITAL_PHONE || '+1 (555) 123-4567'} | Email: ${process.env.HOSPITAL_EMAIL || 'appointments@hospital.com'}</p>
            </div>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Email template for 2 hours before reminder
  getTwoHoursEmailTemplate(patient, doctor, appointment, date, time) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #ed8936 0%, #dd6b20 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .urgent { background: #fed7d7; border-left: 4px solid #f56565; padding: 15px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⏰ Urgent Reminder</h1>
            <p>Your appointment is in 2 hours</p>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>This is an urgent reminder that your appointment is in <strong>2 hours</strong>.</p>
            
            <div class="details">
              <div class="detail-row">
                <strong>Time:</strong>
                <span>${time}</span>
              </div>
              <div class="detail-row">
                <strong>Doctor:</strong>
                <span>Dr. ${doctor.name}</span>
              </div>
              <div class="detail-row">
                <strong>Location:</strong>
                <span>${doctor.officeLocation?.building || 'Main Hospital'}</span>
              </div>
            </div>
            
            <div class="urgent">
              <strong>⚠️ Please arrive 15 minutes early for check-in.</strong>
              <p>If you're running late, please call us immediately.</p>
            </div>
            
            <p>We look forward to seeing you soon!</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Send reminder to specific patient for specific appointment (manual trigger)
  async sendManualReminder(appointmentId, hoursBefore = 24) {
    try {
      const appointment = await Appointment.findById(appointmentId)
        .populate('patient')
        .populate('doctor');
      
      if (!appointment) {
        throw new Error('Appointment not found');
      }
      
      const success = await this.sendReminder(appointment, hoursBefore);
      
      if (success) {
        logInfo(`Manual reminder sent for appointment ${appointmentId}`);
        return { success: true, message: 'Reminder sent successfully' };
      } else {
        return { success: false, message: 'Failed to send reminder' };
      }
    } catch (error) {
      logError(`Manual reminder failed: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  // Get reminder statistics
  async getReminderStats() {
    try {
      const today = moment().startOf('day');
      const tomorrow = moment().endOf('day');
      
      const upcomingAppointments = await Appointment.countDocuments({
        date: { $gte: today.toDate(), $lte: tomorrow.toDate() },
        status: { $in: ['scheduled', 'confirmed'] }
      });
      
      const remindersSent = await Appointment.countDocuments({
        date: { $gte: today.toDate(), $lte: tomorrow.toDate() },
        reminderSent: true
      });
      
      return {
        upcomingAppointments,
        remindersSent,
        pendingReminders: upcomingAppointments - remindersSent,
        lastRun: this.lastRun || null
      };
    } catch (error) {
      logError(`Failed to get reminder stats: ${error.message}`);
      return null;
    }
  }

  // Utility method to sleep
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Create and export singleton instance
const appointmentReminderJob = new AppointmentReminderJob();

// Start the job automatically
appointmentReminderJob.start();

module.exports = appointmentReminderJob;