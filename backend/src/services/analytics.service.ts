import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction.model.js';

function getDefaultDateRange(): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
  return { start, end };
}

export async function getOverview(
  userId: mongoose.Types.ObjectId,
  query: { startDate?: Date; endDate?: Date }
) {
  const defaults = getDefaultDateRange();
  const start = query.startDate ?? defaults.start;
  const end = query.endDate ?? defaults.end;

  const [totals, dailyExpenses, prevTotals] = await Promise.all([
    Transaction.aggregate<{ _id: 'income' | 'expense'; total: number; count: number }>([
      {
        $match: {
          userId,
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Transaction.aggregate<{ _id: string; total: number }>([
      {
        $match: {
          userId,
          type: 'expense',
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    // Previous period of equal length for month-over-month / period comparison
    (() => {
      const durationMs = Math.max(86_400_000, end.getTime() - start.getTime());
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - durationMs);
      return Transaction.aggregate<{ _id: 'income' | 'expense'; total: number }>([
        {
          $match: {
            userId,
            date: { $gte: prevStart, $lte: prevEnd },
          },
        },
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amount' },
          },
        },
      ]);
    })(),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;

  for (const row of totals) {
    if (row._id === 'income') totalIncome = row.total;
    if (row._id === 'expense') totalExpense = row.total;
    transactionCount += row.count;
  }

  let prevIncome = 0;
  let prevExpense = 0;
  for (const row of prevTotals) {
    if (row._id === 'income') prevIncome = row.total;
    if (row._id === 'expense') prevExpense = row.total;
  }

  const daysInPeriod = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  );
  const averageDailyExpense = Math.round(totalExpense / daysInPeriod);
  const remainingBalance = totalIncome - totalExpense;
  const savingsAmount = Math.max(0, remainingBalance);

  return {
    period: { start, end },
    totalIncome,
    totalExpense,
    remainingBalance,
    savingsAmount,
    averageDailyExpense,
    transactionCount,
    comparison: {
      previousIncome: prevIncome,
      previousExpense: prevExpense,
      incomeChangePercent:
        prevIncome > 0 ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : null,
      expenseChangePercent:
        prevExpense > 0 ? Math.round(((totalExpense - prevExpense) / prevExpense) * 100) : null,
    },
    dailySpending: dailyExpenses.map((d) => ({
      date: d._id,
      amount: d.total,
    })),
  };
}

export async function getMonthlyTrends(userId: mongoose.Types.ObjectId, months = 6) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));

  const rows = await Transaction.aggregate<{
    _id: { year: number; month: number; type: 'income' | 'expense' };
    total: number;
  }>([
    {
      $match: {
        userId,
        date: { $gte: start },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          type: '$type',
        },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const monthMap = new Map<string, { month: string; income: number; expense: number; savings: number }>();

  for (let i = 0; i < months; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    monthMap.set(key, { month: key, income: 0, expense: 0, savings: 0 });
  }

  for (const row of rows) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    const entry = monthMap.get(key);
    if (entry) {
      if (row._id.type === 'income') entry.income = row.total;
      if (row._id.type === 'expense') entry.expense = row.total;
      entry.savings = Math.max(0, entry.income - entry.expense);
    }
  }

  return Array.from(monthMap.values());
}

export async function getCategoryBreakdown(
  userId: mongoose.Types.ObjectId,
  query: { startDate?: Date; endDate?: Date; type: 'income' | 'expense' }
) {
  const defaults = getDefaultDateRange();
  const start = query.startDate ?? defaults.start;
  const end = query.endDate ?? defaults.end;

  const rows = await Transaction.aggregate<{ _id: string; total: number; count: number }>([
    {
      $match: {
        userId,
        type: query.type,
        date: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { total: -1 } },
  ]);

  const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);

  return rows.map((r) => ({
    category: r._id,
    amount: r.total,
    count: r.count,
    percentage: grandTotal > 0 ? Math.round((r.total / grandTotal) * 100) : 0,
  }));
}
