const express = require("express");
const router  = express.Router();
const {
  getWalletsByUser,
  getWalletByCurrency,
  depositToWallet,
} = require("../controllers/walletController");

// GET  /wallets/:userId               – All wallets for a user
router.get("/:userId", getWalletsByUser);

// GET  /wallets/:userId/:currency     – Single currency wallet
router.get("/:userId/:currency", getWalletByCurrency);

// POST /wallets/deposit               – Deposit funds into a wallet
router.post("/deposit", depositToWallet);

module.exports = router;
