const express = require('express');
const {
  getAllOrganizations,
  addOrganizationFunds,
  removeOrganizationFunds,
  getAllPaymentTransactions,
  getRevenueStatistics,
  updatePlanPricing,
  getLowBalanceOrganizations
} = require('../../controllers/admin.controller');
const { protect } = require('../../middlewares/auth.middleware');

const router = express.Router();

// All admin routes require authentication
router.use(protect);

// GET /api/v1/admin/organizations
router.get('/organizations', getAllOrganizations);

// POST /api/v1/admin/organizations/:orgId/add-funds
router.post('/organizations/:orgId/add-funds', addOrganizationFunds);

// POST /api/v1/admin/organizations/:orgId/remove-funds
router.post('/organizations/:orgId/remove-funds', removeOrganizationFunds);

// GET /api/v1/admin/organizations/low-balance
router.get('/organizations/low-balance', getLowBalanceOrganizations);

// GET /api/v1/admin/payments
router.get('/payments', getAllPaymentTransactions);

// GET /api/v1/admin/revenue
router.get('/revenue', getRevenueStatistics);

// PATCH /api/v1/admin/plans/:planId
router.patch('/plans/:planId', updatePlanPricing);

module.exports = router;