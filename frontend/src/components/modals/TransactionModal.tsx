import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Lock, Users } from 'lucide-react';
import { ApiError } from '../../api/client';
import { authApi, categoriesApi, transactionsApi } from '../../api/endpoints';
import { Button, Modal } from '../ui/Primitives';
import { useToast } from '../../context/ToastContext';
import { formatDateInput, toPaise, toRupeesInput } from '../../utils/format';
import type { Transaction } from '../../types';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Bank Transfer', 'Net Banking', 'Other'];

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  initialTransaction?: Transaction | null;
}

export function TransactionModal({ open, onClose, initialTransaction }: TransactionModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(formatDateInput());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [sharingMode, setSharingMode] = useState<'private' | 'shared'>('private');
  const [selectedParticipants, setSelectedParticipants] = useState<
    Array<{ userId: string; canEdit: boolean }>
  >([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [error, setError] = useState('');

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
    enabled: open,
  });

  const { data: membersData } = useQuery({
    queryKey: ['household-members'],
    queryFn: authApi.members,
    enabled: open,
  });

  useEffect(() => {
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmountStr(toRupeesInput(initialTransaction.amount));
      setCategory(initialTransaction.category);
      setDescription(initialTransaction.description);
      setDate(formatDateInput(initialTransaction.date));
      setPaymentMethod(initialTransaction.paymentMethod);
      setNotes(initialTransaction.notes ?? '');
      setSharingMode(initialTransaction.sharingMode);
    } else {
      setType('expense');
      setAmountStr('');
      setCategory('Food');
      setDescription('');
      setDate(formatDateInput());
      setPaymentMethod('UPI');
      setNotes('');
      setSharingMode('private');
      setSelectedParticipants([]);
    }
    setError('');
    setShowNewCategory(false);
    setNewCategoryName('');
  }, [initialTransaction, open]);

  const activeCategories =
    type === 'income' ? categoriesData?.income ?? [] : categoriesData?.expense ?? [];

  useEffect(() => {
    if (activeCategories.length > 0 && !activeCategories.some((c) => c.name === category)) {
      setCategory(activeCategories[0]!.name);
    }
  }, [type, activeCategories, category]);

  const createCategoryMutation = useMutation({
    mutationFn: categoriesApi.create,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      setCategory(res.category.name);
      setNewCategoryName('');
      setShowNewCategory(false);
      showToast(`Category "${res.category.name}" added`);
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Could not add category', 'error');
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amount = toPaise(amountStr);
      if (amount <= 0) {
        throw new Error('Please enter an amount greater than 0');
      }

      const payload = {
        type,
        amount,
        category,
        description: description.trim(),
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        paymentMethod,
        notes: notes.trim(),
        sharingMode: type === 'income' ? ('private' as const) : sharingMode,
        ...(type === 'expense' && sharingMode === 'shared'
          ? { participants: selectedParticipants }
          : {}),
      };

      if (initialTransaction) {
        return transactionsApi.update(initialTransaction.id, payload);
      }
      return transactionsApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
      void queryClient.invalidateQueries({ queryKey: ['shared-expenses'] });
      showToast(initialTransaction ? 'Transaction updated' : 'Transaction added');
      onClose();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Failed to save transaction');
    },
  });

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) => {
      const exists = prev.find((p) => p.userId === userId);
      if (exists) return prev.filter((p) => p.userId !== userId);
      return [...prev, { userId, canEdit: false }];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    saveMutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTransaction ? 'Edit Transaction' : 'Add Transaction'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900/60 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Type Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 dark:bg-stone-800 p-1">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                if (t === 'income') setSharingMode('private');
              }}
              className={`rounded-lg py-2 text-sm font-medium capitalize transition-colors ${
                type === t
                  ? t === 'expense'
                    ? 'bg-white dark:bg-[#1C1C20] text-[#8B1E3F] shadow-sm'
                    : 'bg-white dark:bg-[#1C1C20] text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
            Description
          </label>
          <input
            type="text"
            required
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., BigBasket groceries, Electricity bill"
            className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCategory((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8B1E3F] hover:underline"
              >
                <Plus className="h-3 w-3" /> Custom
              </button>
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
            >
              {activeCategories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showNewCategory && (
          <div className="flex gap-2 rounded-xl bg-stone-50 dark:bg-stone-900 p-2.5 border border-stone-200 dark:border-stone-800">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder={`New ${type} category name`}
              className="flex-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-sm"
            />
            <Button
              type="button"
              size="sm"
              disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
              onClick={() => createCategoryMutation.mutate({ name: newCategoryName.trim(), type })}
            >
              Add
            </Button>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
            Notes (optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any extra details..."
            className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none"
          />
        </div>

        {type === 'expense' && (
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Privacy & Sharing
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSharingMode('private')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  sharingMode === 'private'
                    ? 'border-[#8B1E3F] bg-[#F8EAEE] text-[#8B1E3F] dark:bg-[#8B1E3F]/20 dark:text-rose-200'
                    : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Keep Private
              </button>
              <button
                type="button"
                onClick={() => setSharingMode('shared')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  sharingMode === 'shared'
                    ? 'border-[#8B1E3F] bg-[#F8EAEE] text-[#8B1E3F] dark:bg-[#8B1E3F]/20 dark:text-rose-200'
                    : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Share Expense
              </button>
            </div>

            {sharingMode === 'shared' && (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Select household members who can view this expense:
                </p>
                {(membersData?.members ?? []).length === 0 ? (
                  <p className="text-xs text-stone-400 italic">
                    No other household members have joined yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {membersData?.members.map((m) => {
                      const checked = selectedParticipants.some((p) => p.userId === m.id);
                      return (
                        <label
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-stone-100 dark:border-stone-800 px-3 py-2 text-sm cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800/40"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleParticipant(m.id)}
                              className="rounded border-stone-300 text-[#8B1E3F] focus:ring-[#8B1E3F]"
                            />
                            <span className="font-medium text-stone-800 dark:text-stone-200">
                              {m.name}
                            </span>
                          </div>
                          <span className="text-xs text-stone-400">{m.email}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending
              ? 'Saving...'
              : initialTransaction
              ? 'Save Changes'
              : 'Add Transaction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
