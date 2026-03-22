const prisma = require("../lib/prisma");

// ── GET /trades ───────────────────────────────────────────────────────────────
const getAllTrades = async (req, res) => {
  try {
    const { crypto_currency } = req.query;

    const where = {};
    if (crypto_currency) {
      where.buyOrder = { crypto_currency: crypto_currency.toUpperCase() };
    }

    const trades = await prisma.trade.findMany({
      where,
      include: {
        buyOrder:  { include: { user: { select: { id: true, name: true } } } },
        sellOrder: { include: { user: { select: { id: true, name: true } } } },
      },
      orderBy: { created_at: "desc" },
    });

    return res.json({ total: trades.length, trades });
  } catch (err) {
    console.error("getAllTrades error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /trades/:id ───────────────────────────────────────────────────────────
const getTradeById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid trade ID" });

    const trade = await prisma.trade.findUnique({
      where: { id },
      include: {
        buyOrder:  { include: { user: { select: { id: true, name: true, email: true } } } },
        sellOrder: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
    });

    if (!trade) return res.status(404).json({ error: "Trade not found" });
    return res.json({ trade });
  } catch (err) {
    console.error("getTradeById error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { getAllTrades, getTradeById };
