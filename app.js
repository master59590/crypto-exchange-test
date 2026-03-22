require("dotenv").config();
const express = require("express");
const cors = require("cors");

const userRoutes    = require("./routes/userRoutes");
const walletRoutes  = require("./routes/walletRoutes");
const orderRoutes   = require("./routes/orderRoutes");
const transferRoutes = require("./routes/transferRoutes");

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    message: "🚀 Crypto Exchange API is running",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/users",    userRoutes);
app.use("/wallets",  walletRoutes);
app.use("/orders",   orderRoutes);
app.use("/transfers", transferRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error", details: err.message });
});

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});

module.exports = app;
