const express = require('express');
const {
  getPaymentPackages,
  createPayment,
  verifyPayment,
  getPaymentHistory,
  getBalance,
  addCredits,
  handleWebhook,
  processRefund
} = require('../../controllers/payment.controller');
const { protect } = require('../../middlewares/auth.middleware');
const { 
  validatePaymentAmount, 
  validatePaymentPackage, 
  validateTransactionId,
  handlePaymentErrors 
} = require('../../middlewares/validation.middleware');

const router = express.Router();

// Error handling middleware
router.use(handlePaymentErrors);

// Public routes (webhook)
router.post('/webhook', handleWebhook);

// Authenticated routes
router.use(protect);

// GET /api/v1/payments/packages
router.get('/packages', getPaymentPackages);

// POST /api/v1/payments/create
router.post('/create', validatePaymentAmount, createPayment);

// POST /api/v1/payments/verify
router.post('/verify', validateTransactionId, verifyPayment);

// GET /api/v1/payments/history
router.get('/history', getPaymentHistory);

// GET /api/v1/payments/balance
router.get('/balance', getBalance);

// POST /api/v1/payments/add-credits
router.post('/add-credits', addCredits);

// POST /api/v1/payments/refund (admin only)
router.post('/refund', validateTransactionId, processRefund);

module.exports = router;