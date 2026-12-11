export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} ₫`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('vi-VN');
}

export function formatDateVn(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('vi-VN');
}

export function buildVietQrUrl(params: {
  bankCode: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  addInfo: string;
}): string {
  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.port === '5138'
      ? `http://${window.location.hostname}:3003/api`
      : '/api');
  const query = new URLSearchParams({
    bankCode: params.bankCode,
    accountNumber: params.accountNumber,
    accountHolder: params.accountHolder,
    amount: String(Math.round(params.amount)),
    addInfo: params.addInfo,
  });
  return `${apiBase}/settings/vietqr-proxy?${query.toString()}`;
}

export function exportTransactionsToCsv(
  rows: Array<{
    date: string;
    type: string;
    scope: string;
    unitLabel: string;
    category: string;
    title: string;
    amount: number;
    paymentMethod: string;
    note: string;
  }>,
  filename: string,
): void {
  const headers = [
    'Ngày',
    'Loại',
    'Phạm vi',
    'Đơn vị / Tầng',
    'Danh mục',
    'Nội dung',
    'Số tiền (VNĐ)',
    'Phương thức',
    'Ghi chú',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) =>
      [
        formatDateVn(r.date),
        r.type === 'INCOME' ? 'Thu' : 'Chi',
        r.scope === 'BUILDING' ? 'Tòa nhà' : 'Cá nhân',
        r.unitLabel,
        r.category,
        r.title,
        Math.round(r.amount),
        r.paymentMethod,
        r.note,
      ]
        .map(escapeCell)
        .join(','),
    ),
  ];

  // UTF-8 BOM ensures Excel opens Vietnamese characters cleanly
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
