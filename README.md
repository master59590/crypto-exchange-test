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
| Database | SQLite (พร้อมใช้อัตโนมัติ ไม่ต้องตั้งค่า) |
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
| User → Transaction | One-to-Many | ทุก action บันทึกเป็น transaction เพื่อตรวจสอบย้อนหลัง |
| User → Transfer | One-to-Many | โอนระหว่าง users ในระบบ |
| User → ExternalWithdrawal | One-to-Many | โอนออกนอกระบบ |

---

## ⚙️ Setup Instructions

### 1. Clone และติดตั้ง Dependencies

```bash
git clone https://github.com/master59590/crypto-exchange-test.git
cd crypto-exchange-test
npm install
```

### 2. ตั้งค่า Environment Variables

```bash
cp .env.example .env
```
*หมายเหตุ: .env ตั้งค่าให้ใช้ SQLite (`file:./dev.db`) อยู่แล้ว สามารถรันต่อได้ทันที*

### 3. เตรียม Database และข้อมูลทดสอบ (Setup SQLite)

```bash
# สร้าง Table และ Schema
npx prisma migrate dev --name init

# ใส่ข้อมูลตัวอย่าง (3 Users, Wallets, และ Orders)
npm run seed
```

### 4. รัน Server

```bash
npm run dev
```
Server จะรันที่ **http://localhost:3000**

---

## 🔍 วิธีการทดสอบ API

### 🚀 วิธีที่ 1: ใช้ Postman (แนะนำ)
ผมได้แนบไฟล์ **Postman Collection** ไว้ในโปรเจกต์เพื่อให้ทดสอบได้ทันที:
1. เปิด Postman
2. กด **Import** → เลือกไฟล์ `crypto-exchange.postman_collection.json`
3. คุณจะเห็นโฟลเดอร์แยกตามฟีเจอร์ เช่น Users, Wallets, Orders, Transfers
4. **Login** ด้วย `alice@example.com` / `password123` ระบบจะเซฟ JWT Token ให้ใช้ต่ออัตโนมัติ

### 💾 วิธีที่ 2: ดูข้อมูลผ่าน Prisma Studio (GUI)
หากต้องการดูข้อมูลในแต่ละตารางแบบตาราง Excel หรือแก้ไขข้อมูลสดๆ:
```bash
npx prisma studio
```
แล้วเปิด browser ที่ `http://localhost:5555`

---

## 🧩 จุดเด่นของระบบ (Key Logic)

- **Atomic Order Matching**: เมื่อมี order ใหม่ ระบบจะใช้ `Prisma Transaction` เพื่อดึง order ฝั่งตรงข้ามมา match และทำการแลกเปลี่ยนเงิน/เหรียญในกระเป๋าของทั้งสองฝ่ายพร้อมกัน ป้องกันการเกิด Race Condition หรือเงินหาย
- **Price-Time Priority**: ระบบ Matching เรียงลำดับตามดีที่สุด (ราคาถูกที่สุดสำหรับฝั่งซื้อ / แพงที่สุดสำหรับฝั่งขาย) และใครมาก่อนได้ก่อน
- **Full Ledger Logging**: ทุกการเคลื่อนไหวของยอดเงินใน Wallet จะต้องถูกบันทึกในตาราง `Transaction` เสมอ เพื่อประวัติที่ถูกต้องและตรวจสอบความสมดุลของระบบได้
- **Comprehensive Error Handling**: มีการเช็คยอดเงินคงเหลือ (Balance Validation) ทั้งฝั่ง Crypto และ Fiat ก่อนจะยอมให้ตั้ง Order หรือโอนเงิน

---

## 📦 Model Relationships (Summary)

```
User ──< Wallet              (1:N)
User ──< Order               (1:N)
Order >──< Order via Trade   (N:M - matching bridge)
User ──< Transaction         (1:N)
User ──< Transfer            (1:N - as sender/receiver)
User ──< ExternalWithdrawal  (1:N)
```

---

## 🌐 API Endpoints หลัก

- `POST /users` - สมัครสมาชิก (สร้าง Wallet เริ่มต้นให้อัตโนมัติทุกสกุล)
- `POST /users/login` - เข้าสู่ระบบรับ JWT
- `GET /wallets/:userId` - ดูยอดเงินทั้งหมด
- `POST /orders` - ตั้งซื้อ/ขาย (ระบบจะพยายาม Match ทันทีหากมีคู่ที่เหมาะสม)
- `POST /transfers` - โอนเหรียญระหว่าง User ในระบบ
- `POST /transfers/withdraw` - ถอนเหรียญออกข้างนอก (External)
