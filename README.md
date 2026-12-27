# Navigo_MT – Personal Finance & Task Management Application

**Navigo_MT** is a modern personal finance management and productivity application developed using React Native and Expo. It helps users manage their daily expenses, track savings, monitor debts and borrowings, manage financial activities, and organize daily tasks in one place.

The application uses Firebase as its backend service for authentication, cloud database storage, and real-time data synchronization.

---

## 1. Project Overview

Navigo_MT is designed to simplify personal financial management by providing a centralized platform for tracking financial activities and managing everyday tasks.

### Main Objectives

- Track daily income and expenses.
- Manage personal savings and financial goals.
- Monitor debts and borrowings.
- Calculate loan interest and repayment schedules.
- Organize daily tasks and activities.
- Maintain financial transaction history.
- View financial analytics and summaries.
- Synchronize user data securely using Firebase.

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| React Native | Mobile application development |
| Expo | Development framework |
| JavaScript | Application programming |
| Expo Router | Navigation and routing |
| Firebase Authentication | User authentication |
| Cloud Firestore | Cloud database |
| Firebase Storage | File and image storage (if enabled) |
| React Hooks | State management |
| EAS configuration | Expo project configuration |

## 3. Application Features

### 3.1 Dashboard
- Displays total balance.
- Shows income and expenses.
- Provides financial summaries.
- Displays recent transactions.
- Shows important financial information.

### 3.2 Expense Management
- Add daily expenses.
- Edit and delete transactions.
- Categorize expenses.
- View expense history.
- Track spending activities.

### 3.3 Income Management
- Record different income sources.
- Track monthly income.
- View income history.
- Monitor overall cash flow.

### 3.4 Savings Management
- Create savings goals.
- Set target amounts.
- Track savings progress.
- Monitor completed and pending goals.

### 3.5 Debt and Borrowings Management
- Record borrowed and lent amounts.
- Support flat interest and reducing balance interest methods.
- Calculate EMI and total interest.
- Generate repayment schedules.
- Record repayments.
- Monitor outstanding balances.

### 3.6 Task Management
- Create daily tasks.
- Set task priorities.
- Manage pending and completed tasks.
- Organize daily activities.

### 3.7 Analytics
- View income and expense summaries.
- Analyze spending patterns.
- Monitor savings progress.
- Review debt and repayment information.

## 4. Project Directory Structure

The following is the recommended project organization for Navigo_MT. Keep your actual filenames and existing modules where they differ.

```text
Navigo_MT/
│
├── src/
│   ├── app/
│   │   ├── _layout.js
│   │   ├── index.js
│   │   ├── login.js
│   │   ├── register.js
│   │   │
│   │   ├── (tabs)/
│   │   │   ├── _layout.js
│   │   │   ├── dashboard.js
│   │   │   ├── transactions.js
│   │   │   ├── savings.js
│   │   │   ├── debts.js
│   │   │   ├── tasks.js
│   │   │   └── analytics.js
│   │   │
│   │   └── screens/
│   │       ├── profile.js
│   │       ├── settings.js
│   │       └── transaction-details.js
│   │
│   ├── components/
│   │   ├── common/
│   │   ├── dashboard/
│   │   ├── transactions/
│   │   ├── savings/
│   │   ├── debts/
│   │   └── tasks/
│   │
│   ├── services/
│   │   ├── firebase/
│   │   │   ├── firebaseConfig.js
│   │   │   ├── authService.js
│   │   │   ├── firestoreService.js
│   │   │   └── storageService.js
│   │   │
│   │   ├── wealthService.js
│   │   ├── transactionService.js
│   │   ├── savingsService.js
│   │   ├── debtService.js
│   │   └── taskService.js
│   │
│   ├── hooks/
│   ├── context/
│   ├── constants/
│   ├── utils/
│   ├── assets/
│   │   ├── images/
│   │   ├── icons/
│   │   └── fonts/
│   │
│   └── styles/
│
├── assets/
│
├── firebase/
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   └── storage.rules
│
├── .env
├── .env.example
├── .gitignore
├── app.json
├── eas.json
├── package.json
├── package-lock.json
└── README.md
```

**Note:** This is a suggested logical structure, not a claim that all these files already exist in your project. Do not create duplicate files if your existing application already has equivalent modules.

## 5. Firebase Backend Architecture

Navigo_MT uses Firebase as its backend infrastructure. Firebase provides authentication, cloud data storage, and synchronization between the application and the cloud.

### Firebase Services

**1. Firebase Authentication**

Responsible for:
- User registration.
- User login.
- User authentication.
- Session management.
- User identification through UID.

**2. Cloud Firestore**

Cloud Firestore stores the application's financial and task-related information.

**3. Firebase Storage**

Can be used to store:
- User profile images.
- Uploaded receipts.
- Other application documents.

### Firebase Directory Structure

```text
firebase/
│
├── firestore.rules
├── firestore.indexes.json
└── storage.rules

src/
└── services/
    └── firebase/
        ├── firebaseConfig.js
        ├── authService.js
        ├── firestoreService.js
        └── storageService.js
```

### Firebase Configuration

`firebaseConfig.js` initializes Firebase and exports the required services.

Typical responsibilities:

- Initialize the Firebase application.
- Configure Firebase Authentication.
- Initialize Cloud Firestore.
- Initialize Firebase Storage when required.
- Export reusable Firebase instances.

Firebase configuration values should be maintained through environment variables rather than hardcoded credentials.

## 6. Firestore Database Structure

The following is a recommended logical database structure for Navigo_MT.

```text
Firestore Database
│
└── users/
    │
    └── {userId}/
        │
        ├── profile/
        │
        ├── transactions/
        │   └── {transactionId}
        │
        ├── savings/
        │   └── {savingId}
        │
        ├── debts/
        │   └── {debtId}
        │
        ├── borrowings/
        │   └── {borrowingId}
        │
        ├── repayments/
        │   └── {repaymentId}
        │
        ├── tasks/
        │   └── {taskId}
        │
        └── categories/
            └── {categoryId}
```

Each user has an individual UID-based data space.

### Example Database Documents

**User Profile**

```json
{
  "name": "User Name",
  "email": "user@example.com",
  "createdAt": "timestamp"
}
```

**Transaction**

```json
{
  "type": "expense",
  "amount": 500,
  "category": "Food",
  "description": "Food expenses",
  "date": "timestamp"
}
```

**Savings**

```json
{
  "goalName": "Emergency Fund",
  "targetAmount": 50000,
  "savedAmount": 10000,
  "status": "active"
}
```

**Debt**

```json
{
  "principal": 20000,
  "annualInterestRate": 20,
  "interestMethod": "flat",
  "duration": 12,
  "outstandingAmount": 20000
}
```

**Task**

```json
{
  "title": "Complete project",
  "description": "Finish application development",
  "priority": "high",
  "completed": false
}
```

These documents illustrate the recommended data model. Actual field names and collection paths should match your implemented Firestore services.

## 7. How the Application Works

Navigo_MT follows a frontend-to-backend architecture.

```text
             USER
               |
               ▼
       React Native Application
               |
               ▼
          Expo Router
               |
               ▼
       Application Screens
               |
               ▼
       Components and Hooks
               |
               ▼
        Service Layer
               |
               ▼
        Firebase Services
               |
        ┌──────┴────────┐
        ▼               ▼
   Firebase Auth    Cloud Firestore
        |               |
        ▼               ▼
   User Identity    User Financial Data
                        |
                        ▼
                 Real-time Updates
                        |
                        ▼
                Application Screens
```

### Application Workflow

**Step 1 – User Authentication**

The user registers or logs in using Firebase Authentication.

**Step 2 – User Identification**

Firebase Authentication provides a unique UID for the authenticated user.

**Step 3 – Data Retrieval**

The application uses the UID to retrieve the user's financial information from Firestore.

**Step 4 – Financial Operations**

Users can add, update, delete, and view their transactions, savings, debts, borrowings, and tasks.

**Step 5 – Data Storage**

The service layer communicates with Firestore to save and retrieve application data.

**Step 6 – Dashboard Updates**

The application displays updated financial summaries and activity information based on the available user data.

## 8. Security and Data Protection

Security is an important part of Navigo_MT.

- Firebase Authentication is used to identify users.
- Firestore Security Rules should restrict access to each user's own data.
- Users should not be able to access another user's financial records.
- Firebase Storage rules should restrict access to authorized files.
- Sensitive configuration files should not be committed to GitHub.
- Validate financial inputs before saving them.

Example `.gitignore` entries:

```gitignore
node_modules/
.expo/
dist/
web-build/

.env
.env.*
!.env.example

google-services.json
GoogleService-Info.plist

android/
ios/

*.log
```

Only ignore native folders if they are generated locally and are not intentionally maintained in your repository.

**Important:** Firebase client configuration values are not a substitute for security rules. Protect your database with properly configured Firebase Authentication and Firestore Security Rules.

## 9. Environment Configuration

Create a `.env.example` file to explain the environment variables required by the project.

Example:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

Developers can create their own `.env` file and configure their Firebase project.

Do not upload your actual private environment files to GitHub.

## 10. Installation and Development Setup

### Prerequisites

- Node.js
- npm
- Expo CLI through `npx`
- Visual Studio Code
- Expo Go or a compatible development environment
- Firebase account

### Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Navigate to the Project

```bash
cd Navigo_MT
```

### Install Dependencies

```bash
npm install
```

### Configure Firebase

1. Create a Firebase project.
2. Enable Firebase Authentication.
3. Create a Cloud Firestore database.
4. Configure the required environment variables.
5. Configure appropriate Firestore Security Rules.

### Start Development

```bash
npx expo start
```

## 11. Future Enhancements

Potential future improvements include:

- Advanced financial analytics.
- Budget planning and alerts.
- Improved financial reports.
- Recurring transactions.
- Enhanced savings goal tracking.
- Additional financial integrations.
- Cloud data backup and synchronization.

## 12. Project Information

| Details | Information |
|---|---|
| Project Name | Navigo_MT |
| Application Type | Personal Finance & Productivity |
| Frontend | React Native |
| Framework | Expo |
| Backend | Firebase |
| Database | Cloud Firestore |
| Authentication | Firebase Authentication |
| Development Language | JavaScript |

## 13. Developer

**Navigo_MT**

A personal finance and productivity application designed to make everyday financial management easier, smarter, and more organized.

---

*Manage your money. Track your goals. Organize your life.*

**Navigo_MT – Your Personal Financial Companion.**
