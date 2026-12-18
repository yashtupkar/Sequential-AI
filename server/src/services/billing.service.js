const prisma = require('../db/db-connection');
const { 
  InsufficientBalanceError, 
  PaymentProcessingError 
} = require('../middlewares/validation.middleware');

class BillingService {
  constructor() {
    this.mode = (process.env.BILLING_PRICING_MODE || 'markup').toLowerCase();
    this.markupPercent = parseFloat(process.env.BILLING_MARKUP_PERCENT) || 0;
    this.marginPercent = parseFloat(process.env.BILLING_MARGIN_PERCENT) || 0;
    this.minimumTaskCost = parseFloat(process.env.BILLING_MINIMUM_TASK_COST_USD) || 0;
    this.lowBalanceThreshold = parseFloat(process.env.BILLING_LOW_BALANCE_THRESHOLD) || 5.00;
    this.criticalBalanceThreshold = parseFloat(process.env.BILLING_CRITICAL_BALANCE_THRESHOLD) || 1.00;

    // Validate configuration
    if (this.mode === 'margin' && this.marginPercent >= 100) {
      throw new Error('BILLING_MARGIN_PERCENT must be less than 100');
    }
  }

  /**
   * Calculates the final billable cost from the actual cost based on the configured pricing policy.
   * @param {number} actualCost - The actual provider/infrastructure cost.
   * @returns {number} - The billable cost presented to the user.
   */
  calculateBillableCost(actualCost) {
    if (actualCost == null || isNaN(actualCost)) return 0;
    
    const cost = Number(actualCost);
    let calculatedBillable = cost;

    if (this.mode === 'markup') {
      calculatedBillable = cost * (1 + this.markupPercent / 100);
    } else if (this.mode === 'margin') {
      calculatedBillable = cost / (1 - this.marginPercent / 100);
    }

    const finalBillable = Math.max(calculatedBillable, this.minimumTaskCost);
    return Number(finalBillable.toFixed(6));
  }

  /**
   * Get current balance for an organization
   * @param {string} organizationId - The organization ID
   * @returns {Promise<number>} - Current balance in USD
   */
  async getBalance(organizationId) {
    try {
      const latestEntry = await prisma.creditLedgerEntry.findFirst({
        where: { organizationId },
        orderBy: { createdAt: 'desc' }
      });

      return latestEntry ? Number(latestEntry.balanceAfter) : 0;
    } catch (error) {
      console.error('Error getting balance:', error);
      throw new Error('Failed to retrieve balance');
    }
  }

  /**
   * Add funds to organization balance
   * @param {string} organizationId - The organization ID
   * @param {number} amount - Amount to add in USD
   * @param {string} type - Credit entry type (PURCHASE, GRANT, BONUS, REFUND)
   * @param {string} reason - Description of the transaction
   * @param {object} metadata - Additional metadata
   * @returns {Promise<object>} - Updated balance and transaction details
   */
  async addFunds(organizationId, amount, type, reason, metadata = {}) {
    try {
      const currentBalance = await this.getBalance(organizationId);
      const newBalance = currentBalance + Number(amount);
      
      const entry = await prisma.creditLedgerEntry.create({
        data: {
          organizationId,
          amount: Number(amount),
          balanceAfter: newBalance,
          type,
          reason,
          metadata
        }
      });

      return {
        success: true,
        previousBalance: currentBalance,
        newBalance,
        amountAdded: Number(amount),
        entry
      };
    } catch (error) {
      console.error('Error adding funds:', error);
      throw new Error('Failed to add funds');
    }
  }

  /**
   * Deduct funds from organization balance
   * @param {string} organizationId - The organization ID
   * @param {number} amount - Amount to deduct in USD
   * @param {string} taskId - Associated task ID (optional)
   * @param {string} reason - Description of the transaction
   * @param {object} metadata - Additional metadata
   * @returns {Promise<object>} - Updated balance and transaction details
   */
  async deductFunds(organizationId, amount, taskId = null, reason = 'Task execution', metadata = {}) {
    try {
      const currentBalance = await this.getBalance(organizationId);
      
      if (currentBalance < Number(amount)) {
        // Return insufficient balance info instead of throwing error
        // This allows the caller to handle it gracefully
        return {
          success: false,
          error: 'Insufficient balance',
          currentBalance,
          requiredAmount: Number(amount)
        };
      }

      const newBalance = currentBalance - Number(amount);
      
      const entry = await prisma.creditLedgerEntry.create({
        data: {
          organizationId,
          taskId,
          amount: -Number(amount),
          balanceAfter: newBalance,
          type: 'SPEND',
          reason,
          metadata
        }
      });

      return {
        success: true,
        previousBalance: currentBalance,
        newBalance,
        amountDeducted: Number(amount),
        entry
      };
    } catch (error) {
      console.error('Error deducting funds:', error);
      throw new PaymentProcessingError('Failed to deduct funds');
    }
  }

  /**
   * Check if organization has sufficient balance
   * @param {string} organizationId - The organization ID
   * @param {number} requiredAmount - Required amount in USD
   * @returns {Promise<object>} - Balance check result
   */
  async checkBalance(organizationId, requiredAmount = 0) {
    try {
      const currentBalance = await this.getBalance(organizationId);
      const hasSufficientBalance = currentBalance >= Number(requiredAmount);
      
      let balanceStatus = 'OK';
      if (currentBalance <= this.criticalBalanceThreshold) {
        balanceStatus = 'CRITICAL';
      } else if (currentBalance <= this.lowBalanceThreshold) {
        balanceStatus = 'LOW';
      }

      return {
        success: true,
        currentBalance,
        requiredAmount: Number(requiredAmount),
        hasSufficientBalance,
        balanceStatus,
        deficit: hasSufficientBalance ? 0 : Number(requiredAmount) - currentBalance
      };
    } catch (error) {
      console.error('Error checking balance:', error);
      throw new Error('Failed to check balance');
    }
  }

  /**
   * Get transaction history for an organization
   * @param {string} organizationId - The organization ID
   * @param {object} options - Query options (limit, offset, type, startDate, endDate)
   * @returns {Promise<object>} - Transaction history
   */
  async getTransactionHistory(organizationId, options = {}) {
    try {
      const {
        limit = 50,
        offset = 0,
        type = null,
        startDate = null,
        endDate = null
      } = options;

      const where = { organizationId };
      
      if (type) {
        where.type = type;
      }
      
      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) where.createdAt.gte = new Date(startDate);
        if (endDate) where.createdAt.lte = new Date(endDate);
      }

      const [transactions, total] = await Promise.all([
        prisma.creditLedgerEntry.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset
        }),
        prisma.creditLedgerEntry.count({ where })
      ]);

      return {
        success: true,
        transactions,
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      };
    } catch (error) {
      console.error('Error getting transaction history:', error);
      throw new Error('Failed to retrieve transaction history');
    }
  }

  /**
   * Get balance statistics for an organization
   * @param {string} organizationId - The organization ID
   * @returns {Promise<object>} - Balance statistics
   */
  async getBalanceStatistics(organizationId) {
    try {
      const currentBalance = await this.getBalance(organizationId);
      
      const stats = await prisma.creditLedgerEntry.groupBy({
        by: ['type'],
        where: { organizationId },
        _sum: {
          amount: true
        }
      });

      const summary = {
        currentBalance,
        totalAdded: 0,
        totalSpent: 0,
        totalRefunded: 0,
        totalGranted: 0
      };

      stats.forEach(stat => {
        const amount = Number(stat._sum.amount || 0);
        switch (stat.type) {
          case 'PURCHASE':
          case 'BONUS':
          case 'GRANT':
            summary.totalAdded += amount;
            if (stat.type === 'GRANT') summary.totalGranted += amount;
            break;
          case 'SPEND':
            summary.totalSpent += Math.abs(amount);
            break;
          case 'REFUND':
            summary.totalRefunded += amount;
            break;
        }
      });

      return {
        success: true,
        ...summary,
        transactionCount: await prisma.creditLedgerEntry.count({
          where: { organizationId }
        })
      };
    } catch (error) {
      console.error('Error getting balance statistics:', error);
      throw new Error('Failed to retrieve balance statistics');
    }
  }

  /**
   * Process payment completion - add funds to balance
   * @param {string} organizationId - The organization ID
   * @param {number} amount - Payment amount in USD
   * @param {number} bonusAmount - Bonus amount in USD
   * @param {string} transactionId - Payment transaction ID
   * @returns {Promise<object>} - Processing result
   */
  async processPayment(organizationId, amount, bonusAmount = 0, transactionId) {
    try {
      const result = await this.addFunds(
        organizationId,
        amount,
        'PURCHASE',
        `Payment completion - Transaction ID: ${transactionId}`,
        { transactionId, bonusAmount }
      );

      // Add bonus if applicable
      if (bonusAmount > 0) {
        await this.addFunds(
          organizationId,
          bonusAmount,
          'BONUS',
          `Bonus for purchase - Transaction ID: ${transactionId}`,
          { transactionId, isBonus: true }
        );
        
        result.totalAdded = Number(amount) + Number(bonusAmount);
        result.bonusAmount = Number(bonusAmount);
      }

      return result;
    } catch (error) {
      console.error('Error processing payment:', error);
      throw new Error('Failed to process payment');
    }
  }

  /**
   * Process refund - return funds to balance
   * @param {string} organizationId - The organization ID
   * @param {number} amount - Refund amount in USD
   * @param {string} originalTransactionId - Original payment transaction ID
   * @param {string} refundTransactionId - Refund transaction ID
   * @returns {Promise<object>} - Processing result
   */
  async processRefund(organizationId, amount, originalTransactionId, refundTransactionId) {
    try {
      return await this.addFunds(
        organizationId,
        amount,
        'REFUND',
        `Refund for transaction ${originalTransactionId}`,
        { originalTransactionId, refundTransactionId }
      );
    } catch (error) {
      console.error('Error processing refund:', error);
      throw new Error('Failed to process refund');
    }
  }

  /**
   * Allocate initial free tier credits
   * @param {string} organizationId - The organization ID
   * @param {number} amount - Initial credit amount in USD
   * @returns {Promise<object>} - Allocation result
   */
  async allocateFreeTierCredits(organizationId, amount = 5.00) {
    try {
      return await this.addFunds(
        organizationId,
        amount,
        'GRANT',
        'Free tier initial credit allocation',
        { isFreeTier: true }
      );
    } catch (error) {
      console.error('Error allocating free tier credits:', error);
      throw new Error('Failed to allocate free tier credits');
    }
  }

  /**
   * Get organizations with low balance
   * @param {number} threshold - Balance threshold in USD
   * @returns {Promise<Array>} - Organizations with low balance
   */
  async getLowBalanceOrganizations(threshold = null) {
    try {
      const balanceThreshold = threshold || this.lowBalanceThreshold;
      
      // Get latest balance for each organization
      const latestBalances = await prisma.creditLedgerEntry.findMany({
        orderBy: { createdAt: 'desc' },
        distinct: ['organizationId']
      });

      const lowBalanceOrgs = latestBalances
        .filter(entry => Number(entry.balanceAfter) <= balanceThreshold)
        .map(entry => ({
          organizationId: entry.organizationId,
          balance: Number(entry.balanceAfter),
          lastUpdated: entry.createdAt
        }));

      return {
        success: true,
        organizations: lowBalanceOrgs,
        threshold: balanceThreshold
      };
    } catch (error) {
      console.error('Error getting low balance organizations:', error);
      throw new Error('Failed to retrieve low balance organizations');
    }
  }
}

module.exports = new BillingService();