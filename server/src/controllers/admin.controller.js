const prisma = require('../db/db-connection');
const billingService = require('../services/billing.service');

/**
 * @desc    Get all organizations with billing information
 * @route   GET /api/v1/admin/organizations
 */
const getAllOrganizations = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { page = 1, limit = 20, search = '', balanceStatus = 'all' } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build where clause
    const where = { deletedAt: null };
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [organizations, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        include: {
          settings: true,
          subscription: {
            include: { plan: true }
          },
          _count: {
            select: {
              members: true,
              tasks: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip
      }),
      prisma.organization.count({ where })
    ]);

    // Get balance information for each organization
    const organizationsWithBalance = await Promise.all(
      organizations.map(async (org) => {
        const balanceInfo = await billingService.checkBalance(org.id);
        return {
          ...org,
          balance: balanceInfo.currentBalance,
          balanceStatus: balanceInfo.balanceStatus
        };
      })
    );

    // Filter by balance status if specified
    let filteredOrganizations = organizationsWithBalance;
    if (balanceStatus !== 'all') {
      filteredOrganizations = organizationsWithBalance.filter(
        org => org.balanceStatus === balanceStatus.toUpperCase()
      );
    }

    res.status(200).json({
      success: true,
      data: {
        organizations: filteredOrganizations,
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get all organizations error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Add funds to organization balance (admin)
 * @route   POST /api/v1/admin/organizations/:orgId/add-funds
 */
const addOrganizationFunds = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { orgId } = req.params;
    const { amount, reason = 'Admin adjustment' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Valid amount is required' 
      });
    }

    const organization = await prisma.organization.findUnique({
      where: { id: orgId }
    });

    if (!organization) {
      return res.status(404).json({ 
        success: false, 
        message: 'Organization not found' 
      });
    }

    const result = await billingService.addFunds(
      orgId,
      amount,
      'ADJUSTMENT',
      reason,
      { adminUserId: req.user.id, isAdminAction: true }
    );

    res.status(200).json({
      success: true,
      message: 'Funds added successfully',
      data: result
    });
  } catch (error) {
    console.error('Add organization funds error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Remove funds from organization balance (admin)
 * @route   POST /api/v1/admin/organizations/:orgId/remove-funds
 */
const removeOrganizationFunds = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { orgId } = req.params;
    const { amount, reason = 'Admin adjustment' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Valid amount is required' 
      });
    }

    const organization = await prisma.organization.findUnique({
      where: { id: orgId }
    });

    if (!organization) {
      return res.status(404).json({ 
        success: false, 
        message: 'Organization not found' 
      });
    }

    const result = await billingService.deductFunds(
      orgId,
      amount,
      null,
      reason,
      { adminUserId: req.user.id, isAdminAction: true }
    );

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.error,
        data: result
      });
    }

    res.status(200).json({
      success: true,
      message: 'Funds removed successfully',
      data: result
    });
  } catch (error) {
    console.error('Remove organization funds error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Get payment transactions (admin)
 * @route   GET /api/v1/admin/payments
 */
const getAllPaymentTransactions = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { page = 1, limit = 20, status = '', organizationId = '' } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build where clause
    const where = {};
    
    if (status) {
      where.status = status;
    }
    
    if (organizationId) {
      where.organizationId = organizationId;
    }

    const [transactions, total] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where,
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip
      }),
      prisma.paymentTransaction.count({ where })
    ]);

    res.status(200).json({
      success: true,
      data: {
        transactions,
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get all payment transactions error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Get revenue statistics (admin)
 * @route   GET /api/v1/admin/revenue
 */
const getRevenueStatistics = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { startDate, endDate } = req.query;

    // Build date filter
    const dateFilter = {};
    if (startDate) {
      dateFilter.gte = new Date(startDate);
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate);
    }

    const where = {};
    if (Object.keys(dateFilter).length > 0) {
      where.createdAt = dateFilter;
    }

    // Get revenue stats
    const [completedTransactions, totalRevenue, stats] = await Promise.all([
      prisma.paymentTransaction.count({
        where: { ...where, status: 'COMPLETED' }
      }),
      prisma.paymentTransaction.aggregate({
        where: { ...where, status: 'COMPLETED' },
        _sum: {
          amount: true,
          bonusAmount: true
        }
      }),
      prisma.paymentTransaction.groupBy({
        by: ['status'],
        where,
        _count: true,
        _sum: {
          amount: true
        }
      })
    ]);

    // Get credit ledger stats
    const creditStats = await prisma.creditLedgerEntry.groupBy({
      by: ['type'],
      where: Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {},
      _sum: {
        amount: true
      }
    });

    const revenueSummary = {
      totalTransactions: completedTransactions,
      totalRevenue: Number(totalRevenue._sum.amount || 0),
      totalBonusGiven: Number(totalRevenue._sum.bonusAmount || 0),
      transactionBreakdown: stats.map(stat => ({
        status: stat.status,
        count: stat._count,
        amount: Number(stat._sum.amount || 0)
      })),
      creditBreakdown: creditStats.map(stat => ({
        type: stat.type,
        amount: Number(stat._sum.amount || 0)
      }))
    };

    res.status(200).json({
      success: true,
      data: revenueSummary
    });
  } catch (error) {
    console.error('Get revenue statistics error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Update plan pricing (admin)
 * @route   PATCH /api/v1/admin/plans/:planId
 */
const updatePlanPricing = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { planId } = req.params;
    const { monthlyPrice, yearlyPrice, monthlyCredits, initialCreditGrant } = req.body;

    const plan = await prisma.plan.findUnique({
      where: { id: planId }
    });

    if (!plan) {
      return res.status(404).json({ 
        success: false, 
        message: 'Plan not found' 
      });
    }

    const updateData = {};
    if (monthlyPrice !== undefined) updateData.monthlyPrice = monthlyPrice;
    if (yearlyPrice !== undefined) updateData.yearlyPrice = yearlyPrice;
    if (monthlyCredits !== undefined) updateData.monthlyCredits = monthlyCredits;
    if (initialCreditGrant !== undefined) updateData.initialCreditGrant = initialCreditGrant;

    const updatedPlan = await prisma.plan.update({
      where: { id: planId },
      data: updateData
    });

    res.status(200).json({
      success: true,
      message: 'Plan updated successfully',
      data: updatedPlan
    });
  } catch (error) {
    console.error('Update plan pricing error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Get low balance organizations (admin)
 * @route   GET /api/v1/admin/organizations/low-balance
 */
const getLowBalanceOrganizations = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Admin access required' 
      });
    }

    const { threshold } = req.query;

    const result = await billingService.getLowBalanceOrganizations(
      threshold ? parseFloat(threshold) : null
    );

    // Get organization details for low balance orgs
    const organizationsWithDetails = await Promise.all(
      result.organizations.map(async (org) => {
        const organization = await prisma.organization.findUnique({
          where: { id: org.organizationId },
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true
          }
        });
        return {
          ...org,
          organization
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        organizations: organizationsWithDetails,
        threshold: result.threshold
      }
    });
  } catch (error) {
    console.error('Get low balance organizations error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

module.exports = {
  getAllOrganizations,
  addOrganizationFunds,
  removeOrganizationFunds,
  getAllPaymentTransactions,
  getRevenueStatistics,
  updatePlanPricing,
  getLowBalanceOrganizations
};