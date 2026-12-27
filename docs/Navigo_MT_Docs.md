# Navigo_MT – Application Documentation

**Navigo_MT** is a personal finance, task, and wealth management mobile application built with **React Native (Expo)**, **Expo Router**, and **Firebase (Authentication + Cloud Firestore)**, styled with a clean **Green + White** theme.

---

## 1. Tech Stack

- **Framework**: React Native + Expo SDK (`expo-router` file-based navigation)
- **Backend & Auth**: Firebase Authentication (Email/Password) & Cloud Firestore
- **UI & Icons**: React Native `StyleSheet`, `lucide-react-native`
- **Currency**: INR (`₹`) via `formatINR`

---

## 2. Project Structure

```text
src/
├── app/                  # Expo Router screens & layouts (_layout.js, index.js, accounts.js, transactions.js, todo.js, analytics.js, wealth.js)
├── components/
│   ├── analytics/        # SummaryMetricsGrid, FinancialHealthCard, charts, advisor, budgets, goals
│   ├── common/           # ActionToast (30s Undo), BrandLoader, CalendarDatePickerModal
│   ├── dashboard/        # BalanceCard, AccountsSection, QuickActions, MonthlyExpenseChart, TodayTasks
│   └── wealth/           # InvestmentsTab, SipTab, DebtLendingTab, DebtDetailModal, NetWorthTab
├── constants/            # dashboardTheme.js (Green + White design tokens)
├── context/              # AuthContext.js, ToastContext.js
├── hooks/                # useNetworkStatus.js
├── screens/              # AuthScreen, FirstTimeSetupScreen, DashboardScreen, AccountsScreen, TransactionsScreen, TodoScreen, AnalyticsScreen, WealthScreen
├── services/             # firebase.js, firestoreService.js, analyticsService.js, wealthService.js
└── utils/                # formatters.js, debtCalculator.js, wealthEngine.js, analyticsEngine.js
```

---

## 3. Core Modules & Features

### 3.1 Authentication & First-Time Setup
- **Email/Password Auth** (`AuthScreen.js`): Sign up and login backed by Firebase Auth.
- **First-Time Setup** (`FirstTimeSetupScreen.js`): Shown once immediately after signup (`Signup → First-Time Setup → Dashboard`). Lets users add initial bank/cash/UPI accounts and optional tasks, then sets `onboardingCompleted: true` on `users/{uid}`.

### 3.2 Dashboard (`DashboardScreen.js`)
- **Total Balance Card**: Displays Total Balance (hidden by default with eye toggle), Total Income, and Total Expenses.
- **My Accounts**: Horizontal account/wallet cards with independent per-account eye toggles.
- **Quick Actions**: Add Expense, Add Income, Internal Transfer, and Add Task.
- **Monthly Expense Overview**: Live 6-month bar chart driven by Firestore transactions.
- **Today's Pending Tasks**: Interactive completion checkboxes.
- **30-Second Undo Bar** (`ActionToast.js` + `ToastContext.js`): Appears for 30 seconds after actions (transactions, transfers, task toggles, account changes) with an **Undo** button and countdown.

### 3.3 Accounts (`AccountsScreen.js`)
- **Combined Account Balance**: Card with an integrated eye toggle (hidden by default).
- **Account Cards & Details**: Per-account eye toggles, inflow/outflow summary (green for income, red for expense), and account-filtered recent transactions.
- **Close/Delete Account**: Long-press any account card to close and delete it (with Undo support).

### 3.4 Transactions & Internal Transfers (`TransactionsScreen.js`)
- **Summary Cards**: Total Income, Total Expenses, and Internal Transfers with monthly and type filters (`All`, `Income`, `Expenses`, `Transfers`).
- **Internal Transfers**: Atomic Firestore `runTransaction` updates both source and destination account balances without changing total balance or counting as income/expense.

### 3.5 To-Do & History (`TodoScreen.js`)
- **My Tasks**: Organized into `Today`, `Upcoming`, and `Overdue` with search and priority filters (`High`, `Medium`, `Low`).
- **History**: Separate `Completed` and `Expired` sections. Expired tasks remain in history until reopened or marked completed.

### 3.6 Smart Financial Analytics (`AnalyticsScreen.js`)
- **Summary Metrics** (`SummaryMetricsGrid.js`): Total Income, Total Expenses, Remaining Balance (with own eye toggle), Savings Amount (with own eye toggle), and Savings Rate (%).
- **Charts & Insights**: Income vs Expense comparison, Category Doughnut chart, Smart Spending Analysis, Personal Savings Advisor, Money-Saving Techniques (50/30/20, Zero-Based, No-Spend Challenge), Financial Health Score, Budgets, and Savings Goals.

### 3.7 Wealth, Investments, SIPs, Debt & Net Worth (`WealthScreen.js`)
- **Investments & SIPs**: Track Stocks, Mutual Funds, ETFs, Gold, FDs, and SIP plans with atomic account balance deductions.
- **Debt & Borrowings** (`DebtLendingTab.js`, `debtCalculator.js`, `DebtDetailModal.js`):
  - Supports **Reducing Balance**, **Flat Interest**, and **0% Interest** loans.
  - Auto-syncs **Loan Duration (months)** ↔ **Due Date** and shows a live **EMI Calculator Preview**.
  - Generates full monthly **EMI Repayment Schedules** (`Paid`, `Upcoming`, `Overdue`) and tracks **Payment History**.
  - **Record Repayment**: Quick-fill options for **Monthly EMI**, **Extra Principal**, and **Pay Full Loan**.
- **Net Worth**: `Total Assets - Total Liabilities` across accounts, investments, receivables, and outstanding principal.

### 3.8 Branded Loading & Network Handling
- **`BrandLoader.js`**: Displays the `Navigo_MT` logo with a smooth pulse animation during initial app startup and data loading.
- **`useNetworkStatus.js`**: Detects slow connections (`"Slow internet connection. Please wait..."`) and offline states (`"No internet connection"` with a **Retry** button), automatically resuming when connectivity returns.

---

## 4. Firestore Database Structure

All user data is scoped under `users/{uid}/`:
- `accounts/{accountId}`
- `transactions/{transactionId}`
- `tasks/{taskId}`
- `budgets/{budgetId}`, `savingsGoals/{goalId}`, `savingsChallenges/{challengeId}`
- `investments/{investmentId}`, `sipPlans/{sipId}`, `investmentTransactions/{txId}`
- `debts/{debtId}`, `debtPayments/{paymentId}`
- `lending/{lendingId}`, `lendingPayments/{paymentId}`

---

## 5. Development Commands

```bash
npx expo start          # Start Expo dev server
npx tsc --noEmit        # Run TypeScript check
npx expo lint           # Run Expo linter
```
