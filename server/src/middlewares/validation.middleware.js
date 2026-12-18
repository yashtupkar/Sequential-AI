/**
 * Validation middleware for payment and billing operations
 */

const validatePaymentAmount = (req, res, next) => {
  const { amount } = req.body;

  if (amount === undefined || amount === null) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount is required'
    });
  }

  const numAmount = parseFloat(amount);

  if (isNaN(numAmount)) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be a valid number'
    });
  }

  if (numAmount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be greater than 0'
    });
  }

  const minAmount = parseFloat(process.env.PAYU_MIN_AMOUNT) || 1.00;
  const maxAmount = parseFloat(process.env.PAYU_MAX_AMOUNT) || 10000.00;

  if (numAmount < minAmount) {
    return res.status(400).json({
      success: false,
      message: `Payment amount must be at least $${minAmount.toFixed(2)}`
    });
  }

  if (numAmount > maxAmount) {
    return res.status(400).json({
      success: false,
      message: `Payment amount cannot exceed $${maxAmount.toFixed(2)}`
    });
  }

  // Attach validated amount to request
  req.validatedAmount = numAmount;
  next();
};

const validatePaymentPackage = (req, res, next) => {
  const { packageId } = req.body;

  if (!packageId) {
    return res.status(400).json({
      success: false,
      message: 'Package ID is required'
    });
  }

  // Valid package IDs
  const validPackages = ['pkg-5', 'pkg-10', 'pkg-25', 'pkg-50'];

  if (!validPackages.includes(packageId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid package ID',
      validPackages
    });
  }

  next();
};

const validateOrganizationId = (req, res, next) => {
  const { orgId } = req.params;

  if (!orgId) {
    return res.status(400).json({
      success: false,
      message: 'Organization ID is required'
    });
  }

  next();
};

const validateTransactionId = (req, res, next) => {
  const { transactionId } = req.body || req.params;

  if (!transactionId) {
    return res.status(400).json({
      success: false,
      message: 'Transaction ID is required'
    });
  }

  next();
};

const handlePaymentErrors = (err, req, res, next) => {
  console.error('Payment Error:', err);

  // Handle specific payment errors
  if (err.name === 'PaymentValidationError') {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'PAYMENT_VALIDATION_ERROR'
    });
  }

  if (err.name === 'InsufficientBalanceError') {
    return res.status(402).json({
      success: false,
      message: err.message,
      code: 'INSUFFICIENT_BALANCE',
      currentBalance: err.currentBalance,
      requiredAmount: err.requiredAmount
    });
  }

  if (err.name === 'PaymentProcessingError') {
    return res.status(500).json({
      success: false,
      message: 'Payment processing failed',
      code: 'PAYMENT_PROCESSING_ERROR',
      details: err.message
    });
  }

  // Generic error handler
  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred',
    code: 'INTERNAL_ERROR',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
};

// Custom error classes
class PaymentValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PaymentValidationError';
  }
}

class InsufficientBalanceError extends Error {
  constructor(message, currentBalance, requiredAmount) {
    super(message);
    this.name = 'InsufficientBalanceError';
    this.currentBalance = currentBalance;
    this.requiredAmount = requiredAmount;
  }
}

class PaymentProcessingError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PaymentProcessingError';
  }
}

module.exports = {
  validatePaymentAmount,
  validatePaymentPackage,
  validateOrganizationId,
  validateTransactionId,
  handlePaymentErrors,
  PaymentValidationError,
  InsufficientBalanceError,
  PaymentProcessingError
};