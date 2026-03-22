const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const prisma  = require("../lib/prisma");

const SUPPORTED_CURRENCIES = ["BTC", "ETH", "XRP", "DOGE", "THB", "USD"];

// ── POST /users  (Register) ────────────────────────────────────────────────────
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "name, email and password are required" });
    }

    // Check duplicate email
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user + wallets in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { name, email, password: hashedPassword },
      });

      // Auto-create wallets for every supported currency
      await tx.wallet.createMany({
        data: SUPPORTED_CURRENCIES.map((currency) => ({
          user_id: newUser.id,
          currency,
          balance: 0,
        })),
      });

      return newUser;
    });

    const { password: _, ...safeUser } = user;
    return res.status(201).json({
      message: "User registered successfully",
      user: safeUser,
    });
  } catch (err) {
    console.error("registerUser error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── POST /users/login ─────────────────────────────────────────────────────────
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "24h" }
    );

    const { password: _, ...safeUser } = user;
    return res.json({ message: "Login successful", token, user: safeUser });
  } catch (err) {
    console.error("loginUser error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /users ────────────────────────────────────────────────────────────────
const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        created_at: true,
        _count: { select: { wallets: true, orders: true } },
      },
      orderBy: { created_at: "desc" },
    });
    return res.json({ users });
  } catch (err) {
    console.error("getAllUsers error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── GET /users/:id ────────────────────────────────────────────────────────────
const getUserById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid user ID" });

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        created_at: true,
        wallets: true,
        orders: { orderBy: { created_at: "desc" }, take: 10 },
      },
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    return res.json({ user });
  } catch (err) {
    console.error("getUserById error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ── PUT /users/:id ────────────────────────────────────────────────────────────
const updateUser = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid user ID" });

    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });

    const user = await prisma.user.update({
      where: { id },
      data: { name },
      select: { id: true, name: true, email: true, created_at: true },
    });

    return res.json({ message: "User updated", user });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "User not found" });
    console.error("updateUser error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { registerUser, loginUser, getAllUsers, getUserById, updateUser };
