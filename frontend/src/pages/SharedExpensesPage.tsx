import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, Pencil, Trash2, Shield } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi, categoriesApi, sharedExpensesApi } from '../api/endpoints';
import { Button, Card, ConfirmDialog, EmptyState, Modal, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateInput, formatMoney, toPaise, toRupeesInput } from '../utils/format';
import type { SharedExpense } from '../types';

export function SharedExpensesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currency = user?.currencyPreference ?? 'INR';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SharedExpense | null>(null);
  const [deletingItem, setDeletingItem] = useState<SharedExpense | null>(null);

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState('Bills');
  const [date, setDate] = useState(formatDateInput());
  const [description, setDescription] = useState('');
  const [participants, setParticipants] = useState<Array<{ userId: string; canEdit: boolean }>>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['shared-expenses'],
    queryFn: sharedExpensesApi.list,
  });

  const { data: membersData } = useQuery({
    queryKey: ['household-members'],
    queryFn: authApi.members,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amount = toPaise(amountStr);
      if (amount <= 0) throw new Error('Amount must be greater than zero');
      if (participants.length === 0 && (!editingItem || editingItem.permissions.canManageParticipants)) {
        throw new Error('Select at least one participant');
      }

      if (editingItem) {
        return sharedExpensesApi.update(editingItem.id, {
          title: title.trim(),
          amount,
          category,
          date: new Date(`${date}T12:00:00.000Z`).toISOString(),
          description: description.trim(),
          ...(editingItem.permissions.canManageParticipants ? { participants } : {}),
        });
      }

      return sharedExpensesApi.create({
        title: title.trim(),
        amount,
        category,
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        description: description.trim(),
        participants,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shared-expenses'] });
      showToast(editingItem ? 'Shared expense updated' : 'Shared expense created');
      setModalOpen(false);
    },
    onError: (err) => {
      showToast(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to save', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sharedExpensesApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shared-expenses'] });
      showToast('Shared expense deleted');
      setDeletingItem(null);
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete', 'error');
    },
  });

  const openCreate = () => {
    setEditingItem(null);
    setTitle('');
    setAmountStr('');
    setCategory('Bills');
    setDate(formatDateInput());
    setDescription('');
    setParticipants([]);
    setModalOpen(true);
  };

  const openEdit = (item: SharedExpense) => {
    setEditingItem(item);
    setTitle(item.title);
    setAmountStr(toRupeesInput(item.amount));
    setCategory(item.category);
    setDate(formatDateInput(item.date));
    setDescription(item.description);
    setParticipants(item.participants.map((p) => ({ userId: p.userId, canEdit: p.canEdit })));
    setModalOpen(true);
  };

  const toggleParticipant = (userId: string) => {
    setParticipants((prev) =>
      prev.some((p) => p.userId === userId)
        ? prev.filter((p) => p.userId !== userId)
        : [...prev, { userId, canEdit: false }]
    );
  };

  const toggleCanEdit = (userId: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.userId === userId ? { ...p, canEdit: !p.canEdit } : p))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Shared Expenses
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Only explicitly selected participants can see each shared expense. Your private transactions remain hidden.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Share Expense
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (data?.sharedExpenses ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No shared expenses yet"
            description="Share an expense with selected family members without exposing your private history."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Share an Expense
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.sharedExpenses.map((item) => (
            <Card key={item.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {item.category} • {formatDate(item.date)} • Added by {item.createdBy.name}
                  </p>
                </div>
                <span className="text-lg font-bold tabular-nums text-[#8B1E3F] dark:text-rose-300">
                  {formatMoney(item.amount, currency)}
                </span>
              </div>

              {item.description && (
                <p className="text-sm text-stone-600 dark:text-stone-300">{item.description}</p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-stone-500 mr-1">Shared with:</span>
                {item.participants.map((p) => (
                  <span
                    key={p.userId}
                    className="inline-flex items-center gap-1 rounded-full bg-stone-100 dark:bg-stone-800 px-2.5 py-0.5 text-xs text-stone-700 dark:text-stone-300"
                  >
                    {p.name}
                    {p.canEdit && <Shield className="h-3 w-3 text-[#8B1E3F]" aria-label="Can edit" />}
                  </span>
                ))}
              </div>

              {(item.permissions.canEdit || item.permissions.canDelete) && (
                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  {item.permissions.canEdit && (
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                  {item.permissions.canDelete && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingItem(item)}
                      className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Shared Expense' : 'Share an Expense'}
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
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monthly Wi-Fi & Electricity"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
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
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums"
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
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            >
              {(categoriesData?.expense ?? []).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          {(!editingItem || editingItem.permissions.canManageParticipants) && (
            <div className="space-y-2 rounded-xl border border-stone-200 dark:border-stone-800 p-3.5">
              <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                Authorized Participants
              </p>
              {(membersData?.members ?? []).length === 0 ? (
                <p className="text-xs text-stone-400">No other members have joined yet.</p>
              ) : (
                membersData?.members.map((m) => {
                  const p = participants.find((item) => item.userId === m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-stone-100 dark:border-stone-800 px-3 py-2 text-sm"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(p)}
                          onChange={() => toggleParticipant(m.id)}
                          className="rounded border-stone-300 text-[#8B1E3F]"
                        />
                        <span>{m.name}</span>
                      </label>
                      {p && (
                        <label className="flex items-center gap-1.5 text-xs text-stone-500 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={p.canEdit}
                            onChange={() => toggleCanEdit(m.id)}
                            className="rounded border-stone-300 text-[#8B1E3F]"
                          />
                          Allow edit
                        </label>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => deletingItem && deleteMutation.mutate(deletingItem.id)}
        title="Delete Shared Expense"
        description={`Permanently delete "${deletingItem?.title}" for all participants?`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
