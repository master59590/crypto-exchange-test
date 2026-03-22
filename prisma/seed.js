const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ── Clean up ──────────────────────────────────────────────────────────────
  await prisma.trade.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.transfer.deleteMany();
  await prisma.externalWithdrawal.deleteMany();
  await prisma.order.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.user.deleteMany();

  // ── Users ─────────────────────────────────────────────────────────────────
  const hashedPassword = await bcrypt.hash("password123", 10);

  const alice = await prisma.user.create({
    data: {
      name: "Alice Johnson",
      email: "alice@example.com",
      password: hashedPassword,
    },
  });

  const bob = await prisma.user.create({
    data: {
      name: "Bob Smith",
      email: "bob@example.com",
      password: hashedPassword,
    },
  });

  const charlie = await prisma.user.create({
    data: {
      name: "Charlie Brown",
      email: "charlie@example.com",
      password: hashedPassword,
    },
  });

  console.log("✅ Created 3 users");

  // ── Wallets ───────────────────────────────────────────────────────────────
  const walletData = [];
  const currencies = ["BTC", "ETH", "XRP", "DOGE", "THB", "USD"];
  const users = [alice, bob, charlie];

  const initialBalances = {
    BTC: [0.5, 1.2, 0.3],
    ETH: [5.0, 2.5, 8.0],
    XRP: [1000, 500, 2000],
    DOGE: [10000, 5000, 8000],
    THB: [50000, 30000, 100000],
    USD: [1500, 800, 3000],
  };

  for (const currency of currencies) {
    for (let i = 0; i < users.length; i++) {
      walletData.push({
        user_id: users[i].id,
        currency,
        balance: initialBalances[currency][i],
      });
    }
  }

  await prisma.wallet.createMany({ data: walletData });
  console.log("✅ Created wallets for all users (BTC, ETH, XRP, DOGE, THB, USD)");

  // ── Orders ────────────────────────────────────────────────────────────────
  const orders = [
    // Alice places a BUY order for BTC
    {
      user_id: alice.id,
      type: "buy",
      crypto_currency: "BTC",
      fiat_currency: "THB",
      price: 2800000,
      amount: 0.1,
      status: "open",
    },
    // Bob places a SELL order for BTC
    {
      user_id: bob.id,
      type: "sell",
      crypto_currency: "BTC",
      fiat_currency: "THB",
      price: 2800000,
      amount: 0.05,
      status: "open",
    },
    // Charlie places a BUY order for ETH
    {
      user_id: charlie.id,
      type: "buy",
      crypto_currency: "ETH",
      fiat_currency: "USD",
      price: 3200,
      amount: 0.5,
      status: "open",
    },
    // Alice places a SELL order for ETH (already filled)
    {
      user_id: alice.id,
      type: "sell",
      crypto_currency: "ETH",
      fiat_currency: "USD",
      price: 3150,
      amount: 1.0,
      filled_amount: 1.0,
      status: "filled",
    },
    // Bob places a BUY order for DOGE
    {
      user_id: bob.id,
      type: "buy",
      crypto_currency: "DOGE",
      fiat_currency: "THB",
      price: 12,
      amount: 500,
      status: "open",
    },
  ];

  await prisma.order.createMany({ data: orders });
  console.log("✅ Created 5 sample orders");

  // ── Transactions ──────────────────────────────────────────────────────────
  await prisma.transaction.createMany({
    data: [
      { user_id: alice.id, type: "deposit", currency: "BTC", amount: 0.5, status: "completed" },
      { user_id: bob.id,   type: "deposit", currency: "ETH", amount: 2.5, status: "completed" },
      { user_id: charlie.id, type: "deposit", currency: "THB", amount: 100000, status: "completed" },
    ],
  });
  console.log("✅ Created sample transactions");

  console.log("\n🎉 Seed complete!");
  console.log("────────────────────────────────────────");
  console.log("Users:    alice@example.com / bob@example.com / charlie@example.com");
  console.log("Password: password123");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
