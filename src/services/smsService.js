const twilio = require('twilio');
const { logInfo, logError } = require('../config/logger');

class SMSService {
  constructor() {
    this.client = null;
    this.isConfigured = false;
    this.initializeClient();
  }

  initializeClient() {
    try {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      
      if (accountSid && authToken && accountSid !== 'your_account_sid') {
        this.client = twilio(accountSid, authToken);
        this.isConfigured = true;
        logInfo('SMS service initialized successfully');
      } else {
        logInfo('SMS service not configured - running in mock mode');
      }
    } catch (error) {
      logError(`SMS service initialization failed: ${error.message}`);
      this.isConfigured = false;
    }
  }

  // Send SMS using Twilio
  async sendSMS(to, message) {
    try {
      if (!this.isConfigured) {
        // Mock mode for development
        logInfo(`[MOCK SMS] To: ${to}, Message: ${message}`);
        return { success: true, mock: true, message: 'SMS sent in mock mode' };
      }

      const result = await this.client.messages.create({
        body: message,
        to: to,
        from: process.env.TWILIO_PHONE_NUMBER
      });

      logInfo(`SMS sent to ${to}: ${result.sid}`);
      return { success: true, sid: result.sid };
    } catch (error) {
      logError(`SMS sending failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Send appointment confirmation SMS
  async sendAppointmentConfirmation(patient, appointment, doctor) {
    const message = `🏥 HMS Appointment Confirmation\n\nDear ${patient.name},\n\nYour appointment with Dr. ${doctor.name} on ${new Date(appointment.date).toLocaleDateString()} at ${appointment.time} has been confirmed.\n\nAppointment ID: ${appointment.appointmentId}\n\nPlease arrive 15 minutes early.\n\nThank you!`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send appointment reminder SMS
  async sendAppointmentReminder(patient, appointment, doctor) {
    const message = `🔔 HMS Appointment Reminder\n\nDear ${patient.name},\n\nReminder: You have an appointment with Dr. ${doctor.name} tomorrow at ${appointment.time}.\n\nPlease bring your medical records.\n\nCall us if you need to reschedule.`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send OTP for verification
  async sendOTP(phone, otp) {
    const message = `🏥 HMS Verification\n\nYour OTP is: ${otp}\n\nThis code will expire in 10 minutes.\n\nDo not share this code with anyone.`;
    
    return await this.sendSMS(phone, message);
  }

  // Send password reset SMS
  async sendPasswordResetOTP(phone, otp) {
    const message = `🔐 HMS Password Reset\n\nYour password reset OTP is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this, please ignore.`;
    
    return await this.sendSMS(phone, message);
  }

  // Send lab report ready SMS
  async sendLabReportReady(patient, reportName) {
    const message = `🔬 HMS Lab Report Ready\n\nDear ${patient.name},\n\nYour ${reportName} report is now available.\n\nPlease login to your account to view the results.\n\nThank you.`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send invoice reminder SMS
  async sendInvoiceReminder(patient, invoice) {
    const message = `💰 HMS Payment Reminder\n\nDear ${patient.name},\n\nInvoice #${invoice.invoiceNumber} for $${invoice.due.toFixed(2)} is due on ${new Date(invoice.dueDate).toLocaleDateString()}.\n\nPlease make payment to avoid late fees.\n\nThank you.`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send discharge notification SMS
  async sendDischargeNotification(patient) {
    const message = `🏥 HMS Discharge Notification\n\nDear ${patient.name},\n\nYou have been discharged from the hospital.\n\nPlease follow up with your doctor as scheduled.\n\nWishing you a speedy recovery!`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send emergency alert SMS
  async sendEmergencyAlert(emergencyContact, patientName, location) {
    const message = `🚨 HMS Emergency Alert\n\nPatient: ${patientName}\nLocation: ${location}\n\nPlease contact the hospital immediately.\n\nEmergency: ${process.env.HOSPITAL_EMERGENCY_NUMBER || '911'}`;
    
    return await this.sendSMS(emergencyContact, message);
  }

  // Send medication reminder SMS
  async sendMedicationReminder(patient, medication) {
    const message = `💊 HMS Medication Reminder\n\nDear ${patient.name},\n\nTime to take your medication: ${medication.name}\nDosage: ${medication.dosage}\n\nStay healthy!`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send appointment cancellation SMS
  async sendAppointmentCancellation(patient, appointment, doctor) {
    const message = `❌ HMS Appointment Cancellation\n\nDear ${patient.name},\n\nYour appointment with Dr. ${doctor.name} on ${new Date(appointment.date).toLocaleDateString()} at ${appointment.time} has been cancelled.\n\nPlease book a new appointment.\n\nSorry for the inconvenience.`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Send batch SMS (for multiple recipients)
  async sendBatchSMS(recipients, message) {
    const results = [];
    for (const recipient of recipients) {
      const result = await this.sendSMS(recipient.phone, message);
      results.push({ phone: recipient.phone, ...result });
      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return results;
  }

  // Send birthday wishes SMS
  async sendBirthdayWishes(patient) {
    const message = `🎂 HMS Birthday Wishes!\n\nDear ${patient.name},\n\nWishing you a very Happy Birthday from all of us at HMS!\n\nStay healthy and happy! 🎉`;
    
    return await this.sendSMS(patient.phone, message);
  }

  // Verify phone number format
  isValidPhoneNumber(phone) {
    const phoneRegex = /^\+?[\d\s-]{10,}$/;
    return phoneRegex.test(phone);
  }
}

module.exports = new SMSService();