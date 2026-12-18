const prisma = require('../db/db-connection');
const payuService = require('../services/payu.service');
const billingService = require('../services/billing.service');
const { 
  PaymentValidationError, 
  InsufficientBalanceError, 
  PaymentProcessingError 
} = require('../middlewares/validation.middleware');

/**
 * @desc    Get available payment packages
 * @route   GET /api/v1/payments/packages
 */
const getPaymentPackages = async (req, res) => {
  try {
    const packages = payuService.getPaymentPackages();
    
    res.status(200).json({
      success: true,
      data: packages
    });
  } catch (error) {
    console.error('Get payment packages error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Create a new payment
 * @route   POST /api/v1/payments/create
 */
const createPayment = async (req, res) => {
  try {
    const clerkUserId = req.user.id;
    const orgId = req.params.orgId || req.headers['x-organization-id'] || req.query.orgId;
    const { amount, packageId, description, returnUrl, cancelUrl } = req.body;

    // Validate PayU configuration
    if (!payuService.isConfigured()) {
      throw new PaymentProcessingError('Payment service is not properly configured');
    }

    // Get organization
    const authCheck = await prisma.user.findUnique({
      where: { clerkUserId },
      include: {
        memberships: {
          where: { organization: { deletedAt: null } },
          include: { organization: true }
        }
      }
    });

    if (!authCheck || !authCheck.memberships || authCheck.memberships.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const membership = orgId 
      ? authCheck.memberships.find(m => m.organizationId === orgId || m.organization.slug === orgId)
      : authCheck.memberships[0];

    if (!membership) {
      return res.status(403).json({ success: false, message: 'You do not have access to this organization' });
    }

    const organization = membership.organization;

    // Determine amount from package or custom amount
    let paymentAmount = amount;
    let bonusAmount = 0;
    let paymentDescription = description;

    if (packageId) {
      const packages = payuService.getPaymentPackages();
      const selectedPackage = packages.find(pkg => pkg.id === packageId);
      
      if (!selectedPackage) {
        return res.status(400).json({ success: false, message: 'Invalid package ID' });
      }
      
      paymentAmount = selectedPackage.amount;
      bonusAmount = selectedPackage.bonus || 0;
      paymentDescription = paymentDescription || selectedPackage.description;
    }

    if (!paymentAmount || paymentAmount <= 0) {
      throw new PaymentValidationError('Invalid payment amount');
    }

    // Create payment transaction record
    const transaction = await prisma.paymentTransaction.create({
      data: {
        organizationId: organization.id,
        amount: paymentAmount,
        bonusAmount,
        status: 'PENDING',
        type: packageId ? 'PACKAGE_PURCHASE' : 'CUSTOM_AMOUNT',
        provider: 'PayU',
        description: paymentDescription,
        currency: 'USD',
        metadata: {
          clerkUserId,
          packageId
        }
      }
    });

    // Create payment with PayU
    const paymentResult = await payuService.createPayment({
      amount: paymentAmount,
      description: paymentDescription,
      orderId: transaction.id,
      customerId: organization.clerkOrgId,
      customerEmail: authCheck.email,
      customerName: `${authCheck.firstName || ''} ${authCheck.lastName || ''}`.trim() || authCheck.email,
      returnUrl,
      cancelUrl,
      metadata: {
        transactionId: transaction.id,
        organizationId: organization.id
      }
    });

    if (!paymentResult.success) {
      // Update transaction status to failed
      await prisma.paymentTransaction.update({
        where: { id: transaction.id },
        data: { 
          status: 'FAILED',
          failedAt: new Date(),
          metadata: {
            ...transaction.metadata,
            error: paymentResult.error
          }
        }
      });

      return res.status(400).json({
        success: false,
        message: 'Failed to create payment',
        error: paymentResult.error
      });
    }

    // Update transaction with PayU details
    await prisma.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        providerTransactionId: paymentResult.transactionId,
        metadata: {
          ...transaction.metadata,
          paymentUrl: paymentResult.paymentUrl
        }
      }
    });

    res.status(200).json({
      success: true,
      data: {
        transactionId: transaction.id,
        paymentUrl: paymentResult.paymentUrl,
        amount: paymentAmount,
        bonusAmount,
        totalAmount: paymentAmount + bonusAmount,
        currency: 'USD'
      }
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Verify payment completion
 * @route   POST /api/v1/payments/verify
 */
const verifyPayment = async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      throw new PaymentValidationError('Transaction ID is required');
    }

    // Get transaction from database
    const transaction = await prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
      include: { organization: true }
    });

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    if (transaction.status === 'COMPLETED') {
      return res.status(200).json({
        success: true,
        message: 'Payment already verified',
        data: {
          transactionId: transaction.id,
          status: transaction.status,
          amount: transaction.amount,
          bonusAmount: transaction.bonusAmount
        }
      });
    }

    // Verify with PayU
    const verificationResult = await payuService.verifyPayment(transaction.providerTransactionId);

    if (!verificationResult.success) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed',
        error: verificationResult.error
      });
    }

    const payuStatus = verificationResult.status;

    // Update transaction status
    const updateData = {
      status: payuStatus,
      metadata: {
        ...transaction.metadata,
        verificationData: verificationResult.data
      }
    };

    if (payuStatus === 'COMPLETED') {
      updateData.completedAt = new Date();
    } else if (payuStatus === 'FAILED') {
      updateData.failedAt = new Date();
    }

    await prisma.paymentTransaction.update({
      where: { id: transaction.id },
      data: updateData
    });

    // If payment is completed, process the funds
    if (payuStatus === 'COMPLETED') {
      const processResult = await billingService.processPayment(
        transaction.organizationId,
        Number(transaction.amount),
        Number(transaction.bonusAmount),
        transaction.id
      );

      return res.status(200).json({
        success: true,
        message: 'Payment verified and processed successfully',
        data: {
          transactionId: transaction.id,
          status: payuStatus,
          amount: transaction.amount,
          bonusAmount: transaction.bonusAmount,
          totalAdded: processResult.totalAdded || Number(transaction.amount),
          newBalance: processResult.newBalance
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Payment verification completed',
      data: {
        transactionId: transaction.id,
        status: payuStatus
      }
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Get payment history
 * @route   GET /api/v1/payments/history
 */
const getPaymentHistory = async (req, res) => {
  try {
    const clerkUserId = req.user.id;
    const orgId = req.params.orgId || req.headers['x-organization-id'] || req.query.orgId;
    const { limit = 20, offset = 0, status } = req.query;

    // Get organization
    const authCheck = await prisma.user.findUnique({
      where: { clerkUserId },
      include: {
        memberships: {
          where: { organization: { deletedAt: null } },
          include: { organization: true }
        }
      }
    });

    if (!authCheck || !authCheck.memberships || authCheck.memberships.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const membership = orgId 
      ? authCheck.memberships.find(m => m.organizationId === orgId || m.organization.slug === orgId)
      : authCheck.memberships[0];

    if (!membership) {
      return res.status(403).json({ success: false, message: 'You do not have access to this organization' });
    }

    const organization = membership.organization;

    // Build where clause
    const where = { organizationId: organization.id };
    if (status) {
      where.status = status;
    }

    const [transactions, total] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: parseInt(offset)
      }),
      prisma.paymentTransaction.count({ where })
    ]);

    res.status(200).json({
      success: true,
      data: {
        transactions,
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + parseInt(limit) < total
      }
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Get current balance
 * @route   GET /api/v1/payments/balance
 */
const getBalance = async (req, res) => {
  try {
    const clerkUserId = req.user.id;
    const orgId = req.params.orgId || req.headers['x-organization-id'] || req.query.orgId;

    // Get organization
    const authCheck = await prisma.user.findUnique({
      where: { clerkUserId },
      include: {
        memberships: {
          where: { organization: { deletedAt: null } },
          include: { organization: true }
        }
      }
    });

    if (!authCheck || !authCheck.memberships || authCheck.memberships.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const membership = orgId 
      ? authCheck.memberships.find(m => m.organizationId === orgId || m.organization.slug === orgId)
      : authCheck.memberships[0];

    if (!membership) {
      return res.status(403).json({ success: false, message: 'You do not have access to this organization' });
    }

    const organization = membership.organization;

    // Get balance and statistics
    const [balanceResult, statsResult] = await Promise.all([
      billingService.checkBalance(organization.id),
      billingService.getBalanceStatistics(organization.id)
    ]);

    res.status(200).json({
      success: true,
      data: {
        organizationId: organization.id,
        organizationName: organization.name,
        balance: balanceResult.currentBalance,
        balanceStatus: balanceResult.balanceStatus,
        ...statsResult
      }
    });
  } catch (error) {
    console.error('Get balance error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Handle PayU webhook
 * @route   POST /api/v1/payments/webhook
 */
const handleWebhook = async (req, res) => {
  try {
    const { signature } = req.headers;
    const payload = req.body;

    // Validate webhook signature
    const validation = payuService.validateWebhook(payload, signature);
    
    if (!validation.valid) {
      console.error('Webhook validation failed:', validation.error);
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook signature'
      });
    }

    const { transactionId, status, amount, metadata } = validation.data;

    // Find transaction in database
    const transaction = await prisma.paymentTransaction.findFirst({
      where: {
        providerTransactionId: transactionId
      },
      include: { organization: true }
    });

    if (!transaction) {
      console.error('Transaction not found for webhook:', transactionId);
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    // Update transaction status
    const updateData = {
      status,
      metadata: {
        ...transaction.metadata,
        webhookData: payload
      }
    };

    if (status === 'COMPLETED') {
      updateData.completedAt = new Date();
    } else if (status === 'FAILED') {
      updateData.failedAt = new Date();
    } else if (status === 'REFUNDED') {
      updateData.refundedAt = new Date();
    }

    await prisma.paymentTransaction.update({
      where: { id: transaction.id },
      data: updateData
    });

    // Process completed payments
    if (status === 'COMPLETED' && transaction.status !== 'COMPLETED') {
      await billingService.processPayment(
        transaction.organizationId,
        Number(transaction.amount),
        Number(transaction.bonusAmount),
        transaction.id
      );
    }

    res.status(200).json({
      success: true,
      message: 'Webhook processed successfully'
    });
  } catch (error) {
    console.error('Webhook handling error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Process refund (admin only)
 * @route   POST /api/v1/payments/refund
 */
const processRefund = async (req, res) => {
  try {
    const { transactionId, amount, reason } = req.body;

    // Check if user is admin
    if (req.user.systemRole !== 'ADMIN' && req.user.systemRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ 
        success: false, 
        message: 'Only admins can process refunds' 
      });
    }

    if (!transactionId) {
      return res.status(400).json({ success: false, message: 'Transaction ID is required' });
    }

    // Get transaction
    const transaction = await prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
      include: { organization: true }
    });

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    if (transaction.status !== 'COMPLETED') {
      return res.status(400).json({ 
        success: false, 
        message: 'Only completed transactions can be refunded' 
      });
    }

    // Process refund with PayU
    const refundAmount = amount || Number(transaction.amount);
    const refundResult = await payuService.processRefund(
      transaction.providerTransactionId,
      refundAmount,
      reason
    );

    if (!refundResult.success) {
      return res.status(400).json({
        success: false,
        message: 'Refund processing failed',
        error: refundResult.error
      });
    }

    // Update transaction status
    await prisma.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        status: 'REFUNDED',
        refundedAt: new Date(),
        metadata: {
          ...transaction.metadata,
          refundId: refundResult.refundId,
          refundAmount,
          refundReason: reason
        }
      }
    });

    // Process refund in billing
    await billingService.processRefund(
      transaction.organizationId,
      refundAmount,
      transaction.id,
      refundResult.refundId
    );

    res.status(200).json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        transactionId: transaction.id,
        refundId: refundResult.refundId,
        refundAmount,
        refundReason: reason
      }
    });
  } catch (error) {
    console.error('Process refund error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error', 
      error: error.message 
    });
  }
};

/**
 * @desc    Add credits directly to organization balance (Billing top-up)
 * @route   POST /api/v1/payments/add-credits
 */
const addCredits = async (req, res) => {
  try {
    const clerkUserId = req.user.id;
    const orgId = req.body?.orgId || req.headers['x-organization-id'] || req.params.orgId;
    const amount = Number(req.body?.amount);

    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be a valid number between $0.01 and $10,000',
      });
    }

    const authCheck = await prisma.user.findUnique({
      where: { clerkUserId },
      include: {
        memberships: {
          where: { organization: { deletedAt: null } },
          include: { organization: true },
        },
      },
    });

    if (!authCheck || !authCheck.memberships || authCheck.memberships.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const membership = orgId
      ? authCheck.memberships.find((m) => m.organizationId === orgId || m.organization.slug === orgId)
      : authCheck.memberships[0];

    if (!membership) {
      return res.status(403).json({ success: false, message: 'You do not have access to this organization' });
    }

    const result = await billingService.addFunds(
      membership.organization.id,
      amount,
      'PURCHASE',
      `Manual credit top-up ($${amount.toFixed(2)})`,
      { clerkUserId, source: 'billing_page' }
    );

    res.status(200).json({
      success: true,
      message: `Added $${amount.toFixed(2)} to balance`,
      data: {
        organizationId: membership.organization.id,
        balance: result.newBalance,
        amountAdded: result.amountAdded,
        entry: result.entry,
      },
    });
  } catch (error) {
    console.error('Add credits error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add credits',
      error: error.message,
    });
  }
};

module.exports = {
  getPaymentPackages,
  createPayment,
  verifyPayment,
  getPaymentHistory,
  getBalance,
  addCredits,
  handleWebhook,
  processRefund
};