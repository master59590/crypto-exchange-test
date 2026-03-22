const express = require("express");
const router  = express.Router();
const {
  registerUser,
  loginUser,
  getAllUsers,
  getUserById,
  updateUser,
} = require("../controllers/userController");
const { getTransactionHistory } = require("../controllers/transferController");

// POST /users           – Register a new user
router.post("/", registerUser);

// POST /users/login     – Login
router.post("/login", loginUser);

// GET  /users           – List all users
router.get("/", getAllUsers);

// GET  /users/:id       – Get single user with wallets & recent orders
router.get("/:id", getUserById);

// PUT  /users/:id       – Update user name
router.put("/:id", updateUser);

// GET  /users/:userId/transactions  – Transaction history
router.get("/:userId/transactions", getTransactionHistory);

module.exports = router;
