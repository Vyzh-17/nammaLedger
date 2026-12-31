import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Target, Pencil, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { savingsApi } from '../api/endpoints';
import { Button, Card, ConfirmDialog, EmptyState, Modal, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateInput, formatMoney, toPaise, toRupeesInput } from '../utils/format';
import type { SavingsGoal } from '../types';

export function SavingsGoalsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currency = user?.currencyPreference ?? 'INR';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<SavingsGoal | null>(null);

  const [name, setName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [currentStr, setCurrentStr] = useState('0');
  const [targetDate, setTargetDate] = useState(formatDateInput());

  const { data, isLoading } = useQuery({
    queryKey: ['savings'],
    queryFn: savingsApi.list,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const targetAmount = toPaise(targetStr);
      const currentAmount = toPaise(currentStr || '0');
      if (targetAmount <= 0) throw new Error('Target amount must be greater than zero');
      if (currentAmount < 0) throw new Error('Current saved amount cannot be negative');

      const payload = {
        name: name.trim(),
        targetAmount,
        currentAmount,
        targetDate: new Date(`${targetDate}T12:00:00.000Z`).toISOString(),
      };

      if (editingGoal) return savingsApi.update(editingGoal.id, payload);
      return savingsApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['savings'] });
      showToast(editingGoal ? 'Savings goal updated' : 'Savings goal created');
      setModalOpen(false);
    },
    onError: (err) => {
      showToast(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to save goal', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => savingsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['savings'] });
      showToast('Savings goal deleted');
      setDeletingGoal(null);
    },
    onError: () => showToast('Failed to delete goal', 'error'),
  });

  const openCreate = () => {
    setEditingGoal(null);
    setName('');
    setTargetStr('');
    setCurrentStr('0');
    setTargetDate(formatDateInput());
    setModalOpen(true);
  };

  const openEdit = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setName(goal.name);
    setTargetStr(toRupeesInput(goal.targetAmount));
    setCurrentStr(toRupeesInput(goal.currentAmount));
    setTargetDate(formatDateInput(goal.targetDate));
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Savings Goals
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Private savings targets for your personal milestones.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Goal
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : (data?.goals ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target className="h-6 w-6" />}
            title="No savings goals yet"
            description="Create a goal for an emergency fund, new laptop, or family vacation."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Create Savings Goal
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.goals.map((goal) => (
            <Card key={goal.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {goal.name}
                  </h3>
                  <p className="text-xs text-stone-500">Target date: {formatDate(goal.targetDate)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                    aria-label="Edit goal"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingGoal(goal)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#8B1E3F] dark:text-rose-300">
                    {goal.percentage}% saved
                  </span>
                  <span className="tabular-nums text-stone-500">
                    {formatMoney(goal.currentAmount, currency)} /{' '}
                    {formatMoney(goal.targetAmount, currency)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${Math.min(100, goal.percentage)}%` }}
                  />
                </div>
                <p className="text-xs text-stone-500 tabular-nums">
                  {goal.remainingAmount > 0
                    ? `${formatMoney(goal.remainingAmount, currency)} left to reach target`
                    : 'Goal achieved!'}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Goal Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Emergency Fund, New Laptop"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                Target Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                Saved So Far (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={currentStr}
                onChange={(e) => setCurrentStr(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Target Date
            </label>
            <input
              type="date"
              required
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        onConfirm={() => deletingGoal && deleteMutation.mutate(deletingGoal.id)}
        title="Delete Savings Goal"
        description={`Are you sure you want to delete "${deletingGoal?.name}"?`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
