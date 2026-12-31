import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Plus,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { analyticsApi, budgetsApi, transactionsApi } from '../api/endpoints';
import { TransactionModal } from '../components/modals/TransactionModal';
import { Button, Card, EmptyState, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatMoney,
  getCurrentMonthStr,
  getPresetRange,
  type DatePreset,
} from '../utils/format';

const CHART_COLORS = ['#8B1E3F', '#C05673', '#D97706', '#059669', '#2563EB', '#7C3AED', '#64748B'];

export function DashboardPage() {
  const { user } = useAuth();
  const currency = user?.currencyPreference ?? 'INR';

  const [preset, setPreset] = useState<DatePreset>('month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const range =
    preset === 'custom' && customStart && customEnd
      ? {
          startDate: new Date(`${customStart}T00:00:00.000Z`).toISOString(),
          endDate: new Date(`${customEnd}T23:59:59.999Z`).toISOString(),
        }
      : getPresetRange(preset === 'custom' ? 'month' : preset);

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview', range.startDate, range.endDate],
    queryFn: () => analyticsApi.overview(range),
  });

  const monthlyQuery = useQuery({
    queryKey: ['analytics', 'monthly', 6],
    queryFn: () => analyticsApi.monthly(6),
  });

  const categoriesQuery = useQuery({
    queryKey: ['analytics', 'categories', range.startDate, range.endDate],
    queryFn: () => analyticsApi.categories({ ...range, type: 'expense' }),
  });

  const recentTxQuery = useQuery({
    queryKey: ['transactions', 'recent'],
    queryFn: () => transactionsApi.list({ limit: 6, sortBy: 'date', sortOrder: 'desc' }),
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', getCurrentMonthStr()],
    queryFn: () => budgetsApi.list(getCurrentMonthStr()),
  });

  const overview = overviewQuery.data;

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Financial Overview
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Welcome back, {user?.name}. Here is your private financial summary.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Quick Add
        </Button>
      </div>

      {/* Period Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'lastMonth', label: 'Last Month' },
            { id: 'custom', label: 'Custom' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPreset(item.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
              preset === item.id
                ? 'bg-[#8B1E3F] text-white shadow-sm'
                : 'bg-white dark:bg-[#1C1C20] border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
            }`}
          >
            {item.label}
          </button>
        ))}

        {preset === 'custom' && (
          <div className="flex items-center gap-2 ml-1">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1 text-xs"
            />
            <span className="text-xs text-stone-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1 text-xs"
            />
          </div>
        )}
      </div>

      {/* Hero Balance Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8B1E3F] via-[#6F1732] to-[#3B0D1C] p-6 sm:p-8 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-rose-300/10 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-rose-100 backdrop-blur-sm">
              Period Net Balance
            </span>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
              {overviewQuery.isLoading
                ? '—'
                : formatMoney(overview?.remainingBalance ?? 0, currency)}
            </p>
            <p className="text-xs sm:text-sm text-rose-100/85">
              {overview && overview.totalIncome > 0
                ? `Saving ${Math.max(
                    0,
                    Math.round((overview.savingsAmount / overview.totalIncome) * 100)
                  )}% of income • Avg daily spend ${formatMoney(
                    overview.averageDailyExpense,
                    currency
                  )}`
                : `${overview?.transactionCount ?? 0} transactions recorded in this period`}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] text-rose-100/80">Money In</p>
              <p className="mt-1 text-base sm:text-lg font-bold tabular-nums">
                {formatMoney(overview?.totalIncome ?? 0, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] text-rose-100/80">Money Spent</p>
              <p className="mt-1 text-base sm:text-lg font-bold tabular-nums">
                {formatMoney(overview?.totalExpense ?? 0, currency)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] text-rose-100/80">Net Saved</p>
              <p className="mt-1 text-base sm:text-lg font-bold tabular-nums">
                {formatMoney(overview?.savingsAmount ?? 0, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {overviewQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)
        ) : (
          <>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Total Income
                </span>
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-2 text-emerald-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
                {formatMoney(overview?.totalIncome ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {overview?.comparison.incomeChangePercent !== null &&
                overview?.comparison.incomeChangePercent !== undefined
                  ? `${overview.comparison.incomeChangePercent >= 0 ? '+' : ''}${
                      overview.comparison.incomeChangePercent
                    }% vs previous period`
                  : 'Selected period'}
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Total Expenses
                </span>
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-2 text-[#8B1E3F] dark:text-rose-400">
                  <TrendingDown className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
                {formatMoney(overview?.totalExpense ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {overview?.comparison.expenseChangePercent !== null &&
                overview?.comparison.expenseChangePercent !== undefined
                  ? `${overview.comparison.expenseChangePercent >= 0 ? '+' : ''}${
                      overview.comparison.expenseChangePercent
                    }% vs previous period`
                  : 'Selected period'}
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Remaining Balance
                </span>
                <div className="rounded-xl bg-stone-100 dark:bg-stone-800 p-2 text-stone-700 dark:text-stone-300">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-bold tabular-nums ${
                  (overview?.remainingBalance ?? 0) < 0
                    ? 'text-red-600'
                    : 'text-stone-900 dark:text-stone-100'
                }`}
              >
                {formatMoney(overview?.remainingBalance ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Avg daily spend: {formatMoney(overview?.averageDailyExpense ?? 0, currency)}
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Net Savings
                </span>
                <div className="rounded-xl bg-[#F8EAEE] dark:bg-[#8B1E3F]/20 p-2 text-[#8B1E3F] dark:text-rose-300">
                  <PiggyBank className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
                {formatMoney(overview?.savingsAmount ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {overview?.transactionCount ?? 0} transactions in period
              </p>
            </Card>
          </>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Income vs Expenses (6 Months)
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Monthly comparison of cash inflow and spending
              </p>
            </div>
          </div>
          <div className="h-64">
            {monthlyQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(monthlyQuery.data?.monthly ?? []).map((m) => ({
                    ...m,
                    incomeVal: m.income / 100,
                    expenseVal: m.expense / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: number) =>
                      formatMoney(Math.round(value * 100), currency)
                    }
                  />
                  <Bar dataKey="incomeVal" name="Income" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenseVal" name="Expenses" fill="#8B1E3F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-1">
            Expense Breakdown
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mb-4">
            Top spending categories
          </p>
          {categoriesQuery.isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : (categoriesQuery.data?.categories ?? []).length === 0 ? (
            <EmptyState
              icon={<TrendingDown className="h-6 w-6" />}
              title="No expenses yet"
              description="Add an expense to see your category breakdown."
            />
          ) : (
            <div className="space-y-3">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoriesQuery.data?.categories}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {categoriesQuery.data?.categories.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatMoney(val, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                {categoriesQuery.data?.categories.slice(0, 4).map((c, idx) => (
                  <div key={c.category} className="flex items-center justify-between gap-1.5 truncate">
                    <span className="flex items-center gap-1.5 truncate text-stone-600 dark:text-stone-300">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate">{c.category}</span>
                    </span>
                    <span className="tabular-nums font-medium text-stone-800 dark:text-stone-200">
                      {c.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Monthly Spending Overview + Budget Progress + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Spending Trend
            </h2>
            <Link to="/analytics" className="text-xs font-medium text-[#8B1E3F] hover:underline">
              Full Analytics
            </Link>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={(monthlyQuery.data?.monthly ?? []).map((m) => ({
                  month: m.month,
                  expenseVal: m.expense / 100,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value: number) => formatMoney(Math.round(value * 100), currency)}
                />
                <Line
                  type="monotone"
                  dataKey="expenseVal"
                  name="Spending"
                  stroke="#8B1E3F"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Budget Progress
            </h2>
            <Link to="/budgets" className="text-xs font-medium text-[#8B1E3F] hover:underline">
              Manage
            </Link>
          </div>
          {(budgetsQuery.data?.budgets ?? []).length === 0 ? (
            <EmptyState
              icon={<PiggyBank className="h-5 w-5" />}
              title="No budgets set"
              description="Set a monthly spending limit to track progress."
            />
          ) : (
            <div className="space-y-4">
              {budgetsQuery.data?.budgets.slice(0, 4).map((b) => (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-800 dark:text-stone-200">
                      {b.category === 'OVERALL' ? 'Overall Monthly Limit' : b.category}
                    </span>
                    <span className="tabular-nums text-stone-500">
                      {formatMoney(b.spent, currency)} / {formatMoney(b.monthlyLimit, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        b.status === 'exceeded'
                          ? 'bg-red-600'
                          : b.status === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-[#8B1E3F]'
                      }`}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Recent Transactions
            </h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-[#8B1E3F] hover:underline"
            >
              View all
            </Link>
          </div>
          {(recentTxQuery.data?.transactions ?? []).length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No transactions"
              description="Click Quick Add to record your first entry."
            />
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {recentTxQuery.data?.transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2.5 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`rounded-lg p-1.5 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50'
                          : 'bg-rose-50 text-[#8B1E3F] dark:bg-rose-950/50 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-stone-800 dark:text-stone-200">
                        {tx.description}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {tx.category} • {formatDate(tx.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600'
                        : 'text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatMoney(tx.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
