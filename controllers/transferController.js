const prisma = require("../lib/prisma");

const SUPPORTED_CRYPTO = ["BTC", "ETH", "XRP", "DOGE"];

// ── POST /transfers ───────────────────────────────────────────────────────────
const transferCrypto = async (req, res) => {
  try {
    const { from_user_id, to_user_id, currency, amount } = req.body;

    // ── Validation ────────────────────────────────────────────────────────────
    if (!from_user_id || !to_user_id || !currency || !amount) {
      return res.status(400).json({ error: "from_user_id, to_user_id, currency and amount are required" });
    }
    if (from_user_id === to_user_id) {
      return res.status(400).json({ error: "Cannot transfer to yourself" });
    }
    if (amount <= 0) return res.status(400).json({ error: "amount must be positive" });

    const curr = currency.toUpperCase();
    if (!SUPPORTED_CRYPTO.includes(curr)) {
      return res.status(400).json({ error: `currency must be one of: ${SUPPORTED_CRYPTO.join(", ")}` });
    }

    // ── Execute transfer in DB transaction ────────────────────────────────────
    const result = await prisma.$transaction(async (tx) => {
      // Check both users exist
      const [sender, receiver] = await Promise.all([
        tx.user.findUnique({ where: { id: from_user_id } }),
        tx.user.findUnique({ where: { id: to_user_id } }),
      ]);
      if (!sender)   throw { status: 404, message: "Sender not found" };
      if (!receiver) throw { status: 404, message: "Receiver not found" };

      // Check sender's wallet balance
      const senderWallet = await tx.wallet.findUnique({
        where: { user_id_currency: { user_id: from_user_id, currency: curr } },
      });
      if (!senderWallet || Number(senderWallet.balance) < amount) {
        throw { status: 400, message: `Insufficient ${curr} balance` };
      }

      // Debit sender
      await tx.wallet.update({
        where: { user_id_currency: { user_id: from_user_id, currency: curr } },
        data:  { balance: { decrement: amount } },
      });

      // Credit receiver (upsert in case wallet doesn't exist)
      await tx.wallet.upsert({
        where:  { user_id_currency: { user_id: to_user_id, currency: curr } },
        create: { user_id: to_user_id, currency: curr, balance: amount },
        update: { balance: { increment: amount } },
      });

      // Create transfer record
      const transfer = await tx.transfer.create({
        data: { from_user_id, to_user_id, currency: curr, amount, status: "completed" },
      });

      // Record transactions for both parties
      await tx.transaction.createMany({
        data: [
          { user_id: from_user_id, type: "transfer", currency: curr, amount: -amount, status: "completed", ref_id: transfer.id },
          { user_id: to_user_id,   type: "transfer", currency: curr, amount,          status: "completed", ref_id: transfer.id },
        ],
      });

      return transfer;
    });

    return res.status(201).json({ message: "Transfer successful", transfer: result });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error("transferCrypto error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /transfers ────────────────────────────────────────────────────────────
const getAllTransfers = async (req, res) => {
  try {
    const { user_id } = req.query;

    const where = user_id
      ? { OR: [{ from_user_id: parseInt(user_id) }, { to_user_id: parseInt(user_id) }] }
      : {};

    const transfers = await prisma.transfer.findMany({
      where,
      include: {
        fromUser: { select: { id: true, name: true, email: true } },
        toUser:   { select: { id: true, name: true, email: true } },
      },
      orderBy: { created_at: "desc" },
    });

    return res.json({ total: transfers.length, transfers });
  } catch (err) {
    console.error("getAllTransfers error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── POST /transfers/withdraw ──────────────────────────────────────────────────
const withdrawToExternal = async (req, res) => {
  try {
    const { user_id, currency, address, amount } = req.body;

    if (!user_id || !currency || !address || !amount) {
      return res.status(400).json({ error: "user_id, currency, address and amount are required" });
    }
    if (amount <= 0) return res.status(400).json({ error: "amount must be positive" });
    if (!address.trim()) return res.status(400).json({ error: "address cannot be empty" });

    const curr = currency.toUpperCase();
    if (!SUPPORTED_CRYPTO.includes(curr)) {
      return res.status(400).json({ error: `currency must be one of: ${SUPPORTED_CRYPTO.join(", ")}` });
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: user_id } });
      if (!user) throw { status: 404, message: "User not found" };

      const wallet = await tx.wallet.findUnique({
        where: { user_id_currency: { user_id, currency: curr } },
      });
      if (!wallet || Number(wallet.balance) < amount) {
        throw { status: 400, message: `Insufficient ${curr} balance` };
      }

      // Deduct balance
      await tx.wallet.update({
        where: { user_id_currency: { user_id, currency: curr } },
        data:  { balance: { decrement: amount } },
      });

      // Create withdrawal record
      const withdrawal = await tx.externalWithdrawal.create({
        data: { user_id, currency: curr, address: address.trim(), amount, status: "processing" },
      });

      // Record transaction
      await tx.transaction.create({
        data: {
          user_id,
          type:     "withdraw",
          currency: curr,
          amount:   -amount,
          status:   "completed",
          ref_id:   withdrawal.id,
        },
      });

      return withdrawal;
    });

    return res.status(201).json({
      message: "Withdrawal initiated",
      withdrawal: result,
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error("withdrawToExternal error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /transfers/withdrawals ────────────────────────────────────────────────
const getWithdrawals = async (req, res) => {
  try {
    const { user_id } = req.query;
    const where = user_id ? { user_id: parseInt(user_id) } : {};

    const withdrawals = await prisma.externalWithdrawal.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { created_at: "desc" },
    });

    return res.json({ total: withdrawals.length, withdrawals });
  } catch (err) {
    console.error("getWithdrawals error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /users/:userId/transactions ──────────────────────────────────────────
const getTransactionHistory = async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) return res.status(400).json({ error: "Invalid user ID" });

    const transactions = await prisma.transaction.findMany({
      where:   { user_id: userId },
      orderBy: { created_at: "desc" },
    });

    return res.json({ total: transactions.length, transactions });
  } catch (err) {
    console.error("getTransactionHistory error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
  transferCrypto,
  getAllTransfers,
  withdrawToExternal,
  getWithdrawals,
  getTransactionHistory,
};
