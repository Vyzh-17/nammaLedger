import { apiRequest } from './client';
import type {
  AnalyticsOverview,
  BudgetItem,
  CategoryBreakdownItem,
  CategoryItem,
  HouseholdMember,
  Invitation,
  LoanRecord,
  LoanSummary,
  MonthlyTrendPoint,
  SavingsGoal,
  SessionInfo,
  SharedExpense,
  Transaction,
  User,
} from '../types';

export const authApi = {
  me: () =>
    apiRequest<{ user: User; csrfToken: string; twoFactorPending: boolean }>('/auth/me'),
  login: (body: { email: string; password: string }) =>
    apiRequest<{ user: User; csrfToken: string; twoFactorRequired: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: { token: string; name: string; email: string; password: string }) =>
    apiRequest<{ user: User; csrfToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
  verifyEmail: (token: string) =>
    apiRequest<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  resendVerification: () =>
    apiRequest<{ message: string }>('/auth/resend-verification', { method: 'POST' }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (body: { token: string; password: string }) =>
    apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateProfile: (body: Partial<Pick<User, 'name' | 'profileImage' | 'currencyPreference' | 'themePreference'>>) =>
    apiRequest<{ user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string; csrfToken: string }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  setup2fa: () =>
    apiRequest<{ qrCodeDataUrl: string; manualSecret: string }>('/auth/2fa/setup', {
      method: 'POST',
    }),
  enable2fa: (code: string) =>
    apiRequest<{ backupCodes: string[] }>('/auth/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  verifyLogin2fa: (code: string) =>
    apiRequest<{ user: User; csrfToken: string }>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  disable2fa: (body: { password: string; code: string }) =>
    apiRequest<{ message: string }>('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sessions: () => apiRequest<{ sessions: SessionInfo[] }>('/auth/sessions'),
  revokeSession: (id: string) =>
    apiRequest<{ message: string }>(`/auth/sessions/${id}`, { method: 'DELETE' }),
  revokeOtherSessions: () =>
    apiRequest<{ message: string; revokedCount: number }>('/auth/sessions/others', {
      method: 'DELETE',
    }),
  members: () => apiRequest<{ members: HouseholdMember[] }>('/auth/members'),
  deleteAccount: (password: string) =>
    apiRequest<{ message: string }>('/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    }),
};

export const invitationsApi = {
  list: () => apiRequest<{ invitations: Invitation[] }>('/invitations'),
  create: (body: { email: string; role: 'admin' | 'member' }) =>
    apiRequest<{ invitation: Invitation; inviteUrl: string }>('/invitations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/invitations/${id}`, { method: 'DELETE' }),
};

export const categoriesApi = {
  list: () => apiRequest<{ income: CategoryItem[]; expense: CategoryItem[] }>('/categories'),
  create: (body: { name: string; type: 'income' | 'expense' }) =>
    apiRequest<{ category: CategoryItem }>('/categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/categories/${id}`, { method: 'DELETE' }),
};

export const transactionsApi = {
  list: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return apiRequest<{
      transactions: Transaction[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/transactions?${qs.toString()}`);
  },
  create: (body: {
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    date: string;
    paymentMethod: string;
    notes?: string;
    sharingMode: 'private' | 'shared';
    participants?: Array<{ userId: string; canEdit: boolean }>;
  }) =>
    apiRequest<{ transaction: Transaction }>('/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: Partial<{
      type: 'income' | 'expense';
      amount: number;
      category: string;
      description: string;
      date: string;
      paymentMethod: string;
      notes: string;
      sharingMode: 'private' | 'shared';
      participants: Array<{ userId: string; canEdit: boolean }>;
    }>
  ) =>
    apiRequest<{ transaction: Transaction }>(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/transactions/${id}`, { method: 'DELETE' }),
};

export const budgetsApi = {
  list: (month?: string) =>
    apiRequest<{ budgets: BudgetItem[] }>(`/budgets${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  upsert: (body: { category: string; monthlyLimit: number; month: string }) =>
    apiRequest<{ budget: BudgetItem }>('/budgets', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: string, body: { monthlyLimit?: number }) =>
    apiRequest<{ budget: BudgetItem }>(`/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/budgets/${id}`, { method: 'DELETE' }),
};

export const sharedExpensesApi = {
  list: () => apiRequest<{ sharedExpenses: SharedExpense[] }>('/shared-expenses'),
  create: (body: {
    title: string;
    amount: number;
    category: string;
    date: string;
    description?: string;
    participants: Array<{ userId: string; canEdit: boolean }>;
  }) =>
    apiRequest<{ sharedExpense: SharedExpense }>('/shared-expenses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: Partial<{
      title: string;
      amount: number;
      category: string;
      date: string;
      description: string;
      participants: Array<{ userId: string; canEdit: boolean }>;
    }>
  ) =>
    apiRequest<{ sharedExpense: SharedExpense }>(`/shared-expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/shared-expenses/${id}`, { method: 'DELETE' }),
};

export const savingsApi = {
  list: () => apiRequest<{ goals: SavingsGoal[] }>('/savings'),
  create: (body: {
    name: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
  }) =>
    apiRequest<{ goal: SavingsGoal }>('/savings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: Partial<{
      name: string;
      targetAmount: number;
      currentAmount: number;
      targetDate: string;
    }>
  ) =>
    apiRequest<{ goal: SavingsGoal }>(`/savings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/savings/${id}`, { method: 'DELETE' }),
};

export const analyticsApi = {
  overview: (params: { startDate?: string; endDate?: string }) => {
    const qs = new URLSearchParams();
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    return apiRequest<AnalyticsOverview>(`/analytics/overview?${qs.toString()}`);
  },
  monthly: (months = 6) =>
    apiRequest<{ monthly: MonthlyTrendPoint[] }>(`/analytics/monthly?months=${months}`),
  categories: (params: { startDate?: string; endDate?: string; type?: 'income' | 'expense' }) => {
    const qs = new URLSearchParams();
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.type) qs.set('type', params.type);
    return apiRequest<{ categories: CategoryBreakdownItem[] }>(
      `/analytics/categories?${qs.toString()}`
    );
  },
};

export const loansApi = {
  list: (params?: { direction?: 'lent' | 'borrowed'; status?: 'open' | 'partial' | 'settled'; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.direction) qs.set('direction', params.direction);
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    return apiRequest<{ loans: LoanRecord[]; summary: LoanSummary }>(`/loans?${qs.toString()}`);
  },
  create: (body: {
    direction: 'lent' | 'borrowed';
    personName: string;
    amount: number;
    date: string;
    dueDate?: string | null;
    notes?: string;
  }) =>
    apiRequest<{ loan: LoanRecord }>('/loans', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: Partial<{
      direction: 'lent' | 'borrowed';
      personName: string;
      amount: number;
      date: string;
      dueDate: string | null;
      notes: string;
    }>
  ) =>
    apiRequest<{ loan: LoanRecord }>(`/loans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  addRepayment: (id: string, body: { amount: number; date?: string; note?: string }) =>
    apiRequest<{ loan: LoanRecord }>(`/loans/${id}/repayments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  settle: (id: string) =>
    apiRequest<{ loan: LoanRecord }>(`/loans/${id}/settle`, {
      method: 'POST',
    }),
  delete: (id: string) =>
    apiRequest<{ message: string }>(`/loans/${id}`, { method: 'DELETE' }),
};
