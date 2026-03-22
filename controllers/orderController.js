const prisma = require("../lib/prisma");

const VALID_CRYPTO  = ["BTC", "ETH", "XRP", "DOGE"];
const VALID_FIAT    = ["THB", "USD"];
const VALID_TYPES   = ["buy", "sell"];

// ── POST /orders ──────────────────────────────────────────────────────────────
const createOrder = async (req, res) => {
  try {
    const { user_id, type, crypto_currency, fiat_currency, price, amount } = req.body;

    // ── Validation ────────────────────────────────────────────────────────────
    if (!user_id || !type || !crypto_currency || !fiat_currency || !price || !amount) {
      return res.status(400).json({
        error: "user_id, type, crypto_currency, fiat_currency, price and amount are required",
      });
    }
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(", ")}` });
    }
    if (!VALID_CRYPTO.includes(crypto_currency.toUpperCase())) {
      return res.status(400).json({ error: `crypto_currency must be one of: ${VALID_CRYPTO.join(", ")}` });
    }
    if (!VALID_FIAT.includes(fiat_currency.toUpperCase())) {
      return res.status(400).json({ error: `fiat_currency must be one of: ${VALID_FIAT.join(", ")}` });
    }
    if (price <= 0 || amount <= 0) {
      return res.status(400).json({ error: "price and amount must be positive" });
    }

    const crypto = crypto_currency.toUpperCase();
    const fiat   = fiat_currency.toUpperCase();

    // ── Check user exists ─────────────────────────────────────────────────────
    const user = await prisma.user.findUnique({ where: { id: user_id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    // ── Check wallet balance ──────────────────────────────────────────────────
    if (type === "sell") {
      const wallet = await prisma.wallet.findUnique({
        where: { user_id_currency: { user_id, currency: crypto } },
      });
      if (!wallet || Number(wallet.balance) < amount) {
        return res.status(400).json({ error: "Insufficient crypto balance to place sell order" });
      }
    } else {
      // buy order – check fiat balance
      const totalCost = price * amount;
      const wallet = await prisma.wallet.findUnique({
        where: { user_id_currency: { user_id, currency: fiat } },
      });
      if (!wallet || Number(wallet.balance) < totalCost) {
        return res.status(400).json({
          error: `Insufficient ${fiat} balance. Required: ${totalCost}, Available: ${wallet ? wallet.balance : 0}`,
        });
      }
    }

    // ── Create order ──────────────────────────────────────────────────────────
    const order = await prisma.order.create({
      data: {
        user_id,
        type,
        crypto_currency: crypto,
        fiat_currency:   fiat,
        price,
        amount,
        status: "open",
      },
    });

    // ── Attempt order matching ────────────────────────────────────────────────
    const matchResult = await matchOrders(order);

    return res.status(201).json({
      message: "Order placed successfully",
      order,
      match: matchResult,
    });
  } catch (err) {
    console.error("createOrder error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── Internal: match a newly created order against existing opposite orders ────
async function matchOrders(newOrder) {
  const trades = [];
  let remainingAmount = Number(newOrder.amount);

  // Determine which side we're looking for
  const oppositeType = newOrder.type === "buy" ? "sell" : "buy";

  // For buy orders: find sell orders with price <= buy price (best sell = lowest price first)
  // For sell orders: find buy orders with price >= sell price (best buy = highest price first)
  const priceFilter =
    newOrder.type === "buy"
      ? { lte: newOrder.price }
      : { gte: newOrder.price };

  const priceOrder = newOrder.type === "buy" ? "asc" : "desc";

  const matchingOrders = await prisma.order.findMany({
    where: {
      type:            oppositeType,
      crypto_currency: newOrder.crypto_currency,
      fiat_currency:   newOrder.fiat_currency,
      status:          { in: ["open", "partially_filled"] },
      price:           priceFilter,
      id:              { not: newOrder.id },
    },
    orderBy: [{ price: priceOrder }, { created_at: "asc" }],
  });

  for (const matchOrder of matchingOrders) {
    if (remainingAmount <= 0) break;

    const matchAvailable = Number(matchOrder.amount) - Number(matchOrder.filled_amount);
    const tradeAmount    = Math.min(remainingAmount, matchAvailable);
    const tradePrice     = Number(matchOrder.price); // price of the resting order

    await prisma.$transaction(async (tx) => {
      const buyOrderId  = newOrder.type === "buy" ? newOrder.id : matchOrder.id;
      const sellOrderId = newOrder.type === "sell" ? newOrder.id : matchOrder.id;
      const buyUserId   = newOrder.type === "buy" ? newOrder.user_id : matchOrder.user_id;
      const sellUserId  = newOrder.type === "sell" ? newOrder.user_id : matchOrder.user_id;

      // ── Create Trade ───────────────────────────────────────────────────────
      const trade = await tx.trade.create({
        data: { buy_order_id: buyOrderId, sell_order_id: sellOrderId, amount: tradeAmount, price: tradePrice },
      });

      // ── Update Orders ──────────────────────────────────────────────────────
      const newFilledAmount = Number(newOrder.filled_amount ?? 0) + tradeAmount;
      const newOrderStatus  =
        newFilledAmount >= Number(newOrder.amount) ? "filled" : "partially_filled";

      await tx.order.update({
        where: { id: newOrder.id },
        data:  { filled_amount: newFilledAmount, status: newOrderStatus },
      });

      const matchFilledAmount = Number(matchOrder.filled_amount) + tradeAmount;
      const matchOrderStatus  =
        matchFilledAmount >= Number(matchOrder.amount) ? "filled" : "partially_filled";

      await tx.order.update({
        where: { id: matchOrder.id },
        data:  { filled_amount: matchFilledAmount, status: matchOrderStatus },
      });

      // ── Settle Wallets ─────────────────────────────────────────────────────
      const fiatAmount = tradeAmount * tradePrice;

      // Buyer: +crypto, -fiat
      await tx.wallet.update({
        where: { user_id_currency: { user_id: buyUserId, currency: newOrder.crypto_currency } },
        data:  { balance: { increment: tradeAmount } },
      });
      await tx.wallet.update({
        where: { user_id_currency: { user_id: buyUserId, currency: newOrder.fiat_currency } },
        data:  { balance: { decrement: fiatAmount } },
      });

      // Seller: -crypto, +fiat
      await tx.wallet.update({
        where: { user_id_currency: { user_id: sellUserId, currency: newOrder.crypto_currency } },
        data:  { balance: { decrement: tradeAmount } },
      });
      await tx.wallet.update({
        where: { user_id_currency: { user_id: sellUserId, currency: newOrder.fiat_currency } },
        data:  { balance: { increment: fiatAmount } },
      });

      // ── Record Transactions ───────────────────────────────────────────────
      await tx.transaction.createMany({
        data: [
          { user_id: buyUserId,  type: "trade", currency: newOrder.crypto_currency, amount: tradeAmount,  status: "completed", ref_id: trade.id },
          { user_id: sellUserId, type: "trade", currency: newOrder.crypto_currency, amount: tradeAmount,  status: "completed", ref_id: trade.id },
          { user_id: buyUserId,  type: "trade", currency: newOrder.fiat_currency,   amount: -fiatAmount,  status: "completed", ref_id: trade.id },
          { user_id: sellUserId, type: "trade", currency: newOrder.fiat_currency,   amount: fiatAmount,   status: "completed", ref_id: trade.id },
        ],
      });

      trades.push(trade);
    });

    remainingAmount -= tradeAmount;
    newOrder.filled_amount = (Number(newOrder.filled_amount ?? 0) + tradeAmount).toString();
  }

  return trades.length > 0 ? { matched: true, trades } : { matched: false };
}

// ── GET /orders ───────────────────────────────────────────────────────────────
const getAllOrders = async (req, res) => {
  try {
    const { status, type, crypto_currency, user_id } = req.query;

    const where = {};
    if (status)          where.status          = status;
    if (type)            where.type            = type;
    if (crypto_currency) where.crypto_currency = crypto_currency.toUpperCase();
    if (user_id)         where.user_id         = parseInt(user_id);

    const orders = await prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { created_at: "desc" },
    });

    return res.json({ total: orders.length, orders });
  } catch (err) {
    console.error("getAllOrders error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /orders/:id ───────────────────────────────────────────────────────────
const getOrderById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid order ID" });

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user:      { select: { id: true, name: true, email: true } },
        buyTrades:  true,
        sellTrades: true,
      },
    });

    if (!order) return res.status(404).json({ error: "Order not found" });
    return res.json({ order });
  } catch (err) {
    console.error("getOrderById error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── DELETE /orders/:id  (cancel) ──────────────────────────────────────────────
const cancelOrder = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid order ID" });

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) return res.status(404).json({ error: "Order not found" });
    if (order.status === "filled") {
      return res.status(400).json({ error: "Cannot cancel a fully filled order" });
    }
    if (order.status === "cancelled") {
      return res.status(400).json({ error: "Order is already cancelled" });
    }

    const updated = await prisma.order.update({
      where: { id },
      data:  { status: "cancelled" },
    });

    return res.json({ message: "Order cancelled", order: updated });
  } catch (err) {
    console.error("cancelOrder error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { createOrder, getAllOrders, getOrderById, cancelOrder };
