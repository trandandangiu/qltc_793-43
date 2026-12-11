import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Clock, Pencil, Plus, Trash2, Wallet, X } from 'lucide-react';
import { api } from '../api/client';
import type { FixedExpenseRecord, FixedExpenseStatus } from '../types';
import { formatDateVn, formatVnd } from '../utils/format';
import { usePersistedPeriod } from '../utils/storage';

const PERSONAL_CATEGORIES = [
  'Ăn uống',
  'Đi lại',
  'Giải trí & Đăng ký',
  'Sức khỏe',
  'Công việc & Phát triển',
  'Mua sắm',
  'Khác',
];

export function PersonalExpenseFab() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = usePersistedPeriod('qltc_personal_period');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Ăn uống');

  // Edit/Delete state for personal fixed expenses
  const [editingFixedId, setEditingFixedId] = useState<number | null>(null);
  const [editFixedDraft, setEditFixedDraft] = useState({ title: '', amount: 0, dueDay: 1 });
  const [deletingFixed, setDeletingFixed] = useState<FixedExpenseRecord | null>(null);

  const txQuery = useQuery({
    queryKey: ['personal-transactions', period.year, period.month],
    queryFn: () => api.getTransactions({ scope: 'PERSONAL', year: period.year, month: period.month }),
    enabled: open,
  });

  const fixedQuery = useQuery({
    queryKey: ['personal-fixed', period.year, period.month],
    queryFn: () => api.getMonthlyFixedExpenses(period.year, period.month),
    enabled: open,
  });

  const createTxMutation = useMutation({
    mutationFn: api.createTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal-transactions', period.year, period.month] });
      queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
      setTitle('');
      setAmount('');
    },
  });

  const deleteTxMutation = useMutation({
    mutationFn: api.deleteTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal-transactions', period.year, period.month] });
      queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
    },
  });

  const toggleFixedMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: FixedExpenseStatus }) =>
      api.updateFixedRecord(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal-fixed', period.year, period.month] });
      queryClient.invalidateQueries({ queryKey: ['fixed-expenses'] });
    },
  });

  const updateFixedTplMutation = useMutation({
    mutationFn: ({
      templateId,
      recordId,
      payload,
    }: {
      templateId: number;
      recordId: number;
      payload: { title: string; defaultAmount: number; dueDay: number };
    }) => api.updateFixedTemplate(templateId, { ...payload, recordId }),
    onSuccess: () => {
      setEditingFixedId(null);
      queryClient.invalidateQueries({ queryKey: ['personal-fixed', period.year, period.month] });
      queryClient.invalidateQueries({ queryKey: ['fixed-expenses'] });
    },
  });

  const deleteFixedMutation = useMutation({
    mutationFn: ({ id, deleteTemplate }: { id: number; deleteTemplate: boolean }) =>
      api.deleteFixedRecord(id, deleteTemplate),
    onSuccess: () => {
      setDeletingFixed(null);
      queryClient.invalidateQueries({ queryKey: ['personal-fixed', period.year, period.month] });
      queryClient.invalidateQueries({ queryKey: ['fixed-expenses'] });
    },
  });

  const personalFixedRecords =
    fixedQuery.data?.records.filter((r) => r.template.scope === 'PERSONAL') ?? [];
  const personalFixedTotal = personalFixedRecords.reduce((s, r) => s + r.amount, 0);
  const personalTxTotal = txQuery.data?.summary.totalExpense ?? 0;
  const grandTotal = personalFixedTotal + personalTxTotal;

  function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) return;

    const today = new Date();
    const dateStr =
      today.getFullYear() === period.year && today.getMonth() + 1 === period.month
        ? today.toISOString().slice(0, 10)
        : `${period.year}-${String(period.month).padStart(2, '0')}-01`;

    createTxMutation.mutate({
      date: dateStr,
      type: 'EXPENSE',
      scope: 'PERSONAL',
      unitLabel: 'Cá nhân',
      category,
      title: title.trim(),
      amount: num,
      paymentMethod: 'Tiền mặt / QR',
      note: '',
    });
  }

  function startEditFixed(rec: FixedExpenseRecord) {
    setEditingFixedId(rec.id);
    setEditFixedDraft({
      title: rec.template.title,
      amount: rec.amount,
      dueDay: rec.dueDay,
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Chi tiêu cá nhân"
        className="group fixed right-4 bottom-24 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/35 transition hover:scale-105 hover:shadow-xl lg:right-6 lg:bottom-6"
      >
        <Wallet className="h-6 w-6" />
        <span className="pointer-events-none absolute right-16 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition group-hover:opacity-100">
          Chi tiêu cá nhân
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <Wallet className="h-5 w-5" />
                <div>
                  <h2 className="text-base font-bold">Chi tiêu cá nhân</h2>
                  <p className="text-xs text-amber-100">Tách riêng hoàn toàn khỏi sổ Tòa nhà</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Persisted Period selector & Total */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <div>
                  <p className="text-xs font-semibold text-amber-800 uppercase">
                    Tổng chi cá nhân T{period.month}/{period.year}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-900 tabular-nums">
                    {formatVnd(grandTotal)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={period.month}
                    onChange={(e) => setPeriod({ month: Number(e.target.value) })}
                    className="rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        T{m}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={period.year}
                    onChange={(e) => setPeriod({ year: Number(e.target.value) })}
                    className="w-16 rounded-xl border border-amber-200 bg-white px-2 py-1.5 text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Minimal quick-add form */}
              <form onSubmit={handleQuickAdd} className="space-y-2.5 rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Ghi nhanh khoản chi cá nhân
                </p>
                <input
                  type="text"
                  placeholder="Mua gì / Chi gì? (VD: Cà phê, Đổ xăng...)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-amber-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Số tiền (VNĐ)"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold tabular-nums focus:border-amber-500 focus:outline-none"
                  />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    {PERSONAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={createTxMutation.isPending}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  Lưu chi cá nhân
                </button>
              </form>

              {/* Personal variable transactions */}
              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Chi phát sinh ({txQuery.data?.items.length ?? 0})
                </h3>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {txQuery.data?.items.length === 0 && (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Chưa có khoản chi phát sinh cá nhân trong tháng này.
                    </p>
                  )}
                  {txQuery.data?.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                      <div>
                        <p className="font-semibold text-slate-800">{item.title}</p>
                        <p className="text-xs text-slate-400">
                          {formatDateVn(item.date)} · {item.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-rose-600 tabular-nums">
                          -{formatVnd(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteTxMutation.mutate(item.id)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Xóa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Personal fixed expenses with Edit & Delete */}
              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Chi cố định cá nhân ({personalFixedRecords.length})
                </h3>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {personalFixedRecords.length === 0 && (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Chưa có khoản chi cố định cá nhân.
                    </p>
                  )}
                  {personalFixedRecords.map((rec) => {
                    const isEditing = editingFixedId === rec.id;
                    if (isEditing) {
                      return (
                        <div key={rec.id} className="space-y-2 bg-amber-50/50 p-3">
                          <input
                            type="text"
                            value={editFixedDraft.title}
                            onChange={(e) =>
                              setEditFixedDraft((p) => ({ ...p, title: e.target.value }))
                            }
                            className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={editFixedDraft.amount}
                              onChange={(e) =>
                                setEditFixedDraft((p) => ({
                                  ...p,
                                  amount: Number(e.target.value),
                                }))
                              }
                              className="min-h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold tabular-nums"
                            />
                            <input
                              type="number"
                              min={1}
                              max={31}
                              value={editFixedDraft.dueDay}
                              onChange={(e) =>
                                setEditFixedDraft((p) => ({
                                  ...p,
                                  dueDay: Number(e.target.value),
                                }))
                              }
                              className="min-h-9 w-16 rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-semibold"
                              title="Ngày đến hạn"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateFixedTplMutation.mutate({
                                  templateId: rec.templateId,
                                  recordId: rec.id,
                                  payload: {
                                    title: editFixedDraft.title.trim(),
                                    defaultAmount: editFixedDraft.amount,
                                    dueDay: editFixedDraft.dueDay,
                                  },
                                })
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                              title="Lưu"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingFixedId(null)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200 text-slate-600"
                              title="Hủy"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={rec.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{rec.template.title}</p>
                          <p className="text-xs text-slate-400">Ngày {rec.dueDay} hàng tháng</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-semibold text-slate-700 tabular-nums">
                            {formatVnd(rec.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              toggleFixedMutation.mutate({
                                id: rec.id,
                                status: rec.status === 'PAID' ? 'PENDING' : 'PAID',
                              })
                            }
                            className={`rounded-full p-1 ${
                              rec.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-400 hover:bg-amber-100 hover:text-amber-700'
                            }`}
                            title={rec.status === 'PAID' ? 'Đã thanh toán' : 'Đánh dấu đã thanh toán'}
                          >
                            {rec.status === 'PAID' ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Clock className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditFixed(rec)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                            title="Sửa khoản cố định"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingFixed(rec)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa khoản cố định"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Delete Fixed Expense Confirmation */}
          {deletingFixed && (
            <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 p-4">
              <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
                <h4 className="text-base font-bold text-slate-900">
                  Xóa "{deletingFixed.template.title}"?
                </h4>
                <p className="mt-1.5 text-xs text-slate-500">
                  Chọn xóa riêng tháng {period.month}/{period.year} hoặc xóa hẳn định kỳ hàng tháng.
                </p>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingFixed(null)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deleteFixedMutation.mutate({ id: deletingFixed.id, deleteTemplate: false })
                    }
                    className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900"
                  >
                    Xóa tháng này
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deleteFixedMutation.mutate({ id: deletingFixed.id, deleteTemplate: true })
                    }
                    className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                  >
                    Xóa hẳn định kỳ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
