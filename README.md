# Personal Finance Tracker — V1

An **Android-first, offline personal finance tracker** built using Expo, React Native, TypeScript, and SQLite.

---

## 1. Design & Aesthetic Principles

Inspired by minimalist financial interfaces, the design features:
- **Refined Warm Palette:** Paper-tone light canvas (`#F5F6F3`), crisp surface containers (`#FFFFFF`), subtle dividers (`#E1E4DE`), with a restrained financial accent (`#564CE0`), mint emerald for income (`#156542`), and dark charcoal (`#171918`) for high-contrast primary actions.
- **Tabular Figures & Scannability:** All monetary figures use `font-variant-numeric: tabular-nums` for effortless vertical scanning. Tracked uppercase eyebrows provide clear context without visual noise.
- **Purposeful Geometry:** Distinctive rectangular and micro-curved containers with crisp borders, avoiding generic rounded bubble buttons.

---

## 2. Core Architecture & Financial Data Integrity

### Integer Paise Arithmetic
- To eliminate IEEE 754 floating-point rounding errors (e.g., `0.1 + 0.2 = 0.30000000000000004`), **all currency values are strictly stored and computed as 64-bit integer paise** (1 Rupee = 100 paise; e.g., ₹1,248.50 is stored as `124850`).

### Atomic Transfers
- Transfers between accounts deduct from the source account and credit the destination account within a single SQLite transaction (`db.withTransactionAsync`).
- **Transfers are strictly excluded from total income and total expenses**, guaranteeing accurate cash-flow metrics.

### Versioned SQLite Schema Migrations
- Managed via `PRAGMA user_version` and a versioned migration runner (`src/database/migrations.ts`):
  - `accounts`: ID, name, type, opening balance (paise), color tag, timestamps.
  - `categories`: ID, name, type (`income` | `expense`), icon, color, system default flag.
  - `transactions`: ID, type (`income` | `expense` | `transfer`), amount in paise, account IDs, category ID, date (`YYYY-MM-DD`), note, timestamps.
  - `settings`: Key-value store for PIN hash, salt, and storage preferences.

---

## 3. Implemented Features (V1)

- 🔒 **PIN-Protected Security:**
  - Zero-dependency SHA-256 with random 16-character salt for offline privacy.
  - Re-locks automatically on startup and when returning from background.
  - Change and manage PIN in Settings without biometrics or cloud dependencies.
- 💳 **Multiple Accounts with Opening Balances:**
  - Create, view, edit, and delete accounts (Bank, Cash, Savings, Credit, Investment).
  - Dynamic balance aggregation: `Opening Balance + Income - Expenses - Transfers Out + Transfers In`.
  - Protection preventing deletion of accounts with active transactions.
- 💸 **Income & Expense Transactions:**
  - Record, view, edit, and delete transactions with real-time validation.
  - Fast search, filter by account, category, type (`income`, `expense`, `transfer`), and date range.
- 🏷️ **Customizable Categories:**
  - Preloaded system categories with support for custom income/expense categories, custom icons, and color badges.
- 📊 **Dashboard & Cash Flow Visuals:**
  - Combined net worth card, 3-column month-to-date split summary (Income, Spent, Net).
  - Dynamic 14-day spending bar chart.
  - Recent transactions ledger with quick-action links.
- 📈 **Reports & PDF Generation:**
  - Spending statistics, savings rate percentage, category distribution breakdown.
  - One-tap PDF export using `expo-print` formatted with clean tables and typography.
- 💾 **Local Backup & Safe Restore:**
  - Standalone SQLite `.db` database dump with `PRAGMA integrity_check`.
  - Safe restore engine verifies the SQLite 3 magic header and schema integrity prior to replacement.
  - Android Storage Access Framework (SAF) integration exporting to:
    - `Documents/PersonalFinanceTracker/Reports/`
    - `Documents/PersonalFinanceTracker/Backups/`

---

## 4. Project Structure

```
src/
├── app/
│   ├── _layout.tsx               # Root stack, database init, PIN lock listener
│   ├── (drawer)/
│   │   ├── _layout.tsx           # Drawer navigation layout
│   │   ├── index.tsx             # Dashboard
│   │   ├── transactions.tsx      # Transaction history & ledger
│   │   ├── accounts.tsx          # Accounts portfolio
│   │   ├── categories.tsx        # Categories manager
│   │   ├── reports.tsx           # Reports & PDF generation
│   │   ├── backup.tsx            # Local backup & restore center
│   │   └── settings.tsx          # PIN security & financial engine details
│   └── modal/
│       ├── transaction.tsx       # Add / Edit Transaction modal
│       ├── account.tsx           # Add / Edit Account modal
│       ├── category.tsx          # Add / Edit Category modal
│       └── transaction-detail.tsx# Transaction details with delete confirmation
├── components/
│   ├── Header.tsx                # Distinctive top app bar
│   ├── MetricCard.tsx            # Net worth card & 3-column cash flow grid
│   ├── CashFlowChart.tsx         # Custom bar chart for daily spending
│   ├── TransactionRow.tsx        # Item row with category badge & tabular amount
│   ├── AccountCard.tsx           # Account balance summary card
│   ├── CustomDrawerContent.tsx   # Custom sidebar drawer
│   └── PinLockOverlay.tsx        # 4-digit numeric unlock keypad & setup overlay
├── constants/
│   ├── theme.ts                  # Design system tokens, colors, typography
│   └── categories.ts             # Default seed categories
├── database/
│   ├── db.ts                     # expo-sqlite connection & migration runner
│   ├── migrations.ts             # Version 1 schema and seed scripts
│   └── repositories/
│       ├── accountRepository.ts
│       ├── categoryRepository.ts
│       ├── transactionRepository.ts
│       └── settingsRepository.ts
├── services/
│   ├── storageService.ts         # Android SAF & local document directory
│   ├── pdfService.ts             # expo-print HTML statement generator
│   └── backupService.ts          # SQLite dump & safe integrity restore
├── types/
│   ├── account.ts
│   ├── category.ts
│   ├── transaction.ts
│   └── report.ts
└── utils/
    ├── currency.ts               # Integer paise conversion & formatting
    ├── date.ts                   # Date ranges & display helpers
    └── pin.ts                    # SHA-256 + salt security helpers
```

---

## 5. Setup & Running Instructions

### Prerequisites
- Node.js (v20+ or v22 LTS recommended)
- npm or yarn

### Installation
```bash
npm install
```

### Run Locally on Android
```bash
npx expo run:android
# or to start Metro bundler for Expo Go / Dev Client:
npm run android
```

### Run on iOS Simulator (macOS)
```bash
npm run ios
```

### Run Web Preview
```bash
npm run web
```

### Run Verification Test Suite
A comprehensive test suite verifies currency precision, transfer atomicity, PIN hashing, and SQLite header validation:
```bash
node scripts/test-core.mjs
```

### TypeScript Validation
```bash
npx tsc --noEmit
```

---

## 6. Verification & Test Summary

| Test Area | Scope | Status |
| :--- | :--- | :--- |
| **Integer Paise Math** | 0.1 + 0.2 float precision safety, string-to-paise, formatted INR output | **PASSED** |
| **Transfer Accounting** | Multi-account transfers, atomic deduction/addition, excluded from income/expense | **PASSED** |
| **PIN Cryptography** | Salt generation, SHA-256 hashing, rejection of incorrect PINs | **PASSED** |
| **SQLite Header Check** | Validation of standard SQLite 3 magic header, rejection of corrupt files | **PASSED** |
| **TypeScript Compilation** | Full strict type checking across all screens, repositories, and services | **PASSED** |
| **Expo Router Static Export** | All 20 application routes bundled with zero errors | **PASSED** |

---

## 7. Known Limitations (V1 Scope)

1. **No Cloud Sync or Multi-Device Pairing:** Designed strictly offline-first. To move data between devices, use the SQLite Backup export and restore feature.
2. **Android SAF Directory Selection:** On Android emulators without a file manager app or virtual SD card, fallback directory storage (`PersonalFinanceTracker/`) is automatically utilized.
3. **Budgeting & Recurring Schedules:** Explicitly scoped out of V1; database schema and repositories are structured to easily support recurring transactions in V2 without schema breaks.
