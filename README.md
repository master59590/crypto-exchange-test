# 🪙 Crypto Exchange Backend

ระบบตัวกลางแลกเปลี่ยน Cryptocurrency แบบ P2P สร้างด้วย Node.js, Express.js, Prisma ORM และ SQLite
ผู้ใช้สามารถซื้อ-ขาย Crypto ด้วย Fiat, โอนเหรียญหากันในระบบ และโอนออกไปยัง Address ภายนอกได้

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express.js |
| ORM | Prisma |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Auth | JWT + bcryptjs |
| Dev server | Nodemon |

---

## 📐 ER Diagram

![ER Diagram](./ErdCryptoExchangeEX.png)

### ความสัมพันธ์ระหว่าง Models

| Relationship | ประเภท | คำอธิบาย |
|---|---|---|
| User → Wallet | One-to-Many | 1 user มีหลาย wallet (BTC, ETH, THB, ...) |
| User → Order | One-to-Many | 1 user สร้างได้หลาย order |
| Order → Trade | Many-to-Many (via Trade) | 1 buy order match กับ sell order กลายเป็น trade |
| User → Transaction | One-to-Many | ทุก action บันทึกเป็น transaction |
| User → Transfer | One-to-Many (sender/receiver) | โอนระหว่าง users ในระบบ |
| User → ExternalWithdrawal | One-to-Many | โอนออกนอกระบบ |

---

## 🗂 Project Structure

```
crypto-exchange-backend/
├── app.js                        # Express app entry point
├── package.json
├── .env.example
│
├── lib/
│   └── prisma.js                 # Prisma client singleton
│
├── prisma/
│   ├── schema.prisma             # DB models & relationships
│   └── seed.js                   # Seed 3 users + wallets + orders
│
├── controllers/
│   ├── userController.js         # Register, login, profile
│   ├── walletController.js       # Balances, deposits
│   ├── orderController.js        # Create, match, cancel orders
│   ├── tradeController.js        # Trade history
│   └── transferController.js     # P2P transfer, external withdrawal
│
└── routes/
    ├── userRoutes.js
    ├── walletRoutes.js
    ├── orderRoutes.js
    └── transferRoutes.js
```

---

## ⚙️ Setup Instructions

### 1. Clone and Install

```bash
git clone <repo-url>
cd crypto-exchange-backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

ไฟล์ `.env` ตั้งค่าเริ่มต้นเป็น SQLite ใช้ได้เลยโดยไม่ต้องแก้ไข:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="crypto_exchange_jwt_secret_2024"
PORT=3000
```

### 3. Run Migrations

```bash
npx prisma migrate dev --name init
```

### 4. Seed Sample Data

```bash
node prisma/seed.js
```

ข้อมูลที่ถูก seed:
- **3 users**: `alice@example.com`, `bob@example.com`, `charlie@example.com`
- **Wallets** สำหรับทุก currency (BTC, ETH, XRP, DOGE, THB, USD) ให้ทุก user
- **5 sample orders** (buy/sell orders สำหรับ BTC และ ETH)

> **Password สำหรับทุก user:** `password123`

### 5. Start Development Server

```bash
npm run dev
```

Server รันที่ **http://localhost:3000**

### 6. (Optional) Prisma Studio — ดูข้อมูลใน Database แบบ GUI

```bash
npx prisma studio
```

เปิด browser ที่ `http://localhost:5555`

---

## 🌐 API Reference

### Health Check

```
GET /
```

---

### 👤 Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/users` | Register a new user |
| `POST` | `/users/login` | Login and receive JWT |
| `GET` | `/users` | List all users |
| `GET` | `/users/:id` | Get user + wallets + recent orders |
| `PUT` | `/users/:id` | Update user name |
| `GET` | `/users/:userId/transactions` | Full transaction history |

**Register:**
```json
POST /users
{
  "name": "Alice Johnson",
  "email": "alice@example.com",
  "password": "password123"
}
```

**Login:**
```json
POST /users/login
{
  "email": "alice@example.com",
  "password": "password123"
}
```

---

### 💰 Wallets

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/wallets/:userId` | All wallets for a user |
| `GET` | `/wallets/:userId/:currency` | Single wallet balance |
| `POST` | `/wallets/deposit` | Deposit funds |

**Deposit:**
```json
POST /wallets/deposit
{
  "user_id": 1,
  "currency": "BTC",
  "amount": 0.5
}
```

---

### 📋 Orders

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/orders` | Create order (auto-matched) |
| `GET` | `/orders` | List orders (filterable) |
| `GET` | `/orders/:id` | Single order + trades |
| `DELETE` | `/orders/:id` | Cancel open order |
| `GET` | `/orders/trades` | All trades |
| `GET` | `/orders/trades/:id` | Single trade |

**Create a Buy Order:**
```json
POST /orders
{
  "user_id": 1,
  "type": "buy",
  "crypto_currency": "BTC",
  "fiat_currency": "THB",
  "price": 2800000,
  "amount": 0.1
}
```

**Create a Sell Order:**
```json
POST /orders
{
  "user_id": 2,
  "type": "sell",
  "crypto_currency": "BTC",
  "fiat_currency": "THB",
  "price": 2800000,
  "amount": 0.05
}
```

**Filter Orders:**
```
GET /orders?status=open&type=buy&crypto_currency=BTC&user_id=1
```

---

### 🔄 Transfers & Withdrawals

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/transfers` | Transfer crypto to another user |
| `GET` | `/transfers` | List transfers (`?user_id=1`) |
| `POST` | `/transfers/withdraw` | Withdraw crypto to external address |
| `GET` | `/transfers/withdrawals` | List withdrawals (`?user_id=1`) |

**P2P Transfer (โอนในระบบ):**
```json
POST /transfers
{
  "from_user_id": 1,
  "to_user_id": 2,
  "currency": "BTC",
  "amount": 0.01
}
```

**External Withdrawal (โอนออกนอกระบบ):**
```json
POST /transfers/withdraw
{
  "user_id": 1,
  "currency": "BTC",
  "address": "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
  "amount": 0.005
}
```

---

## 🔗 Supported Assets

| Type | Values |
|------|--------|
| Crypto | `BTC`, `ETH`, `XRP`, `DOGE` |
| Fiat | `THB`, `USD` |

---

## 🧩 Key Features

- **Auto Order Matching Engine** — เมื่อสร้าง order ใหม่ ระบบจะค้นหา order ฝั่งตรงข้ามที่ราคาตรงกันโดยใช้ price-time priority แล้วสร้าง Trade อัตโนมัติ
- **Atomic Wallet Settlement** — Buyer ได้รับ crypto / Seller ได้รับ fiat ภายใน Prisma transaction เดียวกัน ป้องกัน race condition
- **Full Transaction Ledger** — ทุก action (deposit, withdraw, transfer, trade) ถูกบันทึกใน `transactions` table
- **Internal Transfer** — โอน crypto ระหว่าง user ในระบบ พร้อม balance check
- **External Withdrawal** — จำลองการโอน crypto ออกไปยัง blockchain address ภายนอก

---

## 📦 Model Relationships (Prisma)

```
User ──< Wallet              (one-to-many)
User ──< Order               (one-to-many)
Order >──< Order via Trade   (many-to-many: buy_order ↔ sell_order)
User ──< Transaction         (one-to-many)
User ──< Transfer            (one-to-many: as sender)
User ──< Transfer            (one-to-many: as receiver)
User ──< ExternalWithdrawal  (one-to-many)
```
