import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  Receipt,
  Repeat,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  FinanceScope,
  FixedExpenseRecord,
  FixedExpenseStatus,
  TransactionType,
} from '../types';
import { formatDateVn, formatVnd } from '../utils/format';
import { usePersistedPeriod } from '../utils/storage';

const QUICK_CATEGORIES = [
  'Sửa chữa',
  'Tiện ích',
  'Chuyển gia đình',
  'Tiền cọc',
  'Môi giới',
  'Dọn dẹp',
  'Vật tư',
  'Đăng ký định kỳ',
  'Đi lại',
  'Sức khỏe',
  'Hỗ trợ gia đình',
  'Khác',
];

const UNIT_OPTIONS = ['Cả tòa', 'Tầng G', 'Tầng 1', 'Tầng 2', 'Tầng 3', 'Tầng 4', 'Cá nhân'];

export function TransactionsPage() {
  const queryClient = useQueryClient();
  // Default to Fixed Expenses tab first as requested
  const [activeTab, setActiveTab] = useState<'fixed' | 'ledger'>('fixed');
  const [fixedPeriod, setFixedPeriod] = usePersistedPeriod('qltc_fixed_period');
  const [ledgerPeriod, setLedgerPeriod] = usePersistedPeriod('qltc_ledger_period');
  const [ledgerAllTime, setLedgerAllTime] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [deletingFixed, setDeletingFixed] = useState<FixedExpenseRecord | null>(null);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    type: 'EXPENSE' as TransactionType,
    scope: 'BUILDING' as FinanceScope,
    unitLabel: 'Cả tòa',
    category: 'Sửa chữa',
    title: '',
    amount: '',
    paymentMethod: 'Chuyển khoản NH',
    note: '',
  });

  const [tplForm, setTplForm] = useState({
    scope: 'BUILDING' as FinanceScope,
    groupName: 'Nhà ở & Tiện ích',
    title: '',
    defaultAmount: '',
    dueDay: 1,
    paymentMethod: 'Chuyển khoản NH',
  });
  const [errorMsg, setErrorMsg] = useState('');

  const txQuery = useQuery({
    queryKey: ['transactions-recent', ledgerAllTime, ledgerPeriod.year, ledgerPeriod.month, ledgerSearch],
    queryFn: () =>
      api.getTransactions({
        year: ledgerAllTime ? undefined : ledgerPeriod.year,
        month: ledgerAllTime ? undefined : ledgerPeriod.month,
        q: ledgerSearch.trim() || undefined,
      }),
  });

  const fixedQuery = useQuery({
    queryKey: ['fixed-expenses', fixedPeriod.year, fixedPeriod.month],
    queryFn: () => api.getMonthlyFixedExpenses(fixedPeriod.year, fixedPeriod.month),
    enabled: activeTab === 'fixed',
  });

  const createTxMutation = useMutation({
    mutationFn: api.createTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
      queryClient.invalidateQueries({ queryKey: ['transactions-archive'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      setForm((prev) => ({ ...prev, title: '', amount: '', note: '' }));
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Lỗi thêm giao dịch'),
  });

  const deleteTxMutation = useMutation({
    mutationFn: api.deleteTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
      queryClient.invalidateQueries({ queryKey: ['transactions-archive'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
  });

  const updateFixedMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: FixedExpenseStatus }) =>
      api.updateFixedRecord(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['fixed-expenses', fixedPeriod.year, fixedPeriod.month],
      });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
  });

  const deleteFixedMutation = useMutation({
    mutationFn: ({ id, deleteTemplate }: { id: number; deleteTemplate: boolean }) =>
      api.deleteFixedRecord(id, deleteTemplate),
    onSuccess: () => {
      setDeletingFixed(null);
      queryClient.invalidateQueries({
        queryKey: ['fixed-expenses', fixedPeriod.year, fixedPeriod.month],
      });
      queryClient.invalidateQueries({ queryKey: ['personal-fixed'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
  });

  const createTplMutation = useMutation({
    mutationFn: api.createFixedTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['fixed-expenses', fixedPeriod.year, fixedPeriod.month],
      });
      setTplForm((p) => ({ ...p, title: '', defaultAmount: '' }));
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Lỗi thêm mẫu cố định'),
  });

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(form.amount);
    if (!form.title.trim() || !numericAmount || numericAmount <= 0) {
      setErrorMsg('Vui lòng nhập nội dung và số tiền hợp lệ (> 0)');
      return;
    }
    createTxMutation.mutate({
      date: form.date,
      type: form.type,
      scope: form.scope,
      unitLabel: form.scope === 'PERSONAL' ? 'Cá nhân' : form.unitLabel,
      category: form.category,
      title: form.title.trim(),
      amount: numericAmount,
      paymentMethod: form.paymentMethod,
      note: form.note.trim(),
    });
  }

  function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(tplForm.defaultAmount);
    if (!tplForm.title.trim() || !numericAmount) {
      setErrorMsg('Vui lòng nhập tên khoản chi cố định và số tiền');
      return;
    }
    createTplMutation.mutate({
      scope: tplForm.scope,
      groupName: tplForm.groupName,
      title: tplForm.title.trim(),
      defaultAmount: numericAmount,
      dueDay: Number(tplForm.dueDay),
      paymentMethod: tplForm.paymentMethod,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Thu / Chi Nhanh & Chi phí Cố định
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Giao diện nhập liệu tối giản — ghi nhận trong vài giây, dễ dàng xóa hoặc điều chỉnh.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 rounded-2xl bg-sky-100/80 p-1.5 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('fixed')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
              activeTab === 'fixed'
                ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Repeat className="h-4 w-4" />
            Chi phí cố định
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
              activeTab === 'ledger'
                ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Receipt className="h-4 w-4" />
            Sổ Thu / Chi
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {activeTab === 'ledger' ? (
        <>
          {/* Minimal 1-Row Quick Add Form */}
          <form
            onSubmit={handleQuickSubmit}
            className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, type: 'EXPENSE' }))}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    form.type === 'EXPENSE'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Khoản Chi
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, type: 'INCOME' }))}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    form.type === 'INCOME'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Khoản Thu
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowMoreFields((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
              >
                {showMoreFields ? (
                  <>
                    Thu gọn <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    + Ngày / Ghi chú <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                placeholder="Nội dung (VD: Sửa ổ khóa T3, Chuyển mẹ đợt 1...)"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="min-h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:border-indigo-500 focus:outline-none sm:col-span-4"
              />
              <input
                type="number"
                placeholder="Số tiền (VNĐ)"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="min-h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums focus:border-indigo-500 focus:outline-none sm:col-span-2"
              />
              <select
                value={form.unitLabel}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((p) => ({
                    ...p,
                    unitLabel: val,
                    scope: val === 'Cá nhân' ? 'PERSONAL' : 'BUILDING',
                  }));
                }}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm sm:col-span-2"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm sm:col-span-2"
              >
                {QUICK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={createTxMutation.isPending}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 px-4 text-base font-bold text-white shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-blue-700 disabled:opacity-60 sm:col-span-2"
              >
                <Plus className="h-5 w-5" />
                Lưu ngay
              </button>
            </div>

            {showMoreFields && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
                <input
                  type="text"
                  placeholder="Ghi chú thêm (tùy chọn)..."
                  value={form.note}
                  onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                  className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2"
                />
              </div>
            )}
          </form>

          {/* Recent Transactions List with Period Filter */}
          {/* Mobile Senior-Friendly Cards for Fixed Expenses */}
          <div className="space-y-3 md:hidden">
            {fixedQuery.data?.records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-2xl border border-sky-100 bg-white/95 p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        rec.template.scope === 'BUILDING'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.template.scope === 'BUILDING' ? 'Tòa nhà' : 'Cá nhân'} · Ngày {rec.dueDay}
                    </span>
                    <p className="mt-1.5 text-lg font-extrabold text-slate-900">
                      {rec.template.title}
                    </p>
                  </div>
                  <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatVnd(rec.amount)}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateFixedMutation.mutate({
                        id: rec.id,
                        status: rec.status === 'PAID' ? 'PENDING' : 'PAID',
                      })
                    }
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
                      rec.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : rec.status === 'OVERDUE'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {rec.status === 'PAID' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : rec.status === 'OVERDUE' ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    {rec.status === 'PAID'
                      ? 'Đã thanh toán'
                      : rec.status === 'OVERDUE'
                        ? 'Quá hạn'
                        : 'Chờ thanh toán'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingFixed(rec)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                    title="Xóa"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-800">
                  Sổ Thu / Chi ({txQuery.data?.summary.count ?? 0})
                </h2>
                <button
                  type="button"
                  onClick={() => setLedgerAllTime((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    ledgerAllTime
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {ledgerAllTime ? 'Đang xem: Tất cả' : 'Xem theo kỳ'}
                </button>
                {!ledgerAllTime && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={ledgerPeriod.month}
                      onChange={(e) => setLedgerPeriod({ month: Number(e.target.value) })}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          Tháng {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={ledgerPeriod.year}
                      onChange={(e) => setLedgerPeriod({ year: Number(e.target.value) })}
                      className="w-18 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                    />
                  </div>
                )}
              </div>
              <input
                type="text"
                placeholder="Lọc nhanh từ khóa..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className="min-h-9 w-full rounded-xl border border-slate-200 px-3 text-xs focus:border-indigo-500 focus:outline-none sm:w-56"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Ngày</th>
                    <th className="px-4 py-3 text-left">Nội dung</th>
                    <th className="px-4 py-3 text-left">Tầng / Phạm vi</th>
                    <th className="px-4 py-3 text-left">Danh mục</th>
                    <th className="px-4 py-3 text-right">Số tiền</th>
                    <th className="px-4 py-3 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {txQuery.data?.items.slice(0, 20).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {formatDateVn(item.date)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{item.title}</p>
                        {item.note && <p className="text-xs text-slate-500">{item.note}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.scope === 'BUILDING'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.unitLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.category}</td>
                      <td
                        className={`px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums ${
                          item.type === 'INCOME' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {item.type === 'INCOME' ? '+' : '-'}
                        {formatVnd(item.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteTxMutation.mutate(item.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa giao dịch"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Fixed Expenses Checklist Tab with Delete Button */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <select
                value={fixedPeriod.month}
                onChange={(e) => setFixedPeriod({ month: Number(e.target.value) })}
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={fixedPeriod.year}
                onChange={(e) => setFixedPeriod({ year: Number(e.target.value) })}
                className="min-h-10 w-24 rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              />
            </div>

            {fixedQuery.data && (
              <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
                <div>
                  <p className="text-xs text-slate-500">Tổng cố định</p>
                  <p className="font-bold text-slate-900">
                    {formatVnd(fixedQuery.data.summary.totalAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Đã thanh toán</p>
                  <p className="font-bold text-emerald-600">
                    {formatVnd(fixedQuery.data.summary.paidAmount)} (
                    {fixedQuery.data.summary.progressPercent}%)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Còn lại</p>
                  <p className="font-bold text-amber-600">
                    {formatVnd(fixedQuery.data.summary.remainingAmount)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Senior-Friendly Cards for Fixed Expenses */}
          <div className="space-y-3 md:hidden">
            {fixedQuery.data?.records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-2xl border border-sky-100 bg-white/95 p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        rec.template.scope === 'BUILDING'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.template.scope === 'BUILDING' ? 'Tòa nhà' : 'Cá nhân'} · Ngày {rec.dueDay}
                    </span>
                    <p className="mt-1.5 text-lg font-extrabold text-slate-900">
                      {rec.template.title}
                    </p>
                  </div>
                  <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatVnd(rec.amount)}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateFixedMutation.mutate({
                        id: rec.id,
                        status: rec.status === 'PAID' ? 'PENDING' : 'PAID',
                      })
                    }
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
                      rec.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : rec.status === 'OVERDUE'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {rec.status === 'PAID' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : rec.status === 'OVERDUE' ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    {rec.status === 'PAID'
                      ? 'Đã thanh toán'
                      : rec.status === 'OVERDUE'
                        ? 'Quá hạn'
                        : 'Chờ thanh toán'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingFixed(rec)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                    title="Xóa"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Phạm vi</th>
                    <th className="px-4 py-3 text-left">Khoản chi định kỳ</th>
                    <th className="px-4 py-3 text-center">Ngày đến hạn</th>
                    <th className="px-4 py-3 text-right">Số tiền</th>
                    <th className="px-4 py-3 text-center">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fixedQuery.data?.records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            rec.template.scope === 'BUILDING'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {rec.template.scope === 'BUILDING' ? 'Tòa nhà' : 'Cá nhân'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {rec.template.title}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600">Ngày {rec.dueDay}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatVnd(rec.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateFixedMutation.mutate({
                              id: rec.id,
                              status: rec.status === 'PAID' ? 'PENDING' : 'PAID',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                            rec.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                              : rec.status === 'OVERDUE'
                                ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                          }`}
                        >
                          {rec.status === 'PAID' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : rec.status === 'OVERDUE' ? (
                            <AlertCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {rec.status === 'PAID'
                            ? 'Đã thanh toán'
                            : rec.status === 'OVERDUE'
                              ? 'Quá hạn'
                              : 'Chờ thanh toán'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingFixed(rec)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa khoản chi cố định"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleAddTemplate}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
          >
            <h3 className="mb-3 text-sm font-bold text-slate-800">
              Thêm khoản chi cố định mới
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={tplForm.scope}
                onChange={(e) =>
                  setTplForm((p) => ({ ...p, scope: e.target.value as FinanceScope }))
                }
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="BUILDING">Tòa nhà</option>
                <option value="PERSONAL">Cá nhân</option>
              </select>
              <input
                type="text"
                placeholder="Tên khoản chi..."
                value={tplForm.title}
                onChange={(e) => setTplForm((p) => ({ ...p, title: e.target.value }))}
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="number"
                placeholder="Số tiền (VNĐ)"
                value={tplForm.defaultAmount}
                onChange={(e) => setTplForm((p) => ({ ...p, defaultAmount: e.target.value }))}
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="number"
                min={1}
                max={31}
                placeholder="Ngày hạn"
                value={tplForm.dueDay}
                onChange={(e) => setTplForm((p) => ({ ...p, dueDay: Number(e.target.value) }))}
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                + Thêm định kỳ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Fixed Expense Modal */}
      {deletingFixed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Xóa khoản chi "{deletingFixed.template.title}"?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn muốn xóa riêng trong tháng {fixedPeriod.month}/{fixedPeriod.year} hay xóa hẳn để
              không tự lặp lại ở các tháng sau?
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingFixed(null)}
                className="min-h-10 rounded-xl border border-slate-200 px-3.5 text-sm font-semibold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() =>
                  deleteFixedMutation.mutate({ id: deletingFixed.id, deleteTemplate: false })
                }
                className="min-h-10 rounded-xl bg-amber-100 px-3.5 text-sm font-semibold text-amber-900 hover:bg-amber-200"
              >
                Chỉ xóa tháng này
              </button>
              <button
                type="button"
                onClick={() =>
                  deleteFixedMutation.mutate({ id: deletingFixed.id, deleteTemplate: true })
                }
                className="min-h-10 rounded-xl bg-rose-600 px-3.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Xóa hẳn định kỳ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
