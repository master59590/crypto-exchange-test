const prisma = require("../lib/prisma");

// ── GET /wallets/:userId ──────────────────────────────────────────────────────
const getWalletsByUser = async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) return res.status(400).json({ error: "Invalid user ID" });

    // Check user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    const wallets = await prisma.wallet.findMany({
      where: { user_id: userId },
      orderBy: { currency: "asc" },
    });

    return res.json({ user, wallets });
  } catch (err) {
    console.error("getWalletsByUser error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /wallets/:userId/:currency ────────────────────────────────────────────
const getWalletByCurrency = async (req, res) => {
  try {
    const userId   = parseInt(req.params.userId);
    const currency = req.params.currency.toUpperCase();

    if (isNaN(userId)) return res.status(400).json({ error: "Invalid user ID" });

    const wallet = await prisma.wallet.findUnique({
      where: { user_id_currency: { user_id: userId, currency } },
    });

    if (!wallet) return res.status(404).json({ error: "Wallet not found" });

    return res.json({ wallet });
  } catch (err) {
    console.error("getWalletByCurrency error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── POST /wallets/deposit ─────────────────────────────────────────────────────
// Simulate depositing funds into a user's wallet
const depositToWallet = async (req, res) => {
  try {
    const { user_id, currency, amount } = req.body;

    if (!user_id || !currency || !amount) {
      return res.status(400).json({ error: "user_id, currency and amount are required" });
    }
    if (amount <= 0) return res.status(400).json({ error: "amount must be positive" });

    const curr = currency.toUpperCase();

    const result = await prisma.$transaction(async (tx) => {
      // Upsert wallet (create if it does not exist)
      const wallet = await tx.wallet.upsert({
        where: { user_id_currency: { user_id, currency: curr } },
        create: { user_id, currency: curr, balance: amount },
        update: { balance: { increment: amount } },
      });

      // Record transaction
      const transaction = await tx.transaction.create({
        data: {
          user_id,
          type: "deposit",
          currency: curr,
          amount,
          status: "completed",
        },
      });

      return { wallet, transaction };
    });

    return res.status(201).json({
      message: "Deposit successful",
      wallet: result.wallet,
      transaction: result.transaction,
    });
  } catch (err) {
    if (err.code === "P2003") return res.status(404).json({ error: "User not found" });
    console.error("depositToWallet error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { getWalletsByUser, getWalletByCurrency, depositToWallet };
