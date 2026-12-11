import type {
  AnalyticsOverviewResponse,
  BillingCycleDetailResponse,
  BillingCycleSummary,
  FinanceScope,
  FixedExpenseStatus,
  MonthlyFixedExpensesResponse,
  PropertySetting,
  TransactionItem,
  TransactionsResponse,
  TransactionType,
  Unit,
  UnitBill,
} from '../types';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.port === '5138'
    ? `http://${window.location.hostname}:3003/api`
    : '/api');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Lỗi API (${response.status})`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  // Analytics
  getAnalyticsOverview: (params?: { year?: number; month?: number }) => {
    const qs =
      params?.year && params?.month ? `?year=${params.year}&month=${params.month}` : '';
    return request<AnalyticsOverviewResponse>(`/analytics/overview${qs}`);
  },

  // Settings & Units
  getSettings: () => request<{ property: PropertySetting; units: Unit[] }>('/settings'),
  updateProperty: (payload: Omit<PropertySetting, 'id'>) =>
    request<PropertySetting>('/settings/property', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  createUnit: (payload: Omit<Unit, 'id'>) =>
    request<Unit>('/settings/units', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUnit: (id: number, payload: Partial<Omit<Unit, 'id' | 'code'>>) =>
    request<Unit>(`/settings/units/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Billing Cycles & Unit Bills
  getCycles: () => request<BillingCycleSummary[]>('/billing/cycles'),
  getCycleDetail: (year: number, month: number) =>
    request<BillingCycleDetailResponse>(`/billing/cycles/${year}/${month}`),
  createCycle: (payload: { year: number; month: number; note?: string }) =>
    request<{ id: number; year: number; month: number }>('/billing/cycles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCycle: (id: number) =>
    request<void>(`/billing/cycles/${id}`, {
      method: 'DELETE',
    }),
  updateCycleActuals: (
    id: number,
    payload: {
      actualElectricBill: number;
      actualWaterBill: number;
      actualServiceBill: number;
      note?: string;
    },
  ) =>
    request(`/billing/cycles/${id}/actuals`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateUnitBill: (
    id: number,
    payload: {
      tenantName?: string;
      oldElectricIndex: number;
      newElectricIndex: number;
      electricRate: number;
      waterCost: number;
      trashCost: number;
      elevatorCost: number;
      otherCost: number;
      rentCost: number;
      status?: 'PAID' | 'UNPAID';
      note?: string;
    },
  ) =>
    request<UnitBill>(`/billing/unit-bills/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleUnitBillStatus: (id: number) =>
    request<UnitBill>(`/billing/unit-bills/${id}/toggle-status`, {
      method: 'PATCH',
    }),
  toggleUnitBillPart: (id: number, part: 'rent' | 'utility') =>
    request<UnitBill>(`/billing/unit-bills/${id}/payment-part`, {
      method: 'PATCH',
      body: JSON.stringify({ part }),
    }),

  // Transactions
  getTransactions: (params: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') query.set(key, String(value));
    });
    const qs = query.toString();
    return request<TransactionsResponse>(`/transactions${qs ? `?${qs}` : ''}`);
  },
  getTransactionsMeta: () =>
    request<{ categories: string[]; unitLabels: string[] }>('/transactions/meta'),
  createTransaction: (payload: {
    date: string;
    type: TransactionType;
    scope: FinanceScope;
    unitLabel: string;
    category: string;
    title: string;
    amount: number;
    paymentMethod: string;
    note: string;
  }) =>
    request<TransactionItem>('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteTransaction: (id: number) =>
    request<void>(`/transactions/${id}`, { method: 'DELETE' }),

  // Fixed Expenses
  getMonthlyFixedExpenses: (year: number, month: number) =>
    request<MonthlyFixedExpensesResponse>(`/fixed-expenses/monthly/${year}/${month}`),
  createFixedTemplate: (payload: {
    scope: FinanceScope;
    groupName: string;
    title: string;
    defaultAmount: number;
    dueDay: number;
    paymentMethod: string;
    note?: string;
  }) =>
    request('/fixed-expenses/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteFixedTemplate: (id: number) =>
    request<void>(`/fixed-expenses/templates/${id}`, { method: 'DELETE' }),
  updateFixedTemplate: (
    id: number,
    payload: { title?: string; defaultAmount?: number; dueDay?: number; recordId?: number },
  ) =>
    request(`/fixed-expenses/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateFixedRecord: (
    id: number,
    payload: { amount?: number; status?: FixedExpenseStatus; note?: string },
  ) =>
    request(`/fixed-expenses/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFixedRecord: (id: number, deleteTemplate = false) =>
    request<void>(
      `/fixed-expenses/records/${id}${deleteTemplate ? '?deleteTemplate=true' : ''}`,
      { method: 'DELETE' },
    ),
};
