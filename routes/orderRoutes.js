const express = require("express");
const router  = express.Router();
const {
  createOrder,
  getAllOrders,
  getOrderById,
  cancelOrder,
} = require("../controllers/orderController");
const { getAllTrades, getTradeById } = require("../controllers/tradeController");

// POST /orders           – Create (and auto-match) a new order
router.post("/", createOrder);

// GET  /orders           – List all orders  (?status=open&type=buy&crypto_currency=BTC&user_id=1)
router.get("/", getAllOrders);

// GET  /orders/trades    – List all trades
router.get("/trades", getAllTrades);

// GET  /orders/trades/:id – Single trade
router.get("/trades/:id", getTradeById);

// GET  /orders/:id       – Single order with its trades
router.get("/:id", getOrderById);

// DELETE /orders/:id     – Cancel an open order
router.delete("/:id", cancelOrder);

module.exports = router;
