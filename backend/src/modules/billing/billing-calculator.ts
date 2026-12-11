import { RECONCILIATION_TOLERANCE_PERCENT } from '../../config/constants.js';

export interface UnitBillCalculationInput {
  oldElectricIndex: number;
  newElectricIndex: number;
  electricRate: number;
  waterCost: number;
  trashCost: number;
  elevatorCost: number;
  otherCost: number;
  rentCost: number;
}

export interface UnitBillCalculationResult {
  kwhUsed: number;
  electricCost: number;
  serviceCost: number;
  totalAmount: number;
}

export type ReconciliationStatus = 'SURPLUS' | 'BALANCED' | 'DEFICIT';

export interface ReconciliationItem {
  key: 'electric' | 'water' | 'service' | 'total';
  label: string;
  collected: number;
  actual: number;
  difference: number;
  diffPercent: number;
  status: ReconciliationStatus;
  statusLabel: string;
}

/**
 * Compute electric consumption and total amount for a unit bill.
 * Throws if newElectricIndex is smaller than oldElectricIndex to prevent typo bugs.
 */
export function calculateUnitBill(input: UnitBillCalculationInput): UnitBillCalculationResult {
  if (input.newElectricIndex < input.oldElectricIndex) {
    throw new Error('Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ');
  }

  const kwhUsed = Number((input.newElectricIndex - input.oldElectricIndex).toFixed(2));
  const electricCost = Math.round(kwhUsed * input.electricRate);
  const serviceCost = Math.round(input.trashCost + input.elevatorCost + input.otherCost);
  const totalAmount = Math.round(electricCost + input.waterCost + serviceCost + input.rentCost);

  return {
    kwhUsed,
    electricCost,
    serviceCost,
    totalAmount,
  };
}

function evaluateReconciliationRow(
  key: ReconciliationItem['key'],
  label: string,
  collected: number,
  actual: number,
): ReconciliationItem {
  const difference = Math.round(collected - actual);
  const diffPercent =
    actual > 0 ? Number(((difference / actual) * 100).toFixed(1)) : collected > 0 ? 100 : 0;

  let status: ReconciliationStatus = 'BALANCED';
  let statusLabel = 'Cân đối tốt';

  if (difference < 0 && Math.abs(diffPercent) > RECONCILIATION_TOLERANCE_PERCENT) {
    status = 'DEFICIT';
    statusLabel = 'Hụt ngân sách / Cần bù';
  } else if (difference < 0) {
    status = 'DEFICIT';
    statusLabel = 'Hụt nhẹ';
  } else if (difference > 0 && diffPercent > RECONCILIATION_TOLERANCE_PERCENT) {
    status = 'SURPLUS';
    statusLabel = 'Dư / An toàn';
  }

  return {
    key,
    label,
    collected: Math.round(collected),
    actual: Math.round(actual),
    difference,
    diffPercent,
    status,
    statusLabel,
  };
}

export interface CycleReconciliationInput {
  bills: Array<{
    electricCost: number;
    waterCost: number;
    trashCost: number;
    elevatorCost: number;
    otherCost: number;
  }>;
  actualElectricBill: number;
  actualWaterBill: number;
  actualServiceBill: number;
}

/**
 * Reconcile collected utility fees from all units against actual building bills.
 */
export function calculateCycleReconciliation(
  input: CycleReconciliationInput,
): ReconciliationItem[] {
  const collectedElectric = input.bills.reduce((sum, b) => sum + b.electricCost, 0);
  const collectedWater = input.bills.reduce((sum, b) => sum + b.waterCost, 0);
  const collectedService = input.bills.reduce(
    (sum, b) => sum + b.trashCost + b.elevatorCost + b.otherCost,
    0,
  );

  const totalCollected = collectedElectric + collectedWater + collectedService;
  const totalActual =
    input.actualElectricBill + input.actualWaterBill + input.actualServiceBill;

  return [
    evaluateReconciliationRow(
      'electric',
      'Điện sinh hoạt & kinh doanh',
      collectedElectric,
      input.actualElectricBill,
    ),
    evaluateReconciliationRow(
      'water',
      'Nước sinh hoạt toàn nhà',
      collectedWater,
      input.actualWaterBill,
    ),
    evaluateReconciliationRow(
      'service',
      'Phí dịch vụ (Rác, Thang máy, Khác)',
      collectedService,
      input.actualServiceBill,
    ),
    evaluateReconciliationRow(
      'total',
      'TỔNG CỘNG ĐỐI SOÁT',
      totalCollected,
      totalActual,
    ),
  ];
}

export type QrInvoiceMode = 'TOTAL' | 'UTILITY_ONLY' | 'RENT_ONLY';

export interface BillPaymentParts {
  electricCost: number;
  waterCost: number;
  trashCost: number;
  elevatorCost: number;
  otherCost: number;
  rentCost: number;
  rentPaid: boolean;
  utilityPaid: boolean;
}

/**
 * Compute how much of a unit bill has actually been collected when tenants
 * can pay utilities separately from rent.
 */
export function calculateBillPaidAmount(bill: BillPaymentParts): number {
  const utilityTotal =
    bill.electricCost + bill.waterCost + bill.trashCost + bill.elevatorCost + bill.otherCost;
  return Math.round((bill.rentPaid ? bill.rentCost : 0) + (bill.utilityPaid ? utilityTotal : 0));
}

/**
 * Compute invoice total for a selected QR payment mode.
 */
export function calculateQrModeTotal(
  bill: Omit<BillPaymentParts, 'rentPaid' | 'utilityPaid'>,
  mode: QrInvoiceMode,
): number {
  const utilityTotal =
    bill.electricCost + bill.waterCost + bill.trashCost + bill.elevatorCost + bill.otherCost;

  if (mode === 'UTILITY_ONLY') return Math.round(utilityTotal);
  if (mode === 'RENT_ONLY') return Math.round(bill.rentCost);
  return Math.round(utilityTotal + bill.rentCost);
}
