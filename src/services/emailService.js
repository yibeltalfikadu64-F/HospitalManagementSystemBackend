const nodemailer = require('nodemailer');
const { logInfo, logError } = require('../config/logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.initializeTransporter();
  }

  initializeTransporter() {
    try {
      // Create transporter with SMTP configuration
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: process.env.EMAIL_SECURE === 'true',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASSWORD
        },
        tls: {
          rejectUnauthorized: false
        }
      });

      logInfo('Email service initialized successfully');
    } catch (error) {
      logError(`Email service initialization failed: ${error.message}`);
    }
  }

  // Send email with HTML template
  async sendEmail(to, subject, html, text = null) {
    try {
      const mailOptions = {
        from: `"Hospital Management System" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
        to,
        subject,
        html,
        text: text || this.stripHtml(html)
      };

      const info = await this.transporter.sendMail(mailOptions);
      logInfo(`Email sent to ${to}: ${subject} - Message ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      logError(`Email sending failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Send welcome email to new user
  async sendWelcomeEmail(user) {
    const subject = 'Welcome to Hospital Management System';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to HMS</h1>
          </div>
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Thank you for registering with our Hospital Management System. We're excited to have you on board!</p>
            <p>Your account has been created with the following details:</p>
            <ul>
              <li><strong>Email:</strong> ${user.email}</li>
              <li><strong>Role:</strong> ${user.role}</li>
            </ul>
            <p>You can now login to access your dashboard and manage your healthcare needs.</p>
            <a href="${process.env.FRONTEND_URL}/login" class="button">Login to Your Account</a>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  // Send password reset email
  async sendPasswordResetEmail(user, resetToken) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    const subject = 'Password Reset Request';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 10px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset Request</h1>
          </div>
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>We received a request to reset your password. Click the button below to create a new password:</p>
            <a href="${resetUrl}" class="button">Reset Password</a>
            <div class="warning">
              <p><strong>Note:</strong> This link will expire in 1 hour. If you didn't request this, please ignore this email.</p>
            </div>
            <p>If the button doesn't work, copy and paste this link into your browser:</p>
            <p><small>${resetUrl}</small></p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  // Send appointment confirmation email
  async sendAppointmentConfirmation(appointment, patient, doctor) {
    const subject = 'Appointment Confirmation';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .button { display: inline-block; padding: 10px 20px; background: #48bb78; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Appointment Confirmed</h1>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>Your appointment has been successfully scheduled. Please find the details below:</p>
            
            <div class="details">
              <div class="detail-row">
                <strong>Doctor:</strong> <span>${doctor.name}</span>
              </div>
              <div class="detail-row">
                <strong>Specialization:</strong> <span>${doctor.specialization}</span>
              </div>
              <div class="detail-row">
                <strong>Date:</strong> <span>${new Date(appointment.date).toLocaleDateString()}</span>
              </div>
              <div class="detail-row">
                <strong>Time:</strong> <span>${appointment.time}</span>
              </div>
              <div class="detail-row">
                <strong>Type:</strong> <span>${appointment.type}</span>
              </div>
              <div class="detail-row">
                <strong>Appointment ID:</strong> <span>${appointment.appointmentId}</span>
              </div>
            </div>
            
            <p>Please arrive 15 minutes before your scheduled time.</p>
            <a href="${process.env.FRONTEND_URL}/appointments" class="button">View My Appointments</a>
            
            <p><small>Need to reschedule? Please contact us at least 24 hours in advance.</small></p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patient.email, subject, html);
  }

  // Send appointment reminder email
  async sendAppointmentReminder(appointment, patient, doctor) {
    const subject = 'Appointment Reminder';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #ed8936 0%, #dd6b20 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Appointment Reminder</h1>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>This is a reminder for your upcoming appointment:</p>
            
            <div class="details">
              <div class="detail-row">
                <strong>Doctor:</strong> <span>${doctor.name}</span>
              </div>
              <div class="detail-row">
                <strong>Date:</strong> <span>${new Date(appointment.date).toLocaleDateString()}</span>
              </div>
              <div class="detail-row">
                <strong>Time:</strong> <span>${appointment.time}</span>
              </div>
            </div>
            
            <p>Please bring your previous medical records and insurance card.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patient.email, subject, html);
  }

  // Send invoice email
  async sendInvoiceEmail(invoice, patient) {
    const subject = `Invoice #${invoice.invoiceNumber}`;
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .invoice-details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; }
          .total { font-size: 18px; font-weight: bold; color: #667eea; margin-top: 20px; }
          .button { display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Invoice Generated</h1>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>Please find your invoice details below:</p>
            
            <div class="invoice-details">
              <div class="detail-row">
                <strong>Invoice Number:</strong> <span>${invoice.invoiceNumber}</span>
              </div>
              <div class="detail-row">
                <strong>Issue Date:</strong> <span>${new Date(invoice.issueDate).toLocaleDateString()}</span>
              </div>
              <div class="detail-row">
                <strong>Due Date:</strong> <span>${new Date(invoice.dueDate).toLocaleDateString()}</span>
              </div>
              <div class="detail-row">
                <strong>Total Amount:</strong> <span>$${invoice.total.toFixed(2)}</span>
              </div>
              <div class="detail-row">
                <strong>Status:</strong> <span>${invoice.status}</span>
              </div>
              <div class="total">
                Amount Due: $${invoice.due.toFixed(2)}
              </div>
            </div>
            
            <a href="${process.env.FRONTEND_URL}/billing/invoices/${invoice._id}" class="button">View Invoice</a>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patient.email, subject, html);
  }

  // Send lab report email
  async sendLabReportEmail(report, patient, doctor) {
    const subject = `Lab Report Available - ${report.testName}`;
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 10px 20px; background: #48bb78; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Lab Report Ready</h1>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>Your lab report for <strong>${report.testName}</strong> is now available.</p>
            <p>Ordered by: Dr. ${doctor.name}</p>
            <a href="${process.env.FRONTEND_URL}/laboratory/reports/${report._id}" class="button">View Report</a>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patient.email, subject, html);
  }

  // Send verification email
  async sendVerificationEmail(user, verificationToken) {
    const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;
    const subject = 'Verify Your Email Address';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Verify Your Email</h1>
          </div>
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Please verify your email address by clicking the button below:</p>
            <a href="${verifyUrl}" class="button">Verify Email</a>
            <p><small>This link will expire in 24 hours.</small></p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  // Send discharge summary email
  async sendDischargeSummary(patient, summary) {
    const subject = 'Discharge Summary';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Discharge Summary</h1>
          </div>
          <div class="content">
            <h2>Dear ${patient.name},</h2>
            <p>Please find your discharge summary attached to this email.</p>
            <p>For any follow-up questions, please contact your doctor.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Hospital Management System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patient.email, subject, html);
  }

  // Helper to strip HTML tags for text version
  stripHtml(html) {
    return html.replace(/<[^>]*>/g, '');
  }
}

module.exports = new EmailService();