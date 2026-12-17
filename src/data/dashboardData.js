/**
 * Realistic sample data in INR (₹) for the Navigo_MT Dashboard screen.
 */

export const SAMPLE_USER = {
  name: 'Aarav Sharma',
  firstName: 'Aarav',
  initials: 'AS',
  email: 'aarav.sharma@navigomt.in',
};

export const INITIAL_ACCOUNTS = [
  {
    id: 'acc-hdfc',
    name: 'HDFC Savings',
    type: 'Bank Account',
    maskedNumber: '•••• 4821',
    balance: 162400,
    icon: 'landmark',
  },
  {
    id: 'acc-icici',
    name: 'ICICI Salary',
    type: 'Bank Account',
    maskedNumber: '•••• 9104',
    balance: 74800,
    icon: 'building',
  },
  {
    id: 'acc-cash',
    name: 'Cash Wallet',
    type: 'Cash in Hand',
    maskedNumber: 'Physical Cash',
    balance: 11450,
    icon: 'banknote',
  },
];

export const INITIAL_SUMMARY = {
  totalIncome: 115000,
  totalExpense: 46350,
  monthlyBudget: 55000,
};

export const INITIAL_MONTHLY_EXPENSES = [
  { id: 'jul', month: 'Jul', amount: 38200 },
  { id: 'aug', month: 'Aug', amount: 44900 },
  { id: 'sep', month: 'Sep', amount: 41300 },
  { id: 'oct', month: 'Oct', amount: 50600 },
  { id: 'nov', month: 'Nov', amount: 48900 },
  { id: 'dec', month: 'Dec', amount: 46350 },
];

export const INITIAL_TRANSACTIONS = [
  {
    id: 'tx-1',
    title: 'Swiggy Instamart',
    category: 'Groceries',
    account: 'HDFC Savings',
    time: 'Today, 6:40 PM',
    amount: 1240,
    type: 'expense',
    icon: 'shopping-bag',
  },
  {
    id: 'tx-2',
    title: 'Freelance UI Retainer',
    category: 'Income',
    account: 'ICICI Salary',
    time: 'Yesterday, 2:15 PM',
    amount: 35000,
    type: 'income',
    icon: 'briefcase',
  },
  {
    id: 'tx-3',
    title: 'Namma Metro & Auto',
    category: 'Transport',
    account: 'Cash Wallet',
    time: '05 Dec, 9:20 AM',
    amount: 320,
    type: 'expense',
    icon: 'car',
  },
  {
    id: 'tx-4',
    title: 'JioFiber Broadband',
    category: 'Utilities',
    account: 'HDFC Savings',
    time: '03 Dec, 11:05 AM',
    amount: 1179,
    type: 'expense',
    icon: 'wifi',
  },
  {
    id: 'tx-5',
    title: 'Blue Tokai Coffee',
    category: 'Dining',
    account: 'Cash Wallet',
    time: '02 Dec, 4:50 PM',
    amount: 480,
    type: 'expense',
    icon: 'coffee',
  },
];

export const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: 'Pay BESCOM electricity bill',
    dueTime: '11:00 AM',
    priority: 'High',
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Review monthly SIP allocation',
    dueTime: '2:30 PM',
    priority: 'Medium',
    completed: false,
  },
  {
    id: 'task-3',
    title: 'Split Goa trip expenses with Rohan',
    dueTime: '6:00 PM',
    priority: 'Low',
    completed: false,
  },
  {
    id: 'task-4',
    title: 'Log morning fuel receipt',
    dueTime: '9:30 AM',
    priority: 'Low',
    completed: true,
  },
];

export const SAMPLE_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'Salary Credited',
    message: '₹80,000 credited to ICICI Salary (•••• 9104).',
    time: '2h ago',
    unread: true,
  },
  {
    id: 'notif-2',
    title: 'Budget Alert',
    message: 'You have used 84% of your ₹55,000 monthly budget.',
    time: '5h ago',
    unread: true,
  },
  {
    id: 'notif-3',
    title: 'Bill Reminder',
    message: 'BESCOM electricity bill due today.',
    time: '8h ago',
    unread: false,
  },
];
