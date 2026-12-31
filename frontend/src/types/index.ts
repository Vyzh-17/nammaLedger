export type UserRole = 'admin' | 'member';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  profileImage: string | null;
  currencyPreference: CurrencyCode;
  themePreference: ThemePreference;
  totpEnabled: boolean;
  createdAt: string;
}

export interface HouseholdMember {
  id: string;
  name: string;
  email: string;
  profileImage: string | null;
}

export interface CategoryItem {
  id: string | null;
  name: string;
  type: 'income' | 'expense';
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number; // paise
  category: string;
  description: string;
  date: string;
  paymentMethod: string;
  notes: string;
  sharingMode: 'private' | 'shared';
  sharedExpenseId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetItem {
  id: string;
  category: string;
  monthlyLimit: number; // paise
  month: string;
  spent: number; // paise
  remaining: number; // paise
  percentage: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export interface SharedExpenseParticipant {
  userId: string;
  name: string;
  email: string;
  canEdit: boolean;
}

export interface SharedExpense {
  id: string;
  title: string;
  amount: number; // paise
  category: string;
  date: string;
  description: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  participants: SharedExpenseParticipant[];
  permissions: {
    canEdit: boolean;
    canDelete: boolean;
    canManageParticipants: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number; // paise
  currentAmount: number; // paise
  targetDate: string;
  percentage: number;
  remainingAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionInfo {
  id: string;
  userAgent: string;
  ipAddress: string;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface AnalyticsOverview {
  period: { start: string; end: string };
  totalIncome: number;
  totalExpense: number;
  remainingBalance: number;
  savingsAmount: number;
  averageDailyExpense: number;
  transactionCount: number;
  comparison: {
    previousIncome: number;
    previousExpense: number;
    incomeChangePercent: number | null;
    expenseChangePercent: number | null;
  };
  dailySpending: Array<{ date: string; amount: number }>;
}

export interface MonthlyTrendPoint {
  month: string;
  income: number;
  expense: number;
  savings: number;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface LoanRepayment {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export interface LoanRecord {
  id: string;
  direction: 'lent' | 'borrowed';
  personName: string;
  amount: number; // paise
  repaidAmount: number; // paise
  remainingAmount: number; // paise
  percentage: number;
  date: string;
  dueDate: string | null;
  status: 'open' | 'partial' | 'settled';
  notes: string;
  repayments: LoanRepayment[];
  createdAt: string;
  updatedAt: string;
}

export interface LoanSummary {
  totalLentOutstanding: number;
  totalBorrowedOutstanding: number;
  netPosition: number;
}
