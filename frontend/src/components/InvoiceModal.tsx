import { useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import { Check, Download, Image as ImageIcon, X } from 'lucide-react';
import type { PropertySetting, UnitBill } from '../types';
import { buildVietQrUrl, formatNumber, formatVnd } from '../utils/format';

type QrModeTab = 'TOTAL' | 'UTILITY_ONLY' | 'RENT_ONLY';

interface InvoiceModalProps {
  bill: UnitBill;
  year: number;
  month: number;
  property: PropertySetting;
  onClose: () => void;
}

export function InvoiceModal({
  bill,
  year,
  month,
  property,
  onClose,
}: InvoiceModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<QrModeTab>('TOTAL');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<'download' | 'copy-img' | null>(null);

  const rentRow = {
    label: 'Tiền thuê phòng',
    detail: `Tháng ${month}/${year}`,
    amount: bill.rentCost,
  };

  const utilityRows = [
    {
      label: 'Tiền điện',
      detail: `${formatNumber(bill.newElectricIndex)} - ${formatNumber(bill.oldElectricIndex)} = ${formatNumber(bill.kwhUsed)} kWh × ${formatNumber(bill.electricRate)}đ`,
      amount: bill.electricCost,
    },
    ...(bill.waterCost > 0
      ? [{ label: 'Tiền nước', detail: 'Trọn gói tháng', amount: bill.waterCost }]
      : []),
    ...(bill.trashCost > 0
      ? [{ label: 'Phí rác', detail: 'Hàng tháng', amount: bill.trashCost }]
      : []),
    ...(bill.elevatorCost > 0
      ? [{ label: 'Phí thang máy / dịch vụ', detail: 'Hàng tháng', amount: bill.elevatorCost }]
      : []),
    ...(bill.otherCost > 0
      ? [{ label: 'Chi phí khác', detail: bill.note || 'Phát sinh', amount: bill.otherCost }]
      : []),
  ];

  const rows =
    mode === 'RENT_ONLY'
      ? [rentRow]
      : mode === 'UTILITY_ONLY'
        ? utilityRows
        : [rentRow, ...utilityRows];

  const invoiceTotal = rows.reduce((sum, r) => sum + r.amount, 0);

  const modeTitle =
    mode === 'UTILITY_ONLY'
      ? 'Phiếu Điện Nước & Dịch vụ'
      : mode === 'RENT_ONLY'
        ? 'Phiếu Tiền Thuê Nhà'
        : 'Thông báo thanh toán tổng hợp';

  const transferNote =
    mode === 'UTILITY_ONLY'
      ? `Dien nuoc ${bill.unit.name} T${month}/${year}`
      : mode === 'RENT_ONLY'
        ? `Tien thue ${bill.unit.name} T${month}/${year}`
        : `Tien nha ${bill.unit.name} T${month}/${year}`;

  const dynamicQrUrl = buildVietQrUrl({
    bankCode: property.bankCode,
    accountNumber: property.bankAccountNumber,
    accountHolder: property.bankAccountHolder,
    amount: invoiceTotal,
    addInfo: transferNote,
  });

  function flashStatus(type: 'ok' | 'err', text: string) {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3000);
  }

  async function renderInvoiceBlob(): Promise<Blob> {
    if (!cardRef.current) {
      throw new Error('Không tìm thấy khung phiếu báo tiền');
    }
    const blob = await toBlob(cardRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      skipFonts: true,
      backgroundColor: '#ffffff',
    });
    if (!blob) {
      throw new Error('Trình duyệt không thể tạo ảnh PNG');
    }
    return blob;
  }

  async function handleDownloadPng() {
    setBusyAction('download');
    try {
      const blob = await renderInvoiceBlob();
      const suffix =
        mode === 'UTILITY_ONLY' ? 'DienNuoc' : mode === 'RENT_ONLY' ? 'TienThue' : 'Tong';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `Phieu-${suffix}-${bill.unit.code}-T${month}-${year}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flashStatus('ok', 'Đã tải ảnh phiếu PNG về máy!');
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Lỗi tải ảnh PNG');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyImage() {
    setBusyAction('copy-img');
    try {
      const blob = await renderInvoiceBlob();
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('Trình duyệt không hỗ trợ copy ảnh trực tiếp, hãy dùng nút Tải ảnh PNG');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      flashStatus('ok', 'Đã copy Ảnh phiếu — dán vào Zalo để gửi ngay!');
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Không thể copy ảnh vào Clipboard');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-4">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-slate-100 p-4 shadow-2xl">
        {/* Top actions */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-slate-900">
            Phiếu QR — {bill.unit.name} (T{month}/{year})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyImage}
              disabled={busyAction !== null}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60"
            >
              <ImageIcon className="h-4 w-4" />
              {busyAction === 'copy-img' ? 'Đang copy...' : 'Copy Ảnh'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={busyAction !== null}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-blue-700 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {busyAction === 'download' ? 'Đang tải...' : 'Tải ảnh PNG'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`mb-3 flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold ${
              statusMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <Check className="h-4 w-4 shrink-0" />
            {statusMsg.text}
          </div>
        )}

        {/* 3 QR Mode Selector Tabs */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 shadow-xs ring-1 ring-slate-200">
          {(
            [
              { key: 'TOTAL', label: 'QR Tổng cộng' },
              { key: 'UTILITY_ONLY', label: 'Điện nước & DV' },
              { key: 'RENT_ONLY', label: 'Chỉ tiền thuê' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMode(tab.key)}
              className={`min-h-10 rounded-xl px-2 py-1.5 text-sm font-bold transition ${
                mode === tab.key
                  ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Printable / Exportable Invoice Card */}
        <div
          ref={cardRef}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-sky-700 px-6 py-5 text-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-sky-100 uppercase">
                  {modeTitle} — Tháng {month}/{year}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold">{bill.unit.name}</h2>
                <p className="mt-0.5 text-sm text-sky-100">{property.address}</p>
              </div>
              <div className="rounded-xl bg-white/15 px-4 py-2 text-right backdrop-blur-sm">
                <p className="text-xs text-sky-100">Cần thanh toán</p>
                <p className="text-lg font-extrabold tabular-nums">{formatVnd(invoiceTotal)}</p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <table className="w-full text-sm sm:text-base">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="pb-2.5">STT</th>
                  <th className="pb-2.5">Khoản mục</th>
                  <th className="pb-2.5">Chi tiết</th>
                  <th className="pb-2.5 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={row.label}>
                    <td className="py-3 text-slate-400">{idx + 1}</td>
                    <td className="py-3 font-semibold text-slate-800">{row.label}</td>
                    <td className="py-3 text-sm text-slate-500">{row.detail}</td>
                    <td className="py-3 text-right font-bold text-slate-900 tabular-nums">
                      {formatVnd(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200">
                  <td colSpan={3} className="pt-4 text-base font-extrabold text-slate-800">
                    TỔNG CỘNG THANH TOÁN
                  </td>
                  <td className="pt-4 text-right text-xl font-extrabold text-sky-700 tabular-nums">
                    {formatVnd(invoiceTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>

            <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-sky-100 bg-sky-50/50 p-4 sm:flex-row">
              <div className="space-y-1 text-sm sm:text-base">
                <p className="text-xs font-bold tracking-wider text-sky-700 uppercase">
                  Quét mã VietQR (tự điền sẵn số tiền)
                </p>
                <p className="font-bold text-slate-800">{property.bankName}</p>
                <p className="text-slate-700">
                  Số TK:{' '}
                  <span className="font-mono font-bold text-sky-700">
                    {property.bankAccountNumber}
                  </span>
                </p>
                <p className="text-slate-700">
                  Chủ TK: <span className="font-semibold">{property.bankAccountHolder}</span>
                </p>
                <p className="text-xs text-slate-500">
                  Nội dung CK: <span className="font-semibold text-slate-700">{transferNote}</span>
                </p>
              </div>
              <div className="shrink-0 overflow-hidden rounded-2xl bg-white p-2 shadow-md ring-1 ring-sky-100">
                <img
                  src={dynamicQrUrl}
                  alt="Mã VietQR chuyển khoản"
                  crossOrigin="anonymous"
                  className="h-44 w-44 object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
