const crypto = require('crypto');
const axios = require('axios');
const payuConfig = require('../config/payu.config');

class PayUService {
  constructor() {
    this.config = payuConfig;
    this.validation = this.config.validate();
    
    if (!this.validation.isValid) {
      console.warn('PayU configuration is invalid:', this.validation.errors);
    }
  }

  /**
   * Generate PayU payment hash
   */
  generateHash(params) {
    const hashString = Object.keys(params)
      .sort()
      .map(key => `${key}=${params[key]}`)
      .join('&') + this.config.secretKey;
    
    return crypto.createHash('sha512').update(hashString).digest('hex');
  }

  /**
   * Verify PayU webhook signature
   */
  verifyWebhookSignature(payload, signature) {
    const expectedSignature = crypto
      .createHmac('sha512', this.config.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex');
    
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature),
      Buffer.from(signature)
    );
  }

  /**
   * Create a payment request
   */
  async createPayment(params) {
    try {
      const {
        amount,
        currency = this.config.currency,
        description,
        orderId,
        customerId,
        customerEmail,
        customerName,
        returnUrl,
        cancelUrl,
        metadata = {}
      } = params;

      // Validate amount
      if (amount < this.config.minAmount || amount > this.config.maxAmount) {
        throw new Error(`Amount must be between ${this.config.minAmount} and ${this.config.maxAmount}`);
      }

      const endpoints = this.config.getCurrentEndpoints();
      
      const paymentParams = {
        merchantId: this.config.merchantId,
        orderId: orderId || this.generateOrderId(),
        amount: amount.toFixed(2),
        currency,
        description: description || 'Sequential Credits Purchase',
        customerId,
        customerEmail,
        customerName,
        returnUrl: returnUrl || `${this.config.webhookUrl}/return`,
        cancelUrl: cancelUrl || `${this.config.webhookUrl}/cancel`,
        notificationUrl: `${this.config.webhookUrl}/webhook`,
        metadata: JSON.stringify(metadata)
      };

      // Generate hash
      paymentParams.hash = this.generateHash(paymentParams);

      const response = await axios.post(
        endpoints.payment,
        paymentParams,
        {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          timeout: this.config.timeout
        }
      );

      return {
        success: true,
        data: response.data,
        paymentUrl: response.data.paymentUrl || response.data.redirectUrl,
        transactionId: response.data.transactionId
      };

    } catch (error) {
      console.error('PayU payment creation error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        code: error.response?.status
      };
    }
  }

  /**
   * Verify payment status
   */
  async verifyPayment(transactionId) {
    try {
      const endpoints = this.config.getCurrentEndpoints();
      
      const params = {
        merchantId: this.config.merchantId,
        transactionId
      };

      params.hash = this.generateHash(params);

      const response = await axios.get(
        `${endpoints.api}/payments/${transactionId}`,
        {
          params,
          headers: {
            'Accept': 'application/json'
          },
          timeout: this.config.timeout
        }
      );

      return {
        success: true,
        data: response.data,
        status: this.mapPaymentStatus(response.data.status)
      };

    } catch (error) {
      console.error('PayU payment verification error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        code: error.response?.status
      };
    }
  }

  /**
   * Process refund
   */
  async processRefund(transactionId, amount = null, reason = '') {
    try {
      const endpoints = this.config.getCurrentEndpoints();
      
      const params = {
        merchantId: this.config.merchantId,
        transactionId,
        amount: amount ? amount.toFixed(2) : undefined,
        reason
      };

      params.hash = this.generateHash(params);

      const response = await axios.post(
        endpoints.refund,
        params,
        {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          timeout: this.config.timeout
        }
      );

      return {
        success: true,
        data: response.data,
        refundId: response.data.refundId
      };

    } catch (error) {
      console.error('PayU refund error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        code: error.response?.status
      };
    }
  }

  /**
   * Calculate bonus amount for purchase
   */
  calculateBonus(amount) {
    if (amount >= this.config.bonusThreshold) {
      const bonus = (amount * this.config.bonusPercentage) / 100;
      return parseFloat(bonus.toFixed(2));
    }
    return 0;
  }

  /**
   * Map PayU status to internal status
   */
  mapPaymentStatus(payuStatus) {
    const statusMap = {
      'PENDING': 'PENDING',
      'COMPLETED': 'COMPLETED',
      'FAILED': 'FAILED',
      'REFUNDED': 'REFUNDED',
      'CANCELLED': 'CANCELLED',
      'SUCCESS': 'COMPLETED',
      'ERROR': 'FAILED'
    };

    return statusMap[payuStatus] || 'PENDING';
  }

  /**
   * Generate unique order ID
   */
  generateOrderId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `SEQ-${timestamp}-${random}`.toUpperCase();
  }

  /**
   * Validate webhook payload
   */
  validateWebhook(payload, signature) {
    if (!this.verifyWebhookSignature(payload, signature)) {
      return {
        valid: false,
        error: 'Invalid webhook signature'
      };
    }

    if (!payload.transactionId || !payload.status) {
      return {
        valid: false,
        error: 'Missing required webhook fields'
      };
    }

    return {
      valid: true,
      data: {
        transactionId: payload.transactionId,
        status: this.mapPaymentStatus(payload.status),
        amount: payload.amount,
        currency: payload.currency,
        metadata: payload.metadata ? JSON.parse(payload.metadata) : {}
      }
    };
  }

  /**
   * Get payment packages (predefined amounts)
   */
  getPaymentPackages() {
    return [
      {
        id: 'pkg-5',
        name: 'Starter Pack',
        amount: 5.00,
        bonus: 0,
        description: '$5 credit for small projects'
      },
      {
        id: 'pkg-10',
        name: 'Standard Pack',
        amount: 10.00,
        bonus: 0,
        description: '$10 credit for regular usage'
      },
      {
        id: 'pkg-25',
        name: 'Pro Pack',
        amount: 25.00,
        bonus: 0,
        description: '$25 credit for power users'
      },
      {
        id: 'pkg-50',
        name: 'Business Pack',
        amount: 50.00,
        bonus: 5.00, // 10% bonus
        description: '$50 credit + $5 bonus'
      }
    ];
  }

  /**
   * Check if configuration is valid
   */
  isConfigured() {
    return this.validation.isValid;
  }

  /**
   * Get configuration errors
   */
  getConfigurationErrors() {
    return this.validation.errors;
  }
}

module.exports = new PayUService();