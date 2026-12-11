import { describe, expect, it } from 'vitest';
import {
  calculateBillPaidAmount,
  calculateCycleReconciliation,
  calculateQrModeTotal,
  calculateUnitBill,
} from '../modules/billing/billing-calculator.js';

describe('calculateUnitBill', () => {
  it('computes kWh, electric cost, and total amount accurately for Floor 3 (T12)', () => {
    const result = calculateUnitBill({
      oldElectricIndex: 7034,
      newElectricIndex: 7502,
      electricRate: 4000,
      waterCost: 400000,
      trashCost: 150000,
      elevatorCost: 200000,
      otherCost: 0,
      rentCost: 20000000,
    });

    expect(result.kwhUsed).toBe(468);
    expect(result.electricCost).toBe(1872000);
    expect(result.serviceCost).toBe(350000);
    expect(result.totalAmount).toBe(22622000);
  });

  it('throws when newElectricIndex is lower than oldElectricIndex', () => {
    expect(() =>
      calculateUnitBill({
        oldElectricIndex: 2398,
        newElectricIndex: 2359,
        electricRate: 4000,
        waterCost: 400000,
        trashCost: 0,
        elevatorCost: 400000,
        otherCost: 0,
        rentCost: 14000000,
      }),
    ).toThrow('Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ');
  });
});

describe('calculateCycleReconciliation', () => {
  it('detects electric deficit in Month 12 accurately', () => {
    const rows = calculateCycleReconciliation({
      bills: [
        { electricCost: 7432000, waterCost: 0, trashCost: 0, elevatorCost: 0, otherCost: 0 },
        { electricCost: 724000, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0 },
        { electricCost: 2168000, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0 },
        { electricCost: 1872000, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0 },
      ],
      actualElectricBill: 17076416,
      actualWaterBill: 1580375,
      actualServiceBill: 800000,
    });

    const electricRow = rows.find((r) => r.key === 'electric');
    const serviceRow = rows.find((r) => r.key === 'service');
    const totalRow = rows.find((r) => r.key === 'total');

    expect(electricRow?.collected).toBe(12196000);
    expect(electricRow?.difference).toBe(-4880416);
    expect(electricRow?.status).toBe('DEFICIT');

    expect(serviceRow?.collected).toBe(1250000);
    expect(serviceRow?.difference).toBe(450000);
    expect(serviceRow?.status).toBe('SURPLUS');

    expect(totalRow?.difference).toBe(-5010791);
    expect(totalRow?.status).toBe('DEFICIT');
  });
});

describe('split payment & QR modes', () => {
  const sampleBill = {
    electricCost: 1872000,
    waterCost: 400000,
    trashCost: 150000,
    elevatorCost: 200000,
    otherCost: 0,
    rentCost: 20000000,
  };

  it('calculates paid amount when only utilities are paid before rent', () => {
    expect(
      calculateBillPaidAmount({ ...sampleBill, rentPaid: false, utilityPaid: true }),
    ).toBe(2622000);
    expect(
      calculateBillPaidAmount({ ...sampleBill, rentPaid: true, utilityPaid: false }),
    ).toBe(20000000);
    expect(
      calculateBillPaidAmount({ ...sampleBill, rentPaid: true, utilityPaid: true }),
    ).toBe(22622000);
  });

  it('calculates correct QR invoice total for TOTAL, UTILITY_ONLY, and RENT_ONLY', () => {
    expect(calculateQrModeTotal(sampleBill, 'TOTAL')).toBe(22622000);
    expect(calculateQrModeTotal(sampleBill, 'UTILITY_ONLY')).toBe(2622000);
    expect(calculateQrModeTotal(sampleBill, 'RENT_ONLY')).toBe(20000000);
  });
});
