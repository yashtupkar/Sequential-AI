const dotenv = require('dotenv');

dotenv.config();

const payuConfig = {
  // PayU API Credentials
  merchantId: process.env.PAYU_MERCHANT_ID || '',
  secretKey: process.env.PAYU_SECRET_KEY || '',
  
  // Environment
  environment: (process.env.PAYU_ENVIRONMENT || 'sandbox').toLowerCase(), // 'sandbox' or 'production'
  
  // API Endpoints
  endpoints: {
    sandbox: {
      api: 'https://sandbox.api.payu.com',
      payment: 'https://sandbox.api.payu.com/payments',
      refund: 'https://sandbox.api.payu.com/refunds',
      webhook: 'https://sandbox.api.payu.com/webhook'
    },
    production: {
      api: 'https://api.payu.com',
      payment: 'https://api.payu.com/payments',
      refund: 'https://api.payu.com/refunds',
      webhook: 'https://api.payu.com/webhook'
    }
  },
  
  // Webhook Configuration
  webhookUrl: process.env.PAYU_WEBHOOK_URL || '',
  webhookSecret: process.env.PAYU_WEBHOOK_SECRET || '',
  
  // Payment Configuration
  currency: process.env.PAYU_CURRENCY || 'USD',
  minAmount: parseFloat(process.env.PAYU_MIN_AMOUNT) || 1.00,
  maxAmount: parseFloat(process.env.PAYU_MAX_AMOUNT) || 10000.00,
  
  // Bonus Configuration
  bonusThreshold: parseFloat(process.env.PAYU_BONUS_THRESHOLD) || 50.00,
  bonusPercentage: parseFloat(process.env.PAYU_BONUS_PERCENTAGE) || 10.00,
  
  // Timeout Configuration
  timeout: parseInt(process.env.PAYU_TIMEOUT) || 30000, // 30 seconds
  
  // Get current environment endpoints
  getCurrentEndpoints() {
    return this.endpoints[this.environment] || this.endpoints.sandbox;
  },
  
  // Validate configuration
  validate() {
    const errors = [];
    
    if (!this.merchantId) {
      errors.push('PAYU_MERCHANT_ID is required');
    }
    
    if (!this.secretKey) {
      errors.push('PAYU_SECRET_KEY is required');
    }
    
    if (!this.webhookUrl) {
      errors.push('PAYU_WEBHOOK_URL is required');
    }
    
    if (!this.webhookSecret) {
      errors.push('PAYU_WEBHOOK_SECRET is required');
    }
    
    if (this.minAmount < 0) {
      errors.push('PAYU_MIN_AMOUNT must be positive');
    }
    
    if (this.maxAmount <= this.minAmount) {
      errors.push('PAYU_MAX_AMOUNT must be greater than PAYU_MIN_AMOUNT');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }
};

module.exports = payuConfig;