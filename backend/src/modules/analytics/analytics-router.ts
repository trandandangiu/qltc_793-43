import { Router } from 'express';
import { FinanceScope, TransactionType } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import {
  calculateBillPaidAmount,
  calculateCycleReconciliation,
} from '../billing/billing-calculator.js';

export const analyticsRouter = Router();

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const reqYear = req.query.year ? Number(req.query.year) : undefined;
    const reqMonth = req.query.month ? Number(req.query.month) : undefined;

    const [cycles, transactions, fixedRecords, units] = await Promise.all([
      prisma.billingCycle.findMany({
        orderBy: [{ year: 'asc' }, { month: 'asc' }],
        include: {
          unitBills: {
            include: { unit: true },
            orderBy: { unit: { sortOrder: 'asc' } },
          },
        },
      }),
      prisma.transaction.findMany({
        where: { scope: FinanceScope.BUILDING },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
      prisma.fixedExpenseRecord.findMany({
        where: { template: { scope: FinanceScope.BUILDING } },
        include: { template: true },
      }),
      prisma.unit.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    const monthlyTrend = cycles.map((cycle) => {
      const label = `T${cycle.month}/${cycle.year}`;
      const unitRevenue = cycle.unitBills.reduce((s, b) => s + b.totalAmount, 0);
      const unitPaidRevenue = cycle.unitBills.reduce(
        (s, b) => s + calculateBillPaidAmount(b),
        0,
      );

      const extraBuildingIncome = transactions
        .filter(
          (t) =>
            t.year === cycle.year &&
            t.month === cycle.month &&
            t.type === TransactionType.INCOME,
        )
        .reduce((s, t) => s + t.amount, 0);

      const buildingTxExpense = transactions
        .filter(
          (t) =>
            t.year === cycle.year &&
            t.month === cycle.month &&
            t.type === TransactionType.EXPENSE,
        )
        .reduce((s, t) => s + t.amount, 0);

      const buildingFixedExpense = fixedRecords
        .filter((r) => r.year === cycle.year && r.month === cycle.month)
        .reduce((s, r) => s + r.amount, 0);

      // Service actual bill is linked directly from building fixed expenses (avoid double counting)
      const actualUtilityExpense = cycle.actualElectricBill + cycle.actualWaterBill;

      const totalBuildingIncome = unitRevenue + extraBuildingIncome;
      const totalBuildingExpense =
        actualUtilityExpense + buildingTxExpense + buildingFixedExpense;

      const reconciliation = calculateCycleReconciliation({
        bills: cycle.unitBills,
        actualElectricBill: cycle.actualElectricBill,
        actualWaterBill: cycle.actualWaterBill,
        actualServiceBill: buildingFixedExpense,
      });

      const electricDiff = reconciliation.find((r) => r.key === 'electric')?.difference ?? 0;
      const totalUtilityDiff = reconciliation.find((r) => r.key === 'total')?.difference ?? 0;

      const kwhByUnit: Record<string, number> = {};
      for (const bill of cycle.unitBills) {
        kwhByUnit[bill.unit.name] = bill.kwhUsed;
      }

      return {
        year: cycle.year,
        month: cycle.month,
        label,
        unitRevenue,
        unitPaidRevenue,
        totalBuildingIncome,
        totalBuildingExpense,
        buildingNetProfit: totalBuildingIncome - totalBuildingExpense,
        electricDiff,
        totalUtilityDiff,
        kwhByUnit,
      };
    });

    const selectedCycle =
      (reqYear && reqMonth
        ? cycles.find((c) => c.year === reqYear && c.month === reqMonth)
        : cycles[cycles.length - 1]) ?? null;

    const selectedSummary = selectedCycle
      ? monthlyTrend.find(
          (m) => m.year === selectedCycle.year && m.month === selectedCycle.month,
        ) ?? null
      : null;

    const breakdown = selectedCycle
      ? {
          year: selectedCycle.year,
          month: selectedCycle.month,
          incomeItems: [
            ...selectedCycle.unitBills.map((bill) => {
              const utilityTotal =
                bill.electricCost +
                bill.waterCost +
                bill.trashCost +
                bill.elevatorCost +
                bill.otherCost;
              const paidAmount = calculateBillPaidAmount(bill);
              return {
                id: `unit-${bill.id}`,
                source: bill.unit.name,
                title: `Tiền thuê (${Math.round(bill.rentCost).toLocaleString('vi-VN')}đ) + Điện nước (${Math.round(utilityTotal).toLocaleString('vi-VN')}đ)`,
                category: 'Thu theo tầng',
                amount: bill.totalAmount,
                paidAmount,
                rentPaid: bill.rentPaid,
                utilityPaid: bill.utilityPaid,
              };
            }),
            ...transactions
              .filter(
                (t) =>
                  t.year === selectedCycle.year &&
                  t.month === selectedCycle.month &&
                  t.type === TransactionType.INCOME,
              )
              .map((t) => ({
                id: `tx-in-${t.id}`,
                source: t.unitLabel,
                title: t.title,
                category: t.category,
                amount: t.amount,
                paidAmount: t.amount,
                rentPaid: true,
                utilityPaid: true,
              })),
          ],
          expenseItems: [
            ...(selectedCycle.actualElectricBill > 0
              ? [
                  {
                    id: 'actual-electric',
                    source: 'Cả tòa',
                    title: 'Hóa đơn Điện EVN thực tế',
                    category: 'Điện nước tổng',
                    amount: selectedCycle.actualElectricBill,
                  },
                ]
              : []),
            ...(selectedCycle.actualWaterBill > 0
              ? [
                  {
                    id: 'actual-water',
                    source: 'Cả tòa',
                    title: 'Hóa đơn Nước tổng thực tế',
                    category: 'Điện nước tổng',
                    amount: selectedCycle.actualWaterBill,
                  },
                ]
              : []),
            ...fixedRecords
              .filter(
                (r) => r.year === selectedCycle.year && r.month === selectedCycle.month,
              )
              .map((r) => ({
                id: `fixed-${r.id}`,
                source: 'Cả tòa',
                title: r.template.title,
                category: `Cố định (${r.template.groupName})`,
                amount: r.amount,
              })),
            ...transactions
              .filter(
                (t) =>
                  t.year === selectedCycle.year &&
                  t.month === selectedCycle.month &&
                  t.type === TransactionType.EXPENSE,
              )
              .map((t) => ({
                id: `tx-ex-${t.id}`,
                source: t.unitLabel,
                title: t.title,
                category: t.category,
                amount: t.amount,
              })),
          ],
          utilityReconciliation: calculateCycleReconciliation({
            bills: selectedCycle.unitBills,
            actualElectricBill: selectedCycle.actualElectricBill,
            actualWaterBill: selectedCycle.actualWaterBill,
            actualServiceBill: fixedRecords
              .filter((r) => r.year === selectedCycle.year && r.month === selectedCycle.month)
              .reduce((s, r) => s + r.amount, 0),
          }),
        }
      : null;

    res.json({
      latest: selectedSummary,
      monthlyTrend,
      unitNames: units.map((u) => u.name),
      breakdown,
    });
  } catch (error) {
    next(error);
  }
});
