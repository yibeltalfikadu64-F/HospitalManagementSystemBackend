const stripe = require('stripe');
const { logInfo, logError } = require('../config/logger');

class PaymentService {
  constructor() {
    this.stripe = null;
    this.isConfigured = false;
    this.initializePaymentGateway();
  }

  initializePaymentGateway() {
    try {
      const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
      
      if (stripeSecretKey && stripeSecretKey !== 'your_stripe_secret_key') {
        this.stripe = stripe(stripeSecretKey);
        this.isConfigured = true;
        logInfo('Payment service initialized successfully');
      } else {
        logInfo('Payment service not configured - running in mock mode');
      }
    } catch (error) {
      logError(`Payment service initialization failed: ${error.message}`);
      this.isConfigured = false;
    }
  }

  // Create a payment intent
  async createPaymentIntent(amount, currency = 'usd', metadata = {}) {
    try {
      if (!this.isConfigured) {
        // Mock mode
        logInfo(`[MOCK PAYMENT] Amount: ${amount} ${currency}, Metadata:`, metadata);
        return {
          success: true,
          clientSecret: `mock_secret_${Date.now()}`,
          paymentIntentId: `mock_pi_${Date.now()}`,
          mock: true
        };
      }

      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency,
        metadata,
        payment_method_types: ['card']
      });

      logInfo(`Payment intent created: ${paymentIntent.id}`);
      return {
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      };
    } catch (error) {
      logError(`Create payment intent failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Confirm a payment
  async confirmPayment(paymentIntentId, paymentMethodId) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK PAYMENT] Confirm payment: ${paymentIntentId}`);
        return { success: true, mock: true };
      }

      const paymentIntent = await this.stripe.paymentIntents.confirm(paymentIntentId, {
        payment_method: paymentMethodId
      });

      logInfo(`Payment confirmed: ${paymentIntent.id}`);
      return {
        success: true,
        paymentIntent: paymentIntent
      };
    } catch (error) {
      logError(`Confirm payment failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Process a refund
  async processRefund(paymentIntentId, amount = null) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK REFUND] Payment: ${paymentIntentId}, Amount: ${amount}`);
        return { success: true, mock: true };
      }

      const refundParams = { payment_intent: paymentIntentId };
      if (amount) {
        refundParams.amount = Math.round(amount * 100);
      }

      const refund = await this.stripe.refunds.create(refundParams);
      
      logInfo(`Refund processed: ${refund.id}`);
      return {
        success: true,
        refundId: refund.id,
        amount: refund.amount / 100
      };
    } catch (error) {
      logError(`Process refund failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Create a customer
  async createCustomer(email, name, metadata = {}) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK CUSTOMER] Email: ${email}, Name: ${name}`);
        return {
          success: true,
          customerId: `mock_cus_${Date.now()}`,
          mock: true
        };
      }

      const customer = await this.stripe.customers.create({
        email,
        name,
        metadata
      });

      logInfo(`Customer created: ${customer.id}`);
      return {
        success: true,
        customerId: customer.id
      };
    } catch (error) {
      logError(`Create customer failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Save a payment method for a customer
  async attachPaymentMethod(customerId, paymentMethodId) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK ATTACH] Customer: ${customerId}, Payment Method: ${paymentMethodId}`);
        return { success: true, mock: true };
      }

      const paymentMethod = await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId
      });

      logInfo(`Payment method attached: ${paymentMethod.id}`);
      return {
        success: true,
        paymentMethod: paymentMethod
      };
    } catch (error) {
      logError(`Attach payment method failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // List customer's payment methods
  async listPaymentMethods(customerId) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK LIST] Customer: ${customerId}`);
        return {
          success: true,
          paymentMethods: [],
          mock: true
        };
      }

      const paymentMethods = await this.stripe.paymentMethods.list({
        customer: customerId,
        type: 'card'
      });

      return {
        success: true,
        paymentMethods: paymentMethods.data
      };
    } catch (error) {
      logError(`List payment methods failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Create a subscription
  async createSubscription(customerId, priceId, metadata = {}) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK SUBSCRIPTION] Customer: ${customerId}, Price: ${priceId}`);
        return {
          success: true,
          subscriptionId: `mock_sub_${Date.now()}`,
          mock: true
        };
      }

      const subscription = await this.stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        metadata,
        payment_behavior: 'default_incomplete'
      });

      logInfo(`Subscription created: ${subscription.id}`);
      return {
        success: true,
        subscriptionId: subscription.id,
        clientSecret: subscription.latest_invoice?.payment_intent?.client_secret
      };
    } catch (error) {
      logError(`Create subscription failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Cancel a subscription
  async cancelSubscription(subscriptionId) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK CANCEL] Subscription: ${subscriptionId}`);
        return { success: true, mock: true };
      }

      const subscription = await this.stripe.subscriptions.cancel(subscriptionId);
      
      logInfo(`Subscription cancelled: ${subscription.id}`);
      return {
        success: true,
        subscription: subscription
      };
    } catch (error) {
      logError(`Cancel subscription failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Retrieve a payment intent
  async getPaymentIntent(paymentIntentId) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK GET] Payment Intent: ${paymentIntentId}`);
        return {
          success: true,
          paymentIntent: { id: paymentIntentId, status: 'succeeded', mock: true }
        };
      }

      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
      
      return {
        success: true,
        paymentIntent: paymentIntent
      };
    } catch (error) {
      logError(`Get payment intent failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Create a payout to a connected account
  async createPayout(amount, currency, destination) {
    try {
      if (!this.isConfigured) {
        logInfo(`[MOCK PAYOUT] Amount: ${amount}, Destination: ${destination}`);
        return { success: true, mock: true };
      }

      const payout = await this.stripe.payouts.create({
        amount: Math.round(amount * 100),
        currency,
        destination
      });

      logInfo(`Payout created: ${payout.id}`);
      return {
        success: true,
        payoutId: payout.id
      };
    } catch (error) {
      logError(`Create payout failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Webhook handler for Stripe events
  async handleWebhook(payload, signature, webhookSecret) {
    try {
      if (!this.isConfigured) {
        logInfo('[MOCK WEBHOOK] Webhook received');
        return { success: true, event: { type: 'mock_event' } };
      }

      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret
      );

      logInfo(`Webhook received: ${event.type}`);
      
      // Handle different event types
      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handlePaymentSuccess(event.data.object);
          break;
        case 'payment_intent.payment_failed':
          await this.handlePaymentFailure(event.data.object);
          break;
        case 'customer.subscription.created':
          await this.handleSubscriptionCreated(event.data.object);
          break;
        case 'customer.subscription.deleted':
          await this.handleSubscriptionCancelled(event.data.object);
          break;
        default:
          logInfo(`Unhandled event type: ${event.type}`);
      }

      return { success: true, event };
    } catch (error) {
      logError(`Webhook handling failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Handle successful payment
  async handlePaymentSuccess(paymentIntent) {
    logInfo(`Payment succeeded: ${paymentIntent.id}`);
    // Update database, send notifications, etc.
  }

  // Handle failed payment
  async handlePaymentFailure(paymentIntent) {
    logError(`Payment failed: ${paymentIntent.id}`);
    // Send notification, update database, etc.
  }

  // Handle subscription created
  async handleSubscriptionCreated(subscription) {
    logInfo(`Subscription created: ${subscription.id}`);
    // Update database, send welcome email, etc.
  }

  // Handle subscription cancelled
  async handleSubscriptionCancelled(subscription) {
    logInfo(`Subscription cancelled: ${subscription.id}`);
    // Update database, send goodbye email, etc.
  }

  // Process hospital bill payment
  async processBillPayment(invoice, patient, paymentMethodId) {
    try {
      const metadata = {
        invoiceId: invoice._id.toString(),
        invoiceNumber: invoice.invoiceNumber,
        patientId: patient._id.toString(),
        patientName: patient.name,
        type: 'hospital_bill'
      };

      // Create payment intent
      const result = await this.createPaymentIntent(invoice.due, 'usd', metadata);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }

      // Confirm payment if payment method provided
      if (paymentMethodId) {
        const confirmResult = await this.confirmPayment(result.paymentIntentId, paymentMethodId);
        if (!confirmResult.success) {
          return { success: false, error: confirmResult.error };
        }
      }

      return {
        success: true,
        clientSecret: result.clientSecret,
        paymentIntentId: result.paymentIntentId
      };
    } catch (error) {
      logError(`Process bill payment failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Process appointment payment
  async processAppointmentPayment(amount, appointment, patient, paymentMethodId) {
    try {
      const metadata = {
        appointmentId: appointment._id.toString(),
        appointmentNumber: appointment.appointmentId,
        patientId: patient._id.toString(),
        patientName: patient.name,
        doctorId: appointment.doctor._id?.toString(),
        type: 'appointment_fee'
      };

      const result = await this.createPaymentIntent(amount, 'usd', metadata);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }

      if (paymentMethodId) {
        const confirmResult = await this.confirmPayment(result.paymentIntentId, paymentMethodId);
        if (!confirmResult.success) {
          return { success: false, error: confirmResult.error };
        }
      }

      return {
        success: true,
        clientSecret: result.clientSecret,
        paymentIntentId: result.paymentIntentId
      };
    } catch (error) {
      logError(`Process appointment payment failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Process refund for a payment
  async processPaymentRefund(paymentIntentId, amount = null, reason = '') {
    try {
      const result = await this.processRefund(paymentIntentId, amount);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }

      logInfo(`Refund processed for ${paymentIntentId}, Reason: ${reason}`);
      
      return {
        success: true,
        refundId: result.refundId,
        amount: result.amount
      };
    } catch (error) {
      logError(`Process payment refund failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new PaymentService();