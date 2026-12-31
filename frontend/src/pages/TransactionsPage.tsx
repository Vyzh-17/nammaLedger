import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from 'lucide-react';
import { categoriesApi, transactionsApi } from '../api/endpoints';
import { TransactionModal } from '../components/modals/TransactionModal';
import { Button, Card, ConfirmDialog, EmptyState, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatMoney } from '../utils/format';
import type { Transaction } from '../types';

export function TransactionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currency = user?.currencyPreference ?? 'INR';

  const [search, setSearch] = useState('');
  const [type, setType] = useState<'' | 'income' | 'expense'>('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', { search, type, category, startDate, endDate, sortBy, sortOrder, page }],
    queryFn: () =>
      transactionsApi.list({
        search: search || undefined,
        type: type || undefined,
        category: category || undefined,
        startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : undefined,
        endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : undefined,
        sortBy,
        sortOrder,
        page,
        limit: 15,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => transactionsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
      void queryClient.invalidateQueries({ queryKey: ['shared-expenses'] });
      showToast('Transaction permanently deleted');
      setDeletingTx(null);
    },
    onError: () => showToast('Failed to delete transaction', 'error'),
  });

  const allCategories = [
    ...(categoriesData?.expense ?? []),
    ...(categoriesData?.income ?? []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Transactions
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Search, filter, and manage your private income and expenses.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, category, notes..."
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as '' | 'income' | 'expense');
              setPage(1);
            }}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
          >
            <option value="">All Types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {allCategories.map((c) => (
              <option key={`${c.type}-${c.name}`} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}-${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split('-') as ['date' | 'amount', 'asc' | 'desc'];
              setSortBy(sb);
              setSortOrder(so);
            }}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
          >
            <option value="date-desc">Newest First</option>
            <option value="date-asc">Oldest First</option>
            <option value="amount-desc">Highest Amount</option>
            <option value="amount-asc">Lowest Amount</option>
          </select>

          <div className="flex gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Start date"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-2 text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-2 text-xs"
            />
          </div>
        </div>
      </Card>

      {/* Table / List */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (data?.transactions ?? []).length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" />}
            title="No matching transactions"
            description="Try adjusting your filters or add a new transaction."
            action={
              <Button
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Transaction
              </Button>
            }
          />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800">
              {data?.transactions.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`rounded-lg p-2 shrink-0 ${
                          tx.type === 'income'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50'
                            : 'bg-rose-50 text-[#8B1E3F] dark:bg-rose-950/50 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : (
                          <ArrowDownRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-stone-900 dark:text-stone-100">
                          {tx.description}
                        </p>
                        <p className="text-xs text-stone-500">
                          {tx.category} • {formatDate(tx.date)} • {tx.paymentMethod}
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
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingTx(tx);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeletingTx(tx)}
                      className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Description</th>
                    <th className="px-5 py-3.5 font-medium">Category</th>
                    <th className="px-5 py-3.5 font-medium">Date</th>
                    <th className="px-5 py-3.5 font-medium">Method</th>
                    <th className="px-5 py-3.5 font-medium text-right">Amount</th>
                    <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {data?.transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`rounded-lg p-1.5 ${
                              tx.type === 'income'
                                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50'
                                : 'bg-rose-50 text-[#8B1E3F] dark:bg-rose-950/50 dark:text-rose-400'
                            }`}
                          >
                            {tx.type === 'income' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownRight className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-stone-900 dark:text-stone-100">
                              {tx.description}
                            </p>
                            {tx.sharingMode === 'shared' && (
                              <span className="inline-block rounded-full bg-[#F8EAEE] dark:bg-[#8B1E3F]/25 px-2 py-0.5 text-[10px] font-medium text-[#8B1E3F] dark:text-rose-200">
                                Shared
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-stone-600 dark:text-stone-300">{tx.category}</td>
                      <td className="px-5 py-3.5 text-stone-500">{formatDate(tx.date)}</td>
                      <td className="px-5 py-3.5 text-stone-500">{tx.paymentMethod}</td>
                      <td
                        className={`px-5 py-3.5 text-right font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600'
                            : 'text-stone-900 dark:text-stone-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 dark:hover:bg-stone-800"
                            aria-label="Edit transaction"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            aria-label="Delete transaction"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-stone-100 dark:border-stone-800 px-5 py-3 text-xs text-stone-500">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
              total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTransaction={editingTx}
      />

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={() => deletingTx && deleteMutation.mutate(deletingTx.id)}
        title="Delete Transaction"
        description={`Are you sure you want to permanently delete "${deletingTx?.description}"? This action cannot be undone.`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
