# SpendWise — AI-Powered Personal Expense Tracker

SpendWise is a full-stack personal expense tracker and smart payment notification processor built as a BTech course project.

## Core Capabilities
- **Smart Payment Notification Detection**: Parses notifications from Google Pay, PhonePe, Paytm, and Bank SMS alerts to extract amount, merchant, date, payment method, and transaction type, auto-suggests a category, blocks accidental duplicates, and opens the **NEW PAYMENT DETECTED!** confirmation modal.
- **Dashboard & Real-Time Metrics**: Total Monthly Budget, Total Expenses, Remaining Balance, Total Savings, Monthly Expense Graph, Income vs Expense Graph, Category-wise Spending Chart, Monthly Budget Progress, and Recent Transactions.
- **Transaction Management**: Add income/expense, edit, delete, search, and filter by date range, category, payment method, and type, plus CSV export.
- **Monthly & Category Budgets**: Set overall monthly and per-category spending limits with automatic alerts at **70% (Warning)**, **90% (High Spending Alert)**, and **100% (Budget Exceeded)**.
- **Interactive Analytics**: Weekly spending, 6-month trends, category breakdown, highest spending category, average daily spending, and previous month comparison.
- **Custom Categories & Settings**: Add/edit/delete custom categories with icons & colors, switch currency (`INR`, `USD`, `EUR`, `GBP`), configure notification/budget preferences, and export/reset data.
- **Android Companion Ready**: Includes a Kotlin `NotificationListenerService` template (`android-companion/`) and `POST /api/notifications/ingest` webhook endpoint.

## Tech Stack
- **Frontend**: React 18, TypeScript, Tailwind CSS, Recharts, Lucide React, Vite
- **Backend**: Node.js, Express, TypeScript
- **Database**: SQLite via Node.js built-in `node:sqlite` (plus PostgreSQL/Supabase migration schema in `supabase/schema.sql`)

## Project Structure
```text
spendwise/
├── android-companion/
│   ├── AndroidManifest.xml
│   ├── SpendWiseNotificationListenerService.kt
│   └── README.md
├── server/
│   ├── parser/
│   │   └── notificationParser.ts
│   ├── services/
│   │   └── financeService.ts
│   ├── tests/
│   │   └── spendwise.test.ts
│   ├── db.ts
│   ├── index.ts
│   └── types.ts
├── src/
│   ├── api/client.ts
│   ├── components/
│   │   ├── Layout.tsx
│   │   ├── NotificationDetectedModal.tsx
│   │   └── TransactionModal.tsx
│   ├── pages/
│   │   ├── AnalyticsPage.tsx
│   │   ├── AndroidIntegrationPage.tsx
│   │   ├── BudgetsPage.tsx
│   │   ├── CategoriesPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── NotificationSimulatorPage.tsx
│   │   ├── SettingsPage.tsx
│   │   └── TransactionsPage.tsx
│   ├── utils/
│   │   ├── format.ts
│   │   └── icons.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
├── supabase/
│   └── schema.sql
├── .env.example
├── package.json
└── vite.config.ts
```

## Running Locally
1. Copy `.env.example` to `.env` if you want custom port/DB paths (optional; sensible defaults work out of the box).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run tests:
   ```bash
   npm test
   ```
4. Start both backend API (`http://localhost:4000`) and Vite frontend (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173` in your browser.
