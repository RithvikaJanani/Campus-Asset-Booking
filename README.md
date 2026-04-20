# 🏛️ Decentralized Campus Asset Booking System

A full-stack Web3 application that lets a campus admin register users and bookable resources (labs, halls, equipment), while users can reserve time slots, pay in ETH, and receive automatic refunds on cancellation — all enforced on-chain.

---

## 📁 Project Structure

```
campus-booking/
│
├── contracts/
│   └── CampusBooking.sol         ← Solidity smart contract
│
├── scripts/
│   └── deploy.js                 ← Hardhat deployment + seeding script
│
├── test/
│   └── CampusBooking.test.js     ← Hardhat/Chai test suite (18 tests)
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   └── src/
│       ├── hooks/
│       │   └── useWallet.js      ← MetaMask connection hook
│       ├── pages/
│       │   ├── ConnectWallet.js  ← Landing / connect page
│       │   ├── AssetList.js      ← Browse bookable assets
│       │   ├── BookingForm.js    ← Book a time slot
│       │   ├── Dashboard.js      ← View & cancel your bookings
│       │   └── AdminPanel.js     ← Register users, add assets
│       ├── utils/
│       │   ├── contract.js       ← Ethers.js helpers
│       │   ├── deployment.json   ← Auto-filled by deploy.js
│       │   └── CampusBookingABI.json ← Auto-filled by deploy.js
│       ├── components/
│       │   └── Navbar.js
│       ├── App.js
│       ├── App.css
│       └── index.js
│
├── hardhat.config.js
├── package.json
└── README.md
```

---

## ⚙️ Prerequisites

Make sure the following are installed:

| Tool | Version | Install |
|------|---------|---------|
| Node.js | ≥ 18.x | https://nodejs.org |
| npm | ≥ 9.x | Comes with Node.js |
| MetaMask | Latest | https://metamask.io |

---

## 🚀 Step-by-Step Setup

### Step 1 — Clone and install root dependencies

```bash
# From the project root (campus-booking/)
npm install
```

This installs Hardhat + test tooling.

---

### Step 2 — Compile the smart contract

```bash
npx hardhat compile
```

Expected output:
```
Compiled 1 Solidity file successfully
```

The ABI and bytecode will appear in `artifacts/contracts/CampusBooking.sol/`.

---

### Step 3 — Run the tests

```bash
npx hardhat test
```

All 18 tests should pass, covering:
- Deployment & admin setup
- User registration (valid + rejected cases)
- Asset creation
- Successful bookings
- Rejected bookings (unregistered user, wrong ETH, overlaps, past time)
- Admin cancellation with 100% refund
- User cancellation: 100% refund (>24h before), 50% refund (<24h before)
- Double-cancel protection

---

### Step 4 — Start the local Hardhat node

Open a **new terminal** and run:

```bash
npx hardhat node
```

This starts a local Ethereum node at `http://127.0.0.1:8545` with 20 pre-funded accounts (10,000 ETH each).

Keep this terminal running.

You'll see output like:
```
Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

Account #1: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (10000 ETH)
Private Key: 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
...
```

---

### Step 5 — Deploy the contract

In a **second terminal** (leave the node running):

```bash
npx hardhat run scripts/deploy.js --network localhost
```

The deploy script will:
1. Deploy the `CampusBooking` contract
2. Register 2 sample users (Hardhat accounts #1 and #2)
3. Add 3 sample assets (Physics Lab, Conference Hall, 3D Printer)
4. Save the contract address to `frontend/src/utils/deployment.json`
5. Save the ABI to `frontend/src/utils/CampusBookingABI.json`

---

### Step 6 — Configure MetaMask

1. Open MetaMask → click the network dropdown → **Add Network**
2. Fill in:
   - **Network Name:** Hardhat Local
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** ETH
3. Import accounts using private keys from Step 4:
   - Account #0 → Admin (can register users, add assets, cancel any booking)
   - Account #1 → User 1 (pre-registered, can book)
   - Account #2 → User 2 (pre-registered, can book)
   - Account #3 → Stranger (NOT registered — useful to test rejection)

---

### Step 7 — Start the frontend

```bash
cd frontend
npm install
npm start
```

The app opens at **http://localhost:3000**

---

## 🧪 Manual Testing Guide

### Test 1 — Connect as Admin (Account #0)
- Connect MetaMask with Account #0
- You'll see the **Admin** badge + ⚙️ Admin tab in the navbar
- Go to Admin Panel → add a new asset or register a new user

### Test 2 — Book as Registered User (Account #1)
- Switch MetaMask to Account #1
- Go to **Assets** → click **Book Now** on any asset
- Pick a start time (must be in the future, on a whole hour)
- Pick an end time (must be a whole number of hours later)
- The cost is shown live → confirm in MetaMask
- Go to **My Bookings** to see it

### Test 3 — Attempt booking as Stranger (Account #3)
- Switch to Account #3
- You'll see **Unregistered** badge
- Clicking **Book Now** will show a rejection toast

### Test 4 — Cancel booking (>24h before start)
- Book a slot 2+ days in the future as Account #1
- Cancel it → 100% refund is returned immediately

### Test 5 — Cancel booking (<24h before start)
- Book a slot only a few hours away
- Cancel it → 50% refund

### Test 6 — Admin cancel
- Switch to Account #0 (Admin)
- Go to My Bookings (admin also sees own bookings)
- Cancel → 100% refund regardless of timing

---

## 📜 Smart Contract Summary

### Key Rules
| Rule | Detail |
|------|--------|
| Access control | Only admin-registered wallets can book |
| Payment | Exact ETH = hourlyRate × durationHours |
| Overlap | Rejected if new slot overlaps any active booking |
| Admin cancel | Always 100% refund |
| User cancel > 24h | 100% refund |
| User cancel < 24h | 50% refund |
| Cancelled slots | Immediately available for rebooking |

### Events Emitted
- `UserRegistered(address user)`
- `AssetAdded(uint256 assetId, string name, uint256 hourlyRate)`
- `BookingCreated(uint256 bookingId, uint256 assetId, address user, uint256 startTime, uint256 endTime, uint256 amountPaid)`
- `BookingCancelled(uint256 bookingId, address cancelledBy)`
- `RefundIssued(address to, uint256 amount)`

---

## 🛠️ Useful Commands

```bash
# Compile contracts
npx hardhat compile

# Run all tests
npx hardhat test

# Run tests with gas report
REPORT_GAS=true npx hardhat test

# Start local node
npx hardhat node

# Deploy locally
npx hardhat run scripts/deploy.js --network localhost

# Start frontend
cd frontend && npm start
```

---

## 🔐 Security Notes

- Only the **admin** (deployer) can register users or add assets
- All time comparisons use `block.timestamp` (on-chain)
- Refunds use `.call{value: ...}` (safe pattern)
- Direct ETH transfers to the contract are rejected via `receive()`

---

## 🧩 Tech Stack

| Layer | Technology |
|-------|-----------|
| Smart Contract | Solidity 0.8.19 |
| Development Framework | Hardhat 2.x |
| Testing | Chai + Hardhat Network Helpers |
| Frontend | React 18 |
| Web3 Library | Ethers.js v6 |
| Wallet | MetaMask |
| Notifications | react-hot-toast |
| Fonts | Space Mono + DM Sans |
