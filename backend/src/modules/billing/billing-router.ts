import { Router } from 'express';
import { BillStatus, FinanceScope } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { MAX_MONTH, MAX_YEAR, MIN_MONTH, MIN_YEAR } from '../../config/constants.js';
import { AppError } from '../../middlewares/error-handler.js';
import {
  calculateBillPaidAmount,
  calculateCycleReconciliation,
  calculateUnitBill,
} from './billing-calculator.js';

export const billingRouter = Router();

const createCycleSchema = z.object({
  year: z.number().int().min(MIN_YEAR).max(MAX_YEAR),
  month: z.number().int().min(MIN_MONTH).max(MAX_MONTH),
  note: z.string().max(500).optional().default(''),
});

const updateCycleActualsSchema = z.object({
  actualElectricBill: z.number().min(0),
  actualWaterBill: z.number().min(0),
  actualServiceBill: z.number().min(0),
  note: z.string().max(500).optional(),
});

const updateUnitBillSchema = z.object({
  tenantName: z.string().max(120).optional(),
  oldElectricIndex: z.number().min(0),
  newElectricIndex: z.number().min(0),
  electricRate: z.number().min(0),
  waterCost: z.number().min(0),
  trashCost: z.number().min(0),
  elevatorCost: z.number().min(0),
  otherCost: z.number().min(0),
  rentCost: z.number().min(0),
  status: z.nativeEnum(BillStatus).optional(),
  note: z.string().max(500).optional(),
});

billingRouter.get('/cycles', async (_req, res, next) => {
  try {
    const [cycles, buildingFixedRecords] = await Promise.all([
      prisma.billingCycle.findMany({
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        include: {
          unitBills: {
            include: { unit: true },
            orderBy: { unit: { sortOrder: 'asc' } },
          },
        },
      }),
      prisma.fixedExpenseRecord.findMany({
        where: { template: { scope: FinanceScope.BUILDING } },
        include: { template: true },
      }),
    ]);

    const summaries = cycles.map((cycle) => {
      const totalCollected = cycle.unitBills.reduce((s, b) => s + b.totalAmount, 0);
      const totalPaid = cycle.unitBills.reduce((s, b) => s + calculateBillPaidAmount(b), 0);
      const paidCount = cycle.unitBills.filter((b) => b.rentPaid && b.utilityPaid).length;
      const linkedServiceBill = buildingFixedRecords
        .filter((r) => r.year === cycle.year && r.month === cycle.month)
        .reduce((s, r) => s + r.amount, 0);
      const effectiveServiceBill =
        linkedServiceBill > 0 ? linkedServiceBill : cycle.actualServiceBill;
      const reconciliation = calculateCycleReconciliation({
        bills: cycle.unitBills,
        actualElectricBill: cycle.actualElectricBill,
        actualWaterBill: cycle.actualWaterBill,
        actualServiceBill: effectiveServiceBill,
      });
      const utilityDiff = reconciliation.find((r) => r.key === 'total')?.difference ?? 0;

      return {
        id: cycle.id,
        year: cycle.year,
        month: cycle.month,
        totalCollected,
        totalPaid,
        paidCount,
        totalUnits: cycle.unitBills.length,
        utilityDiff,
      };
    });

    res.json(summaries);
  } catch (error) {
    next(error);
  }
});

billingRouter.get('/cycles/:year/:month', async (req, res, next) => {
  try {
    const year = Number(req.params.year);
    const month = Number(req.params.month);
    if (!Number.isInteger(year) || !Number.isInteger(month)) {
      throw new AppError('Năm hoặc tháng không hợp lệ', 400);
    }

    const [cycle, property, activeBuildingTemplates] = await Promise.all([
      prisma.billingCycle.findUnique({
        where: { year_month: { year, month } },
        include: {
          unitBills: {
            include: { unit: true },
            orderBy: { unit: { sortOrder: 'asc' } },
          },
        },
      }),
      prisma.propertySetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
      prisma.fixedExpenseTemplate.findMany({
        where: { isActive: true, scope: FinanceScope.BUILDING },
      }),
    ]);

    if (!cycle) {
      throw new AppError(`Chưa có dữ liệu kỳ Tháng ${month}/${year}`, 404);
    }

    // Ensure building fixed expenses exist for this cycle's (year, month) so service reconciliation auto-links cleanly
    for (const tpl of activeBuildingTemplates) {
      await prisma.fixedExpenseRecord.upsert({
        where: { templateId_year_month: { templateId: tpl.id, year, month } },
        update: {},
        create: {
          templateId: tpl.id,
          year,
          month,
          amount: tpl.defaultAmount,
          dueDay: tpl.dueDay,
          paymentMethod: tpl.paymentMethod,
        },
      });
    }

    const buildingFixedRecords = await prisma.fixedExpenseRecord.findMany({
      where: { year, month, template: { scope: FinanceScope.BUILDING } },
      include: { template: true },
      orderBy: { dueDay: 'asc' },
    });

    const linkedServiceTotal = buildingFixedRecords.reduce((sum, r) => sum + r.amount, 0);
    const linkedServiceItems = buildingFixedRecords.map((r) => ({
      id: r.id,
      title: r.template.title,
      amount: r.amount,
      status: r.status,
    }));

    const reconciliation = calculateCycleReconciliation({
      bills: cycle.unitBills,
      actualElectricBill: cycle.actualElectricBill,
      actualWaterBill: cycle.actualWaterBill,
      actualServiceBill: linkedServiceTotal,
    });

    const totals = {
      kwhUsed: cycle.unitBills.reduce((s, b) => s + b.kwhUsed, 0),
      electricCost: cycle.unitBills.reduce((s, b) => s + b.electricCost, 0),
      waterCost: cycle.unitBills.reduce((s, b) => s + b.waterCost, 0),
      trashCost: cycle.unitBills.reduce((s, b) => s + b.trashCost, 0),
      elevatorCost: cycle.unitBills.reduce((s, b) => s + b.elevatorCost, 0),
      otherCost: cycle.unitBills.reduce((s, b) => s + b.otherCost, 0),
      rentCost: cycle.unitBills.reduce((s, b) => s + b.rentCost, 0),
      totalAmount: cycle.unitBills.reduce((s, b) => s + b.totalAmount, 0),
      paidAmount: cycle.unitBills.reduce((s, b) => s + calculateBillPaidAmount(b), 0),
    };

    res.json({
      cycle: { ...cycle, actualServiceBill: linkedServiceTotal },
      totals,
      reconciliation,
      property,
      linkedServiceItems,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Create a new monthly billing cycle and automatically carry over the latest
 * newElectricIndex of each active unit as this month's oldElectricIndex.
 */
billingRouter.post('/cycles', async (req, res, next) => {
  try {
    const { year, month, note } = createCycleSchema.parse(req.body);

    const existing = await prisma.billingCycle.findUnique({
      where: { year_month: { year, month } },
    });
    if (existing) {
      throw new AppError(`Kỳ Tháng ${month}/${year} đã tồn tại`, 409);
    }

    const [property, activeUnits, previousCycle] = await Promise.all([
      prisma.propertySetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
      prisma.unit.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      prisma.billingCycle.findFirst({
        where: {
          OR: [
            { year: { lt: year } },
            { year, month: { lt: month } },
          ],
        },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        include: { unitBills: true },
      }),
    ]);

    const prevBillByUnit = new Map(
      (previousCycle?.unitBills ?? []).map((bill) => [bill.unitId, bill]),
    );

    const createdCycle = await prisma.billingCycle.create({
      data: {
        year,
        month,
        actualElectricBill: 0,
        actualWaterBill: previousCycle?.actualWaterBill ?? 0,
        actualServiceBill: previousCycle?.actualServiceBill ?? 0,
        note,
        unitBills: {
          create: activeUnits.map((unit) => {
            const prevBill = prevBillByUnit.get(unit.id);
            const carryOverIndex = prevBill ? prevBill.newElectricIndex : 0;
            const calc = calculateUnitBill({
              oldElectricIndex: carryOverIndex,
              newElectricIndex: carryOverIndex,
              electricRate: property.defaultElectricRate,
              waterCost: unit.defaultWater,
              trashCost: unit.defaultTrash,
              elevatorCost: unit.defaultElevator,
              otherCost: unit.defaultOther,
              rentCost: unit.defaultRent,
            });

            return {
              unitId: unit.id,
              tenantName: unit.tenantName,
              oldElectricIndex: carryOverIndex,
              newElectricIndex: carryOverIndex,
              kwhUsed: calc.kwhUsed,
              electricRate: property.defaultElectricRate,
              electricCost: calc.electricCost,
              waterCost: unit.defaultWater,
              trashCost: unit.defaultTrash,
              elevatorCost: unit.defaultElevator,
              otherCost: unit.defaultOther,
              rentCost: unit.defaultRent,
              totalAmount: calc.totalAmount,
              status: BillStatus.UNPAID,
            };
          }),
        },
      },
      include: {
        unitBills: {
          include: { unit: true },
          orderBy: { unit: { sortOrder: 'asc' } },
        },
      },
    });

    res.status(201).json(createdCycle);
  } catch (error) {
    next(error);
  }
});

billingRouter.patch('/cycles/:id/actuals', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID kỳ thanh toán không hợp lệ', 400);

    const data = updateCycleActualsSchema.parse(req.body);
    const updated = await prisma.billingCycle.update({
      where: { id },
      data,
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

billingRouter.patch('/unit-bills/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID hóa đơn tầng không hợp lệ', 400);

    const data = updateUnitBillSchema.parse(req.body);
    let calc;
    try {
      calc = calculateUnitBill({
        oldElectricIndex: data.oldElectricIndex,
        newElectricIndex: data.newElectricIndex,
        electricRate: data.electricRate,
        waterCost: data.waterCost,
        trashCost: data.trashCost,
        elevatorCost: data.elevatorCost,
        otherCost: data.otherCost,
        rentCost: data.rentCost,
      });
    } catch (calcError) {
      throw new AppError(
        calcError instanceof Error ? calcError.message : 'Lỗi tính toán hóa đơn',
        400,
      );
    }

    const updated = await prisma.unitBill.update({
      where: { id },
      data: {
        tenantName: data.tenantName,
        oldElectricIndex: data.oldElectricIndex,
        newElectricIndex: data.newElectricIndex,
        kwhUsed: calc.kwhUsed,
        electricRate: data.electricRate,
        electricCost: calc.electricCost,
        waterCost: data.waterCost,
        trashCost: data.trashCost,
        elevatorCost: data.elevatorCost,
        otherCost: data.otherCost,
        rentCost: data.rentCost,
        totalAmount: calc.totalAmount,
        status: data.status,
        paidAt:
          data.status === BillStatus.PAID
            ? new Date()
            : data.status === BillStatus.UNPAID
              ? null
              : undefined,
        note: data.note,
      },
      include: { unit: true },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

billingRouter.patch('/unit-bills/:id/toggle-status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    const bill = await prisma.unitBill.findUnique({ where: { id } });
    if (!bill) throw new AppError('Không tìm thấy hóa đơn tầng', 404);

    const nextStatus =
      bill.status === BillStatus.PAID ? BillStatus.UNPAID : BillStatus.PAID;

    const updated = await prisma.unitBill.update({
      where: { id },
      data: {
        status: nextStatus,
        rentPaid: nextStatus === BillStatus.PAID,
        utilityPaid: nextStatus === BillStatus.PAID,
        paidAt: nextStatus === BillStatus.PAID ? new Date() : null,
      },
      include: { unit: true },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

const paymentPartSchema = z.object({
  part: z.enum(['rent', 'utility']),
});

billingRouter.patch('/unit-bills/:id/payment-part', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    const { part } = paymentPartSchema.parse(req.body);
    const bill = await prisma.unitBill.findUnique({ where: { id } });
    if (!bill) throw new AppError('Không tìm thấy hóa đơn tầng', 404);

    const nextRentPaid = part === 'rent' ? !bill.rentPaid : bill.rentPaid;
    const nextUtilityPaid = part === 'utility' ? !bill.utilityPaid : bill.utilityPaid;
    const nextStatus = nextRentPaid && nextUtilityPaid ? BillStatus.PAID : BillStatus.UNPAID;

    const updated = await prisma.unitBill.update({
      where: { id },
      data: {
        rentPaid: nextRentPaid,
        utilityPaid: nextUtilityPaid,
        status: nextStatus,
        paidAt: nextStatus === BillStatus.PAID ? new Date() : null,
      },
      include: { unit: true },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

billingRouter.delete('/cycles/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID kỳ thanh toán không hợp lệ', 400);

    const existing = await prisma.billingCycle.findUnique({ where: { id } });
    if (!existing) throw new AppError('Không tìm thấy kỳ thanh toán để xóa', 404);

    await prisma.billingCycle.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
