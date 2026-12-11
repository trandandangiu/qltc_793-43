export type BillStatus = 'PAID' | 'UNPAID';
export type TransactionType = 'INCOME' | 'EXPENSE';
export type FinanceScope = 'BUILDING' | 'PERSONAL';
export type FixedExpenseStatus = 'PENDING' | 'PAID' | 'OVERDUE';

export interface PropertySetting {
  id: number;
  buildingName: string;
  address: string;
  defaultElectricRate: number;
  bankCode: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  qrMode: 'DYNAMIC' | 'CUSTOM_IMAGE';
  customQrImage: string;
}

export interface Unit {
  id: number;
  code: string;
  name: string;
  sortOrder: number;
  tenantName: string;
  defaultRent: number;
  defaultWater: number;
  defaultTrash: number;
  defaultElevator: number;
  defaultOther: number;
  isActive: boolean;
}

export interface UnitBill {
  id: number;
  cycleId: number;
  unitId: number;
  tenantName: string;
  oldElectricIndex: number;
  newElectricIndex: number;
  kwhUsed: number;
  electricRate: number;
  electricCost: number;
  waterCost: number;
  trashCost: number;
  elevatorCost: number;
  otherCost: number;
  rentCost: number;
  totalAmount: number;
  rentPaid: boolean;
  utilityPaid: boolean;
  status: BillStatus;
  paidAt: string | null;
  note: string;
  unit: Unit;
}

export interface BillingCycleSummary {
  id: number;
  year: number;
  month: number;
  totalCollected: number;
  totalPaid: number;
  paidCount: number;
  totalUnits: number;
  utilityDiff: number;
}

export interface ReconciliationItem {
  key: 'electric' | 'water' | 'service' | 'total';
  label: string;
  collected: number;
  actual: number;
  difference: number;
  diffPercent: number;
  status: 'SURPLUS' | 'BALANCED' | 'DEFICIT';
  statusLabel: string;
}

export interface BillingCycleDetailResponse {
  cycle: {
    id: number;
    year: number;
    month: number;
    actualElectricBill: number;
    actualWaterBill: number;
    actualServiceBill: number;
    note: string;
    unitBills: UnitBill[];
  };
  totals: {
    kwhUsed: number;
    electricCost: number;
    waterCost: number;
    trashCost: number;
    elevatorCost: number;
    otherCost: number;
    rentCost: number;
    totalAmount: number;
    paidAmount: number;
  };
  reconciliation: ReconciliationItem[];
  property: PropertySetting;
  linkedServiceItems?: Array<{
    id: number;
    title: string;
    amount: number;
    status: FixedExpenseStatus;
  }>;
}

export interface TransactionItem {
  id: number;
  date: string;
  year: number;
  month: number;
  type: TransactionType;
  scope: FinanceScope;
  unitLabel: string;
  category: string;
  title: string;
  amount: number;
  paymentMethod: string;
  note: string;
}

export interface TransactionsResponse {
  items: TransactionItem[];
  summary: {
    count: number;
    totalIncome: number;
    totalExpense: number;
    netAmount: number;
  };
}

export interface FixedExpenseTemplate {
  id: number;
  scope: FinanceScope;
  groupName: string;
  title: string;
  defaultAmount: number;
  dueDay: number;
  paymentMethod: string;
  isActive: boolean;
  note: string;
}

export interface FixedExpenseRecord {
  id: number;
  templateId: number;
  year: number;
  month: number;
  amount: number;
  dueDay: number;
  paymentMethod: string;
  status: FixedExpenseStatus;
  paidAt: string | null;
  note: string;
  template: FixedExpenseTemplate;
}

export interface MonthlyFixedExpensesResponse {
  year: number;
  month: number;
  records: FixedExpenseRecord[];
  summary: {
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
    progressPercent: number;
    buildingTotal: number;
    personalTotal: number;
  };
}

export interface MonthlyAnalyticsPoint {
  year: number;
  month: number;
  label: string;
  unitRevenue: number;
  unitPaidRevenue: number;
  totalBuildingIncome: number;
  totalBuildingExpense: number;
  buildingNetProfit: number;
  electricDiff: number;
  totalUtilityDiff: number;
  kwhByUnit: Record<string, number>;
}

export interface AnalyticsBreakdown {
  year: number;
  month: number;
  incomeItems: Array<{
    id: string;
    source: string;
    title: string;
    category: string;
    amount: number;
    paidAmount: number;
    rentPaid: boolean;
    utilityPaid: boolean;
  }>;
  expenseItems: Array<{
    id: string;
    source: string;
    title: string;
    category: string;
    amount: number;
  }>;
  utilityReconciliation: ReconciliationItem[];
}

export interface AnalyticsOverviewResponse {
  latest: MonthlyAnalyticsPoint | null;
  monthlyTrend: MonthlyAnalyticsPoint[];
  unitNames: string[];
  breakdown: AnalyticsBreakdown | null;
}
