const express = require("express");
const router  = express.Router();
const {
  transferCrypto,
  getAllTransfers,
  withdrawToExternal,
  getWithdrawals,
} = require("../controllers/transferController");

// POST /transfers            – Transfer crypto between users
router.post("/", transferCrypto);

// GET  /transfers            – List all transfers  (?user_id=1)
router.get("/", getAllTransfers);

// POST /transfers/withdraw   – Withdraw crypto to external address
router.post("/withdraw", withdrawToExternal);

// GET  /transfers/withdrawals – List all external withdrawals  (?user_id=1)
router.get("/withdrawals", getWithdrawals);

module.exports = router;
