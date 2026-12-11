import { Router } from 'express';
import { FinanceScope, FixedExpenseStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { MAX_MONTH, MAX_YEAR, MIN_MONTH, MIN_YEAR } from '../../config/constants.js';
import { AppError } from '../../middlewares/error-handler.js';

export const fixedExpensesRouter = Router();

const createTemplateSchema = z.object({
  scope: z.nativeEnum(FinanceScope).default(FinanceScope.PERSONAL),
  groupName: z.string().min(1).max(100),
  title: z.string().min(1).max(160),
  defaultAmount: z.number().min(0),
  dueDay: z.number().int().min(1).max(31).default(1),
  paymentMethod: z.string().max(80).default('Chuyển khoản NH'),
  note: z.string().max(300).default(''),
});

const updateRecordSchema = z.object({
  amount: z.number().min(0).optional(),
  status: z.nativeEnum(FixedExpenseStatus).optional(),
  paymentMethod: z.string().max(80).optional(),
  note: z.string().max(300).optional(),
});

const updateTemplateSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  defaultAmount: z.number().min(0).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
  recordId: z.number().int().optional(),
});

fixedExpensesRouter.get('/templates', async (_req, res, next) => {
  try {
    const templates = await prisma.fixedExpenseTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ scope: 'asc' }, { dueDay: 'asc' }, { title: 'asc' }],
    });
    res.json(templates);
  } catch (error) {
    next(error);
  }
});

fixedExpensesRouter.post('/templates', async (req, res, next) => {
  try {
    const data = createTemplateSchema.parse(req.body);
    const existing = await prisma.fixedExpenseTemplate.findUnique({
      where: { title: data.title },
    });
    if (existing) {
      throw new AppError(`Khoản chi cố định "${data.title}" đã tồn tại (chống trùng lặp)`, 409);
    }
    const created = await prisma.fixedExpenseTemplate.create({ data });
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

fixedExpensesRouter.delete('/templates/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    await prisma.fixedExpenseTemplate.update({
      where: { id },
      data: { isActive: false },
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

fixedExpensesRouter.patch('/templates/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    const data = updateTemplateSchema.parse(req.body);
    const updated = await prisma.fixedExpenseTemplate.update({
      where: { id },
      data: {
        title: data.title,
        defaultAmount: data.defaultAmount,
        dueDay: data.dueDay,
      },
    });

    if (data.recordId) {
      await prisma.fixedExpenseRecord.update({
        where: { id: data.recordId },
        data: {
          amount: data.defaultAmount,
          dueDay: data.dueDay,
        },
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

/**
 * Fetch monthly fixed-expense checklist; automatically materializes missing records
 * from active templates without creating duplicates.
 */
fixedExpensesRouter.get('/monthly/:year/:month', async (req, res, next) => {
  try {
    const year = Number(req.params.year);
    const month = Number(req.params.month);
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      year < MIN_YEAR ||
      year > MAX_YEAR ||
      month < MIN_MONTH ||
      month > MAX_MONTH
    ) {
      throw new AppError('Năm hoặc tháng không hợp lệ', 400);
    }

    const activeTemplates = await prisma.fixedExpenseTemplate.findMany({
      where: { isActive: true },
    });

    for (const tpl of activeTemplates) {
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
          status: FixedExpenseStatus.PENDING,
        },
      });
    }

    const records = await prisma.fixedExpenseRecord.findMany({
      where: { year, month },
      include: { template: true },
      orderBy: [{ template: { scope: 'asc' } }, { dueDay: 'asc' }],
    });

    const totalAmount = records.reduce((sum, r) => sum + r.amount, 0);
    const paidAmount = records
      .filter((r) => r.status === FixedExpenseStatus.PAID)
      .reduce((sum, r) => sum + r.amount, 0);
    const remainingAmount = totalAmount - paidAmount;
    const progressPercent =
      totalAmount > 0 ? Number(((paidAmount / totalAmount) * 100).toFixed(1)) : 0;

    res.json({
      year,
      month,
      records,
      summary: {
        totalAmount,
        paidAmount,
        remainingAmount,
        progressPercent,
        buildingTotal: records
          .filter((r) => r.template.scope === FinanceScope.BUILDING)
          .reduce((sum, r) => sum + r.amount, 0),
        personalTotal: records
          .filter((r) => r.template.scope === FinanceScope.PERSONAL)
          .reduce((sum, r) => sum + r.amount, 0),
      },
    });
  } catch (error) {
    next(error);
  }
});

fixedExpensesRouter.patch('/records/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID bản ghi không hợp lệ', 400);

    const data = updateRecordSchema.parse(req.body);
    const updated = await prisma.fixedExpenseRecord.update({
      where: { id },
      data: {
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        note: data.note,
        status: data.status,
        paidAt:
          data.status === FixedExpenseStatus.PAID
            ? new Date()
            : data.status
              ? null
              : undefined,
      },
      include: { template: true },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

fixedExpensesRouter.delete('/records/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID bản ghi không hợp lệ', 400);

    const record = await prisma.fixedExpenseRecord.findUnique({ where: { id } });
    if (!record) throw new AppError('Không tìm thấy khoản chi cố định', 404);

    const deleteTemplate = req.query.deleteTemplate === 'true';
    await prisma.fixedExpenseRecord.delete({ where: { id } });

    if (deleteTemplate) {
      await prisma.fixedExpenseTemplate.update({
        where: { id: record.templateId },
        data: { isActive: false },
      });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
