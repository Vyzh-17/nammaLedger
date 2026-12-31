import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, PiggyBank, AlertTriangle, AlertCircle, Pencil, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { budgetsApi, categoriesApi } from '../api/endpoints';
import { Button, Card, ConfirmDialog, EmptyState, Modal, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatMoney, getCurrentMonthStr, toPaise, toRupeesInput } from '../utils/format';
import type { BudgetItem } from '../types';

export function BudgetsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currency = user?.currencyPreference ?? 'INR';

  const [month, setMonth] = useState(getCurrentMonthStr());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetItem | null>(null);
  const [deletingBudget, setDeletingBudget] = useState<BudgetItem | null>(null);

  const [category, setCategory] = useState('OVERALL');
  const [limitStr, setLimitStr] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => budgetsApi.list(month),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const monthlyLimit = toPaise(limitStr);
      if (monthlyLimit < 0) throw new Error('Budget limit cannot be negative');
      if (editingBudget) {
        return budgetsApi.update(editingBudget.id, { monthlyLimit });
      }
      return budgetsApi.upsert({ category, monthlyLimit, month });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
      showToast(editingBudget ? 'Budget updated' : 'Budget saved');
      setModalOpen(false);
    },
    onError: (err) => {
      showToast(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to save budget', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => budgetsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
      showToast('Budget deleted');
      setDeletingBudget(null);
    },
    onError: () => showToast('Failed to delete budget', 'error'),
  });

  const openCreate = () => {
    setEditingBudget(null);
    setCategory('OVERALL');
    setLimitStr('');
    setModalOpen(true);
  };

  const openEdit = (b: BudgetItem) => {
    setEditingBudget(b);
    setCategory(b.category);
    setLimitStr(toRupeesInput(b.monthlyLimit));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Monthly Budgets
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Track your private expense limits. Budgets are calculated from actual expenses only.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
          />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Set Budget
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : (data?.budgets ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<PiggyBank className="h-6 w-6" />}
            title="No budgets for this month"
            description="Set an overall monthly spending limit or category-specific budgets to stay on track."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Create First Budget
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.budgets.map((b) => (
            <Card key={b.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {b.category === 'OVERALL' ? 'Overall Monthly Limit' : b.category}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {b.month} • {b.percentage}% consumed
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                    aria-label="Edit budget"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingBudget(b)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    aria-label="Delete budget"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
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
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-stone-600 dark:text-stone-300">
                    Spent: <strong>{formatMoney(b.spent, currency)}</strong>
                  </span>
                  <span className="text-stone-500">
                    Limit: {formatMoney(b.monthlyLimit, currency)}
                  </span>
                </div>
              </div>

              {b.status === 'exceeded' && (
                <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Budget exceeded by {formatMoney(Math.abs(b.remaining), currency)}
                  </span>
                </div>
              )}

              {b.status === 'warning' && (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Approaching limit — {formatMoney(b.remaining, currency)} remaining
                  </span>
                </div>
              )}

              {b.status === 'ok' && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  {formatMoney(b.remaining, currency)} remaining
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBudget ? 'Edit Budget' : 'Set Monthly Budget'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingBudget && (
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                <option value="OVERALL">Overall Monthly Limit</option>
                {(categoriesData?.expense ?? []).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Monthly Limit (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={limitStr}
              onChange={(e) => setLimitStr(e.target.value)}
              placeholder="15000"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Budget'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        onConfirm={() => deletingBudget && deleteMutation.mutate(deletingBudget.id)}
        title="Delete Budget"
        description={`Remove the ${
          deletingBudget?.category === 'OVERALL' ? 'Overall' : deletingBudget?.category
        } budget for ${deletingBudget?.month}?`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
