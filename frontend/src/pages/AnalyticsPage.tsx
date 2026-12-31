import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { analyticsApi, budgetsApi } from '../api/endpoints';
import { Card, EmptyState, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { formatMoney, getCurrentMonthStr, getPresetRange, type DatePreset } from '../utils/format';

const COLORS = ['#8B1E3F', '#B23A5D', '#D97706', '#059669', '#2563EB', '#7C3AED', '#475569'];

export function AnalyticsPage() {
  const { user } = useAuth();
  const currency = user?.currencyPreference ?? 'INR';
  const [preset, setPreset] = useState<DatePreset>('month');
  const [monthsCount, setMonthsCount] = useState(6);

  const range = getPresetRange(preset === 'custom' ? 'month' : preset);

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview', range.startDate, range.endDate],
    queryFn: () => analyticsApi.overview(range),
  });

  const monthlyQuery = useQuery({
    queryKey: ['analytics', 'monthly', monthsCount],
    queryFn: () => analyticsApi.monthly(monthsCount),
  });

  const categoryQuery = useQuery({
    queryKey: ['analytics', 'categories', range.startDate, range.endDate],
    queryFn: () => analyticsApi.categories({ ...range, type: 'expense' }),
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', getCurrentMonthStr()],
    queryFn: () => budgetsApi.list(getCurrentMonthStr()),
  });

  const overview = overviewQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Analytics & Reports
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Private financial insights strictly for your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['week', 'month', 'lastMonth'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                preset === p
                  ? 'bg-[#8B1E3F] text-white'
                  : 'bg-white dark:bg-[#1C1C20] border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
              }`}
            >
              {p === 'week' ? 'This Week' : p === 'month' ? 'This Month' : 'Last Month'}
            </button>
          ))}
          <select
            value={monthsCount}
            onChange={(e) => setMonthsCount(Number(e.target.value))}
            className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1C20] px-3 py-1.5 text-xs"
          >
            <option value={3}>3 Months Trend</option>
            <option value={6}>6 Months Trend</option>
            <option value={12}>12 Months Trend</option>
          </select>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Average Daily Expenditure</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
            {formatMoney(overview?.averageDailyExpense ?? 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Period Savings</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600">
            {formatMoney(overview?.savingsAmount ?? 0, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Highest Spending Category</p>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {categoryQuery.data?.categories[0]?.category ?? '—'}
          </p>
        </Card>
      </div>

      {/* Income vs Expense & Monthly Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-4">
            Income vs Expenses
          </h2>
          <div className="h-72">
            {monthlyQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(monthlyQuery.data?.monthly ?? []).map((m) => ({
                    month: m.month,
                    Income: m.income / 100,
                    Expenses: m.expense / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(val: number) => formatMoney(Math.round(val * 100), currency)}
                  />
                  <Legend />
                  <Bar dataKey="Income" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#8B1E3F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-4">
            Monthly Spending & Savings Trends
          </h2>
          <div className="h-72">
            {monthlyQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={(monthlyQuery.data?.monthly ?? []).map((m) => ({
                    month: m.month,
                    Spending: m.expense / 100,
                    Savings: m.savings / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(val: number) => formatMoney(Math.round(val * 100), currency)}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Spending"
                    stroke="#8B1E3F"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Savings"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Category Donut & Daily Spending Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-4">
            Category-wise Spending
          </h2>
          {(categoryQuery.data?.categories ?? []).length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No category data"
              description="Record expenses in this period to view category breakdown."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryQuery.data?.categories}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {categoryQuery.data?.categories.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatMoney(val, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {categoryQuery.data?.categories.slice(0, 6).map((c, idx) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                      <span className="font-medium text-stone-700 dark:text-stone-300">
                        {c.category}
                      </span>
                    </div>
                    <span className="tabular-nums text-stone-600 dark:text-stone-400">
                      {formatMoney(c.amount, currency)} ({c.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-4">
            Daily Spending Overview
          </h2>
          {(overview?.dailySpending ?? []).length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No daily spending"
              description="No expenses recorded during the selected period."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={(overview?.dailySpending ?? []).map((d) => ({
                    date: d.date.slice(5),
                    amount: d.amount / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: number) => formatMoney(Math.round(val * 100), currency)}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    name="Daily Spend"
                    stroke="#8B1E3F"
                    fill="#8B1E3F"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Budget Progress */}
      {(budgetsQuery.data?.budgets ?? []).length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-4">
            Current Month Budget Utilization
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {budgetsQuery.data?.budgets.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-stone-800 dark:text-stone-200">
                    {b.category === 'OVERALL' ? 'Overall Monthly Limit' : b.category}
                  </span>
                  <span className="tabular-nums text-stone-500">
                    {b.percentage}% ({formatMoney(b.spent, currency)} /{' '}
                    {formatMoney(b.monthlyLimit, currency)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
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
        </Card>
      )}
    </div>
  );
}
