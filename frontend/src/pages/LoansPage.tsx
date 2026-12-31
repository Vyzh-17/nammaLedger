import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  HandCoins,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Pencil,
  Trash2,
  IndianRupee,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { loansApi } from '../api/endpoints';
import { Button, Card, ConfirmDialog, EmptyState, Modal, Skeleton } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateInput, formatMoney, toPaise, toRupeesInput } from '../utils/format';
import type { LoanRecord } from '../types';

export function LoansPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currency = user?.currencyPreference ?? 'INR';

  const [directionFilter, setDirectionFilter] = useState<'' | 'lent' | 'borrowed'>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'open' | 'partial' | 'settled'>('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [direction, setDirection] = useState<'lent' | 'borrowed'>('lent');
  const [personName, setPersonName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(formatDateInput());
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Repayment modal state
  const [repayLoan, setRepayLoan] = useState<LoanRecord | null>(null);
  const [repayAmountStr, setRepayAmountStr] = useState('');
  const [repayNote, setRepayNote] = useState('');

  // Delete dialog state
  const [deletingLoan, setDeletingLoan] = useState<LoanRecord | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['loans', directionFilter, statusFilter],
    queryFn: () =>
      loansApi.list({
        direction: directionFilter || undefined,
        status: statusFilter || undefined,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amount = toPaise(amountStr);
      if (amount <= 0) throw new Error('Amount must be greater than zero');

      const payload = {
        direction,
        personName: personName.trim(),
        amount,
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        dueDate: dueDate ? new Date(`${dueDate}T12:00:00.000Z`).toISOString() : null,
        notes: notes.trim(),
      };

      if (editingLoan) return loansApi.update(editingLoan.id, payload);
      return loansApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['loans'] });
      showToast(editingLoan ? 'Record updated' : 'Record added');
      setModalOpen(false);
    },
    onError: (err) =>
      showToast(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to save', 'error'),
  });

  const repayMutation = useMutation({
    mutationFn: async () => {
      if (!repayLoan) throw new Error('No record selected');
      const amount = toPaise(repayAmountStr);
      if (amount <= 0) throw new Error('Repayment amount must be greater than zero');
      return loansApi.addRepayment(repayLoan.id, {
        amount,
        note: repayNote.trim(),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['loans'] });
      showToast('Repayment recorded');
      setRepayLoan(null);
    },
    onError: (err) =>
      showToast(err instanceof ApiError || err instanceof Error ? err.message : 'Failed to record repayment', 'error'),
  });

  const settleMutation = useMutation({
    mutationFn: (id: string) => loansApi.settle(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['loans'] });
      showToast('Marked as settled');
    },
    onError: (err) =>
      showToast(err instanceof ApiError ? err.message : 'Could not settle', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => loansApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['loans'] });
      showToast('Record deleted');
      setDeletingLoan(null);
    },
    onError: () => showToast('Failed to delete record', 'error'),
  });

  const openCreate = (defaultDir: 'lent' | 'borrowed' = 'lent') => {
    setEditingLoan(null);
    setDirection(defaultDir);
    setPersonName('');
    setAmountStr('');
    setDate(formatDateInput());
    setDueDate('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (loan: LoanRecord) => {
    setEditingLoan(loan);
    setDirection(loan.direction);
    setPersonName(loan.personName);
    setAmountStr(toRupeesInput(loan.amount));
    setDate(formatDateInput(loan.date));
    setDueDate(loan.dueDate ? formatDateInput(loan.dueDate) : '');
    setNotes(loan.notes);
    setModalOpen(true);
  };

  const openRepay = (loan: LoanRecord) => {
    setRepayLoan(loan);
    setRepayAmountStr(toRupeesInput(loan.remainingAmount));
    setRepayNote('');
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Lend &amp; Borrow
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Track money you lent to others and money you borrowed and need to pay back.
          </p>
        </div>

        <Button onClick={() => openCreate('lent')}>
          <Plus className="h-4 w-4" />
          Add Entry
        </Button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">To Receive (Money Lent)</span>
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-2 text-emerald-600">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600">
            {formatMoney(summary?.totalLentOutstanding ?? 0, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">To Pay Back (Borrowed)</span>
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-2 text-[#8B1E3F] dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#8B1E3F] dark:text-rose-300">
            {formatMoney(summary?.totalBorrowedOutstanding ?? 0, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Net Position</span>
            <div className="rounded-xl bg-stone-100 dark:bg-stone-800 p-2 text-stone-700 dark:text-stone-300">
              <HandCoins className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              (summary?.netPosition ?? 0) >= 0
                ? 'text-stone-900 dark:text-stone-100'
                : 'text-red-600'
            }`}
          >
            {formatMoney(summary?.netPosition ?? 0, currency)}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: '', label: 'All' },
              { id: 'lent', label: 'Money Lent (To Receive)' },
              { id: 'borrowed', label: 'Money Borrowed (To Pay Back)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id || 'all'}
              type="button"
              onClick={() => setDirectionFilter(item.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                directionFilter === item.id
                  ? 'bg-[#8B1E3F] text-white'
                  : 'bg-white dark:bg-[#1C1C20] border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | 'open' | 'partial' | 'settled')}
          className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1C20] px-3 py-1.5 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="partial">Partially Repaid</option>
          <option value="settled">Settled</option>
        </select>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : (data?.loans ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<HandCoins className="h-6 w-6" />}
            title="No lending or borrowing records"
            description="Keep track of money you lent to friends or borrowed and need to return."
            action={
              <Button onClick={() => openCreate('lent')}>
                <Plus className="h-4 w-4" />
                Add First Entry
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.loans.map((loan) => (
            <Card key={loan.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                      {loan.personName}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        loan.direction === 'lent'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-rose-50 text-[#8B1E3F] dark:bg-rose-950/50 dark:text-rose-300'
                      }`}
                    >
                      {loan.direction === 'lent' ? 'Lent' : 'Borrowed'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                        loan.status === 'settled'
                          ? 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                          : loan.status === 'partial'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                      }`}
                    >
                      {loan.status}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {formatDate(loan.date)}
                    {loan.dueDate ? ` • Due ${formatDate(loan.dueDate)}` : ''}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold tabular-nums text-stone-900 dark:text-stone-100">
                    {formatMoney(loan.amount, currency)}
                  </p>
                  {loan.status !== 'settled' && (
                    <p className="text-xs tabular-nums text-stone-500">
                      Remaining: {formatMoney(loan.remainingAmount, currency)}
                    </p>
                  )}
                </div>
              </div>

              {loan.notes && (
                <p className="text-xs text-stone-600 dark:text-stone-300">{loan.notes}</p>
              )}

              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      loan.status === 'settled' ? 'bg-emerald-600' : 'bg-[#8B1E3F]'
                    }`}
                    style={{ width: `${loan.percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-stone-500 tabular-nums">
                  <span>Repaid: {formatMoney(loan.repaidAmount, currency)}</span>
                  <span>{loan.percentage}%</span>
                </div>
              </div>

              {loan.repayments.length > 0 && (
                <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 p-2.5 space-y-1">
                  <p className="text-[11px] font-medium text-stone-500">Repayment History</p>
                  {loan.repayments.map((r) => (
                    <div key={r.id} className="flex justify-between text-xs text-stone-600 dark:text-stone-300">
                      <span>
                        {formatDate(r.date)}
                        {r.note ? ` — ${r.note}` : ''}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatMoney(r.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  {loan.status !== 'settled' && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => openRepay(loan)}>
                        <IndianRupee className="h-3.5 w-3.5" /> Record Payment
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => settleMutation.mutate(loan.id)}
                        disabled={settleMutation.isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Settle
                      </Button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(loan)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                    aria-label="Edit loan"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingLoan(loan)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    aria-label="Delete loan"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLoan ? 'Edit Entry' : 'Add Lending / Borrowing Entry'}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 dark:bg-stone-800 p-1">
            <button
              type="button"
              onClick={() => setDirection('lent')}
              className={`rounded-lg py-2 text-xs font-medium ${
                direction === 'lent'
                  ? 'bg-white dark:bg-[#1C1C20] text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              I Lent Money
            </button>
            <button
              type="button"
              onClick={() => setDirection('borrowed')}
              className={`rounded-lg py-2 text-xs font-medium ${
                direction === 'borrowed'
                  ? 'bg-white dark:bg-[#1C1C20] text-[#8B1E3F] dark:text-rose-300 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              I Borrowed Money
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Person Name
            </label>
            <input
              type="text"
              required
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder={direction === 'lent' ? 'Who did you lend to?' : 'Who did you borrow from?'}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              Due Date (optional)
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason or context..."
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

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

      {/* Record Repayment Modal */}
      <Modal
        open={Boolean(repayLoan)}
        onClose={() => setRepayLoan(null)}
        title={`Record Payment — ${repayLoan?.personName ?? ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            repayMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-xs text-stone-500">
            Remaining balance:{' '}
            <strong>{formatMoney(repayLoan?.remainingAmount ?? 0, currency)}</strong>
          </p>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Payment Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={repayAmountStr}
              onChange={(e) => setRepayAmountStr(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm font-semibold tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              Note (optional)
            </label>
            <input
              type="text"
              value={repayNote}
              onChange={(e) => setRepayNote(e.target.value)}
              placeholder="e.g., Paid via UPI"
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRepayLoan(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={repayMutation.isPending}>
              {repayMutation.isPending ? 'Saving...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingLoan)}
        onClose={() => setDeletingLoan(null)}
        onConfirm={() => deletingLoan && deleteMutation.mutate(deletingLoan.id)}
        title="Delete Entry"
        description={`Permanently delete the record for "${deletingLoan?.personName}"?`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
