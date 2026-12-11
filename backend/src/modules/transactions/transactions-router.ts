import { Router } from 'express';
import { FinanceScope, Prisma, TransactionType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error-handler.js';

export const transactionsRouter = Router();

const createTransactionSchema = z.object({
  date: z.string().min(1),
  type: z.nativeEnum(TransactionType),
  scope: z.nativeEnum(FinanceScope).default(FinanceScope.BUILDING),
  unitLabel: z.string().min(1).max(80).default('Cả tòa'),
  category: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  amount: z.number().positive('Số tiền phải lớn hơn 0'),
  paymentMethod: z.string().max(80).default('Chuyển khoản NH'),
  note: z.string().max(500).default(''),
});

const updateTransactionSchema = createTransactionSchema.partial();

function buildFilterWhere(query: Record<string, unknown>): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {};

  if (typeof query.q === 'string' && query.q.trim()) {
    const keyword = query.q.trim();
    where.OR = [
      { title: { contains: keyword, mode: 'insensitive' } },
      { note: { contains: keyword, mode: 'insensitive' } },
      { category: { contains: keyword, mode: 'insensitive' } },
      { unitLabel: { contains: keyword, mode: 'insensitive' } },
    ];
  }

  if (query.type === 'INCOME' || query.type === 'EXPENSE') {
    where.type = query.type;
  }

  if (query.scope === 'BUILDING' || query.scope === 'PERSONAL') {
    where.scope = query.scope;
  }

  if (typeof query.unitLabel === 'string' && query.unitLabel && query.unitLabel !== 'ALL') {
    where.unitLabel = query.unitLabel;
  }

  if (typeof query.category === 'string' && query.category && query.category !== 'ALL') {
    where.category = query.category;
  }

  if (query.year && !Number.isNaN(Number(query.year))) {
    where.year = Number(query.year);
  }

  if (query.month && !Number.isNaN(Number(query.month))) {
    where.month = Number(query.month);
  }

  if (typeof query.fromDate === 'string' && query.fromDate) {
    const start = new Date(query.fromDate);
    if (!Number.isNaN(start.getTime())) {
      where.date = { ...(where.date as Prisma.DateTimeFilter), gte: start };
    }
  }

  if (typeof query.toDate === 'string' && query.toDate) {
    const end = new Date(query.toDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      where.date = { ...(where.date as Prisma.DateTimeFilter), lte: end };
    }
  }

  return where;
}

transactionsRouter.get('/', async (req, res, next) => {
  try {
    const where = buildFilterWhere(req.query as Record<string, unknown>);
    const items = await prisma.transaction.findMany({
      where,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });

    const totalIncome = items
      .filter((item) => item.type === TransactionType.INCOME)
      .reduce((sum, item) => sum + item.amount, 0);
    const totalExpense = items
      .filter((item) => item.type === TransactionType.EXPENSE)
      .reduce((sum, item) => sum + item.amount, 0);

    res.json({
      items,
      summary: {
        count: items.length,
        totalIncome,
        totalExpense,
        netAmount: totalIncome - totalExpense,
      },
    });
  } catch (error) {
    next(error);
  }
});

transactionsRouter.get('/meta', async (_req, res, next) => {
  try {
    const [categories, unitLabels] = await Promise.all([
      prisma.transaction.findMany({
        distinct: ['category'],
        select: { category: true },
        orderBy: { category: 'asc' },
      }),
      prisma.transaction.findMany({
        distinct: ['unitLabel'],
        select: { unitLabel: true },
        orderBy: { unitLabel: 'asc' },
      }),
    ]);

    res.json({
      categories: categories.map((c) => c.category),
      unitLabels: unitLabels.map((u) => u.unitLabel),
    });
  } catch (error) {
    next(error);
  }
});

transactionsRouter.post('/', async (req, res, next) => {
  try {
    const data = createTransactionSchema.parse(req.body);
    const parsedDate = new Date(data.date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new AppError('Ngày giao dịch không hợp lệ', 400);
    }

    const created = await prisma.transaction.create({
      data: {
        date: parsedDate,
        year: parsedDate.getFullYear(),
        month: parsedDate.getMonth() + 1,
        type: data.type,
        scope: data.scope,
        unitLabel: data.unitLabel,
        category: data.category,
        title: data.title,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        note: data.note,
      },
    });

    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

transactionsRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID giao dịch không hợp lệ', 400);

    const data = updateTransactionSchema.parse(req.body);
    let parsedDate: Date | undefined;
    if (data.date) {
      parsedDate = new Date(data.date);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new AppError('Ngày giao dịch không hợp lệ', 400);
      }
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: {
        ...data,
        date: parsedDate,
        year: parsedDate ? parsedDate.getFullYear() : undefined,
        month: parsedDate ? parsedDate.getMonth() + 1 : undefined,
      },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

transactionsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID giao dịch không hợp lệ', 400);

    await prisma.transaction.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
