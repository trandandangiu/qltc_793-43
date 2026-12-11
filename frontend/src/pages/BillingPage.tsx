import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  FileText,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { InvoiceModal } from '../components/InvoiceModal';
import type { UnitBill } from '../types';
import { formatNumber, formatVnd } from '../utils/format';

export function BillingPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<{ year: number; month: number } | null>(null);
  const [newIndexDrafts, setNewIndexDrafts] = useState<Record<number, number>>({});
  const [editingBill, setEditingBill] = useState<UnitBill | null>(null);
  const [actuals, setActuals] = useState({
    actualElectricBill: 0,
    actualWaterBill: 0,
    actualServiceBill: 0,
    note: '',
  });
  const [invoiceBill, setInvoiceBill] = useState<UnitBill | null>(null);
  const [newCycleOpen, setNewCycleOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [newCycleYear, setNewCycleYear] = useState(2026);
  const [newCycleMonth, setNewCycleMonth] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const cyclesQuery = useQuery({
    queryKey: ['billing-cycles'],
    queryFn: api.getCycles,
  });

  useEffect(() => {
    if (!selected && cyclesQuery.data && cyclesQuery.data.length > 0) {
      const latest = cyclesQuery.data[0];
      setSelected({ year: latest.year, month: latest.month });
      const nextMonth = latest.month === 12 ? 1 : latest.month + 1;
      const nextYear = latest.month === 12 ? latest.year + 1 : latest.year;
      setNewCycleYear(nextYear);
      setNewCycleMonth(nextMonth);
    }
  }, [cyclesQuery.data, selected]);

  const detailQuery = useQuery({
    queryKey: ['billing-detail', selected?.year, selected?.month],
    queryFn: () => api.getCycleDetail(selected!.year, selected!.month),
    enabled: Boolean(selected),
  });

  useEffect(() => {
    if (detailQuery.data) {
      const indexMap: Record<number, number> = {};
      for (const bill of detailQuery.data.cycle.unitBills) {
        indexMap[bill.id] = bill.newElectricIndex;
      }
      setNewIndexDrafts(indexMap);
      setActuals({
        actualElectricBill: detailQuery.data.cycle.actualElectricBill,
        actualWaterBill: detailQuery.data.cycle.actualWaterBill,
        actualServiceBill: detailQuery.data.cycle.actualServiceBill,
        note: detailQuery.data.cycle.note,
      });
    }
  }, [detailQuery.data]);

  function showToast(type: 'ok' | 'err', text: string) {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  }

  function invalidateAllBilling() {
    queryClient.invalidateQueries({ queryKey: ['billing-detail'] });
    queryClient.invalidateQueries({ queryKey: ['billing-cycles'] });
    queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
  }

  const createCycleMutation = useMutation({
    mutationFn: api.createCycle,
    onSuccess: (created) => {
      invalidateAllBilling();
      setSelected({ year: created.year, month: created.month });
      setNewCycleOpen(false);
      showToast('ok', `Đã tạo kỳ Tháng ${created.month}/${created.year} và tự kế thừa chỉ số cũ!`);
    },
    onError: (err) => showToast('err', err instanceof Error ? err.message : 'Lỗi tạo kỳ'),
  });

  const deleteCycleMutation = useMutation({
    mutationFn: api.deleteCycle,
    onSuccess: () => {
      setConfirmDeleteOpen(false);
      setSelected(null);
      invalidateAllBilling();
      showToast('ok', 'Đã xóa kỳ thanh toán thành công.');
    },
    onError: (err) => showToast('err', err instanceof Error ? err.message : 'Lỗi xóa kỳ'),
  });

  const saveBillMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Parameters<typeof api.updateUnitBill>[1];
    }) => api.updateUnitBill(id, payload),
    onSuccess: () => {
      invalidateAllBilling();
      setEditingBill(null);
      showToast('ok', 'Đã lưu và tự động cập nhật tiền điện & đối soát!');
    },
    onError: (err) => showToast('err', err instanceof Error ? err.message : 'Lỗi lưu hóa đơn'),
  });

  const togglePartMutation = useMutation({
    mutationFn: ({ id, part }: { id: number; part: 'rent' | 'utility' }) =>
      api.toggleUnitBillPart(id, part),
    onSuccess: () => invalidateAllBilling(),
  });

  const saveActualsMutation = useMutation({
    mutationFn: () => api.updateCycleActuals(detailQuery.data!.cycle.id, actuals),
    onSuccess: () => {
      invalidateAllBilling();
      showToast('ok', 'Đã cập nhật hóa đơn thực tế!');
    },
    onError: (err) => showToast('err', err instanceof Error ? err.message : 'Lỗi cập nhật'),
  });

  function handleQuickSaveIndex(bill: UnitBill) {
    const draftNewIndex = newIndexDrafts[bill.id];
    if (draftNewIndex === undefined || draftNewIndex === bill.newElectricIndex) return;
    if (draftNewIndex < bill.oldElectricIndex) {
      showToast('err', `Chỉ số mới (${draftNewIndex}) không được nhỏ hơn chỉ số cũ (${bill.oldElectricIndex})`);
      return;
    }
    saveBillMutation.mutate({
      id: bill.id,
      payload: {
        oldElectricIndex: bill.oldElectricIndex,
        newElectricIndex: draftNewIndex,
        electricRate: bill.electricRate,
        waterCost: bill.waterCost,
        trashCost: bill.trashCost,
        elevatorCost: bill.elevatorCost,
        otherCost: bill.otherCost,
        rentCost: bill.rentCost,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Chốt Điện Nước & Hóa đơn Tầng
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Chỉ cần gõ <strong>Số điện mới</strong> rồi nhấn Enter — mọi khoản còn lại tự tính gọn gàng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selected ? `${selected.year}-${selected.month}` : ''}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              setSelected({ year: y, month: m });
            }}
            className="min-h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 shadow-sm"
          >
            {cyclesQuery.data?.map((c) => (
              <option key={c.id} value={`${c.year}-${c.month}`}>
                Tháng {c.month}/{c.year} ({c.paidCount}/{c.totalUnits} đủ)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNewCycleOpen((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-blue-700"
          >
            <Plus className="h-4 w-4" />
            Tạo kỳ mới
          </button>

          {detailQuery.data && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              title="Xóa kỳ thanh toán hiện tại"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-semibold text-rose-600 shadow-xs ring-1 ring-rose-200 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              Xóa kỳ
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create New Cycle Strip */}
      {newCycleOpen && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            Tự kế thừa chỉ số điện cũ & đơn giá từng tầng:
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={12}
              value={newCycleMonth}
              onChange={(e) => setNewCycleMonth(Number(e.target.value))}
              className="w-18 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
              aria-label="Tháng"
            />
            <span className="text-slate-400">/</span>
            <input
              type="number"
              min={2020}
              max={2100}
              value={newCycleYear}
              onChange={(e) => setNewCycleYear(Number(e.target.value))}
              className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
              aria-label="Năm"
            />
          </div>
          <button
            type="button"
            disabled={createCycleMutation.isPending}
            onClick={() =>
              createCycleMutation.mutate({ year: newCycleYear, month: newCycleMonth })
            }
            className="min-h-10 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {createCycleMutation.isPending ? 'Đang tạo...' : 'Tạo kỳ'}
          </button>
        </div>
      )}

      {detailQuery.data && (
        <>
          {/* Mobile Senior-Friendly Card View (No horizontal scrolling on iPhone) */}
          <div className="space-y-4 md:hidden">
            <div className="flex items-center justify-between rounded-2xl border border-sky-100 bg-white/95 px-4 py-3 shadow-sm">
              <span className="text-base font-bold text-slate-800">
                Kỳ T{detailQuery.data.cycle.month}/{detailQuery.data.cycle.year}
              </span>
              <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                {formatVnd(detailQuery.data.totals.paidAmount)}
              </span>
            </div>

            {detailQuery.data.cycle.unitBills.map((bill) => {
              const draftNew = newIndexDrafts[bill.id] ?? bill.newElectricIndex;
              const isDirty = draftNew !== bill.newElectricIndex;
              const liveKwh = draftNew - bill.oldElectricIndex;
              const isInvalid = liveKwh < 0;
              const liveElectric = isInvalid ? 0 : Math.round(liveKwh * bill.electricRate);
              const liveUtility =
                liveElectric +
                bill.waterCost +
                bill.trashCost +
                bill.elevatorCost +
                bill.otherCost;
              const liveTotal = liveUtility + bill.rentCost;

              return (
                <div
                  key={bill.id}
                  className="space-y-3 rounded-3xl border border-sky-100 bg-white/95 p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBill(bill)}
                      className="text-left text-xl font-extrabold text-sky-700 underline decoration-sky-300 underline-offset-4"
                    >
                      {bill.unit.name}
                    </button>
                    <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                      {formatVnd(liveTotal)}
                    </p>
                  </div>

                  {/* Large Senior-Friendly Electric Meter Row */}
                  <div className="grid grid-cols-2 gap-3 rounded-2xl bg-sky-50/70 p-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">Số điện cũ</p>
                      <p className="mt-1 text-lg font-bold text-slate-700 tabular-nums">
                        {formatNumber(bill.oldElectricIndex)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-sky-700">
                        Tiêu thụ: {formatNumber(liveKwh)} kWh
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-sky-800">
                        Nhập số điện mới
                      </label>
                      <div className="mt-1 flex items-center gap-1.5">
                        <input
                          type="number"
                          value={draftNew}
                          onChange={(e) =>
                            setNewIndexDrafts((prev) => ({
                              ...prev,
                              [bill.id]: Number(e.target.value),
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleQuickSaveIndex(bill);
                          }}
                          className={`min-h-12 w-full rounded-xl border px-3 text-right text-lg font-extrabold tabular-nums ${
                            isInvalid
                              ? 'border-rose-400 bg-rose-50 text-rose-700'
                              : 'border-sky-300 bg-white text-slate-900'
                          }`}
                        />
                        {isDirty && !isInvalid && (
                          <button
                            type="button"
                            onClick={() => handleQuickSaveIndex(bill)}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm"
                          >
                            <Check className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm text-slate-600 tabular-nums">
                    <span>Điện nước & DV: <strong>{formatVnd(liveUtility)}</strong></span>
                    <span>Tiền nhà: <strong>{formatVnd(bill.rentCost)}</strong></span>
                  </div>

                  {/* Large Touch-Friendly Status & QR Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => togglePartMutation.mutate({ id: bill.id, part: 'utility' })}
                      className={`min-h-12 rounded-2xl text-sm font-bold transition ${
                        bill.utilityPaid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {bill.utilityPaid ? '✓ Đã thu Điện nước' : 'Thu Điện nước'}
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePartMutation.mutate({ id: bill.id, part: 'rent' })}
                      className={`min-h-12 rounded-2xl text-sm font-bold transition ${
                        bill.rentPaid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {bill.rentPaid ? '✓ Đã thu Tiền nhà' : 'Thu Tiền nhà'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInvoiceBill(bill)}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 text-base font-bold text-white shadow-md shadow-sky-600/25"
                  >
                    <FileText className="h-5 w-5" />
                    Mở Phiếu báo tiền & VietQR
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Clean Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-800">
                Tháng {detailQuery.data.cycle.month}/{detailQuery.data.cycle.year}
              </h2>
              <div className="text-sm font-semibold text-slate-600 tabular-nums">
                Thực thu:{' '}
                <span className="text-emerald-700">
                  {formatVnd(detailQuery.data.totals.paidAmount)}
                </span>{' '}
                / {formatVnd(detailQuery.data.totals.totalAmount)}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Tầng</th>
                    <th className="px-3 py-3 text-right">Số cũ</th>
                    <th className="px-3 py-3 text-right">Số mới (nhập)</th>
                    <th className="px-3 py-3 text-right">Tiêu thụ</th>
                    <th className="px-3 py-3 text-right">Điện + Nước + DV</th>
                    <th className="px-3 py-3 text-right">Tiền thuê</th>
                    <th className="px-3 py-3 text-right">Tổng cộng</th>
                    <th className="px-3 py-3 text-center">Đã thu (tách 2 phần)</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {detailQuery.data.cycle.unitBills.map((bill) => {
                    const draftNew = newIndexDrafts[bill.id] ?? bill.newElectricIndex;
                    const isDirty = draftNew !== bill.newElectricIndex;
                    const liveKwh = draftNew - bill.oldElectricIndex;
                    const isInvalid = liveKwh < 0;
                    const liveElectric = isInvalid ? 0 : Math.round(liveKwh * bill.electricRate);
                    const liveUtility =
                      liveElectric +
                      bill.waterCost +
                      bill.trashCost +
                      bill.elevatorCost +
                      bill.otherCost;
                    const liveTotal = liveUtility + bill.rentCost;

                    return (
                      <tr key={bill.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setEditingBill(bill)}
                            title="Bấm để xem & sửa chi tiết tầng"
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-left font-bold text-sky-700 transition hover:bg-sky-50 hover:underline"
                          >
                            <span>{bill.unit.name}</span>
                          </button>
                        </td>
                        <td className="px-3 py-3.5 text-right text-slate-500">
                          {formatNumber(bill.oldElectricIndex)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              value={draftNew}
                              onChange={(e) =>
                                setNewIndexDrafts((prev) => ({
                                  ...prev,
                                  [bill.id]: Number(e.target.value),
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleQuickSaveIndex(bill);
                              }}
                              className={`w-26 rounded-xl border px-2.5 py-1.5 text-right text-sm font-bold focus:outline-none ${
                                isInvalid
                                  ? 'border-rose-400 bg-rose-50 text-rose-700'
                                  : isDirty
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                                    : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-indigo-500 focus:bg-white'
                              }`}
                            />
                            {isDirty && !isInvalid && (
                              <button
                                type="button"
                                onClick={() => handleQuickSaveIndex(bill)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                                title="Lưu chỉ số mới"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-semibold ${
                            isInvalid ? 'text-rose-600' : 'text-slate-700'
                          }`}
                        >
                          {formatNumber(liveKwh)} kWh
                        </td>
                        <td className="px-3 py-3.5 text-right text-slate-700">
                          {formatVnd(liveUtility)}
                        </td>
                        <td className="px-3 py-3.5 text-right text-slate-700">
                          {formatVnd(bill.rentCost)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-extrabold text-indigo-700">
                          {formatVnd(liveTotal)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                togglePartMutation.mutate({ id: bill.id, part: 'utility' })
                              }
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                                bill.utilityPaid
                                  ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                  : 'bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-800'
                              }`}
                            >
                              {bill.utilityPaid ? '✓ Điện nước' : 'Điện nước'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                togglePartMutation.mutate({ id: bill.id, part: 'rent' })
                              }
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                                bill.rentPaid
                                  ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                  : 'bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-800'
                              }`}
                            >
                              {bill.rentPaid ? '✓ Tiền nhà' : 'Tiền nhà'}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingBill(bill)}
                              title="Chỉnh sửa chi tiết tầng"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setInvoiceBill(bill)}
                              title="Tạo phiếu báo tiền & QR"
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 px-3.5 text-xs font-bold text-white shadow-sm shadow-sky-600/20 hover:from-sky-700 hover:to-blue-700"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Phiếu QR
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50/80 font-bold tabular-nums">
                  <tr>
                    <td className="px-4 py-3 text-slate-800">TỔNG CỘNG</td>
                    <td colSpan={2} />
                    <td className="px-3 py-3 text-right text-slate-800">
                      {formatNumber(detailQuery.data.totals.kwhUsed)} kWh
                    </td>
                    <td className="px-3 py-3 text-right text-slate-800">
                      {formatVnd(
                        detailQuery.data.totals.electricCost +
                          detailQuery.data.totals.waterCost +
                          detailQuery.data.totals.trashCost +
                          detailQuery.data.totals.elevatorCost +
                          detailQuery.data.totals.otherCost,
                      )}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-800">
                      {formatVnd(detailQuery.data.totals.rentCost)}
                    </td>
                    <td className="px-3 py-3 text-right text-base text-indigo-700">
                      {formatVnd(detailQuery.data.totals.totalAmount)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Simplified Reconciliation Section */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-slate-800">Hóa đơn thực tế (EVN / Nước)</h3>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500">Điện EVN (VNĐ)</label>
                  <input
                    type="number"
                    value={actuals.actualElectricBill}
                    onChange={(e) =>
                      setActuals((p) => ({ ...p, actualElectricBill: Number(e.target.value) }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500">Nước tổng (VNĐ)</label>
                  <input
                    type="number"
                    value={actuals.actualWaterBill}
                    onChange={(e) =>
                      setActuals((p) => ({ ...p, actualWaterBill: Number(e.target.value) }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500">
                    Phí dịch vụ (tự link từ Chi phí cố định Tòa nhà T{detailQuery.data.cycle.month}/
                    {detailQuery.data.cycle.year})
                  </label>
                  <div className="mt-1 rounded-xl border border-red-100 bg-rose-50/50 px-3 py-2.5">
                    <p className="text-sm font-extrabold text-red-700 tabular-nums">
                      {formatVnd(detailQuery.data.cycle.actualServiceBill)}
                    </p>
                    {detailQuery.data.linkedServiceItems &&
                      detailQuery.data.linkedServiceItems.length > 0 && (
                        <div className="mt-1.5 space-y-0.5 border-t border-red-100/80 pt-1.5 text-[11px] text-slate-600">
                          {detailQuery.data.linkedServiceItems.map((item) => (
                            <div key={item.id} className="flex justify-between gap-2">
                              <span>{item.title}</span>
                              <span className="font-semibold tabular-nums">
                                {formatVnd(item.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saveActualsMutation.isPending}
                  onClick={() => saveActualsMutation.mutate()}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-slate-800 text-sm font-semibold text-white shadow-md shadow-slate-900/20 hover:from-slate-800 hover:to-slate-700"
                >
                  <Save className="h-4 w-4" />
                  Lưu & Đối soát
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:col-span-2">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-base font-bold text-slate-800">Đối soát Thu vs Hóa đơn thực tế</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Khoản mục</th>
                      <th className="px-4 py-3 text-right">Thu từ tầng</th>
                      <th className="px-4 py-3 text-right">Hóa đơn thực</th>
                      <th className="px-4 py-3 text-right">Chênh lệch</th>
                      <th className="px-4 py-3 text-center">Đánh giá</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {detailQuery.data.reconciliation.map((row) => (
                      <tr
                        key={row.key}
                        className={row.key === 'total' ? 'bg-slate-50/90 font-bold' : ''}
                      >
                        <td className="px-4 py-3 text-slate-800">{row.label}</td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatVnd(row.collected)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatVnd(row.actual)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold ${
                            row.difference < 0 ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {row.difference > 0 ? '+' : ''}
                          {formatVnd(row.difference)} ({row.diffPercent}%)
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              row.status === 'DEFICIT'
                                ? 'bg-rose-100 text-rose-700'
                                : row.status === 'SURPLUS'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {row.status === 'DEFICIT' && <AlertTriangle className="h-3.5 w-3.5" />}
                            {row.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Edit single unit bill modal (keeps main table clean) */}
      {editingBill && (
        <EditUnitBillModal
          bill={editingBill}
          saving={saveBillMutation.isPending}
          onClose={() => setEditingBill(null)}
          onSave={(payload) => saveBillMutation.mutate({ id: editingBill.id, payload })}
        />
      )}

      {/* Confirm Delete Cycle Modal */}
      {confirmDeleteOpen && detailQuery.data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">
              Xóa kỳ Tháng {detailQuery.data.cycle.month}/{detailQuery.data.cycle.year}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Hành động này sẽ xóa toàn bộ {detailQuery.data.cycle.unitBills.length} hóa đơn tầng và
              hóa đơn đối soát trong kỳ này. Không thể hoàn tác.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleteCycleMutation.isPending}
                onClick={() => deleteCycleMutation.mutate(detailQuery.data!.cycle.id)}
                className="min-h-10 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {deleteCycleMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa kỳ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {invoiceBill && detailQuery.data && (
        <InvoiceModal
          bill={invoiceBill}
          year={detailQuery.data.cycle.year}
          month={detailQuery.data.cycle.month}
          property={detailQuery.data.property}
          onClose={() => setInvoiceBill(null)}
        />
      )}
    </div>
  );
}

function EditUnitBillModal({
  bill,
  saving,
  onClose,
  onSave,
}: {
  bill: UnitBill;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: Parameters<typeof api.updateUnitBill>[1]) => void;
}) {
  const [form, setForm] = useState({
    oldElectricIndex: bill.oldElectricIndex,
    newElectricIndex: bill.newElectricIndex,
    electricRate: bill.electricRate,
    waterCost: bill.waterCost,
    trashCost: bill.trashCost,
    elevatorCost: bill.elevatorCost,
    otherCost: bill.otherCost,
    rentCost: bill.rentCost,
    note: bill.note,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Chỉnh sửa chi tiết — {bill.unit.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-500">Chỉ số điện cũ</label>
            <input
              type="number"
              value={form.oldElectricIndex}
              onChange={(e) => setForm((p) => ({ ...p, oldElectricIndex: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Chỉ số điện mới</label>
            <input
              type="number"
              value={form.newElectricIndex}
              onChange={(e) => setForm((p) => ({ ...p, newElectricIndex: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Đơn giá điện</label>
            <input
              type="number"
              value={form.electricRate}
              onChange={(e) => setForm((p) => ({ ...p, electricRate: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Tiền nước</label>
            <input
              type="number"
              value={form.waterCost}
              onChange={(e) => setForm((p) => ({ ...p, waterCost: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Phí rác</label>
            <input
              type="number"
              value={form.trashCost}
              onChange={(e) => setForm((p) => ({ ...p, trashCost: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Thang máy / DV</label>
            <input
              type="number"
              value={form.elevatorCost}
              onChange={(e) => setForm((p) => ({ ...p, elevatorCost: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Chi phí khác</label>
            <input
              type="number"
              value={form.otherCost}
              onChange={(e) => setForm((p) => ({ ...p, otherCost: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500">Tiền thuê</label>
            <input
              type="number"
              value={form.rentCost}
              onChange={(e) => setForm((p) => ({ ...p, rentCost: Number(e.target.value) }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3 font-semibold"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-500">Ghi chú</label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 px-3"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </div>
  );
}
