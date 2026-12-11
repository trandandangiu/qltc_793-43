import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error-handler.js';

export const settingsRouter = Router();

const updatePropertySchema = z.object({
  buildingName: z.string().min(1).max(200),
  address: z.string().min(1).max(300),
  defaultElectricRate: z.number().min(0),
  bankCode: z.string().min(2).max(20),
  bankName: z.string().min(2).max(100),
  bankAccountNumber: z.string().min(4).max(40),
  bankAccountHolder: z.string().min(2).max(120),
  qrMode: z.enum(['DYNAMIC', 'CUSTOM_IMAGE']).optional().default('DYNAMIC'),
  customQrImage: z.string().max(4_000_000).optional().default(''),
});

const createUnitSchema = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(100),
  sortOrder: z.number().int().default(0),
  tenantName: z.string().max(120).default(''),
  defaultRent: z.number().min(0).default(0),
  defaultWater: z.number().min(0).default(0),
  defaultTrash: z.number().min(0).default(0),
  defaultElevator: z.number().min(0).default(0),
  defaultOther: z.number().min(0).default(0),
  isActive: z.boolean().default(true),
});

const updateUnitSchema = createUnitSchema.partial().omit({ code: true });

settingsRouter.get('/', async (_req, res, next) => {
  try {
    const [property, units] = await Promise.all([
      prisma.propertySetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
      prisma.unit.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
    ]);

    res.json({ property, units });
  } catch (error) {
    next(error);
  }
});

settingsRouter.put('/property', async (req, res, next) => {
  try {
    const data = updatePropertySchema.parse(req.body);
    const property = await prisma.propertySetting.upsert({
      where: { id: 1 },
      update: data,
      create: { id: 1, ...data },
    });
    res.json(property);
  } catch (error) {
    next(error);
  }
});

settingsRouter.post('/units', async (req, res, next) => {
  try {
    const data = createUnitSchema.parse(req.body);
    const existing = await prisma.unit.findUnique({ where: { code: data.code } });
    if (existing) {
      throw new AppError(`Mã tầng/phòng "${data.code}" đã tồn tại`, 409);
    }
    const unit = await prisma.unit.create({ data });
    res.status(201).json(unit);
  } catch (error) {
    next(error);
  }
});

settingsRouter.patch('/units/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    const data = updateUnitSchema.parse(req.body);
    const unit = await prisma.unit.update({ where: { id }, data });
    res.json(unit);
  } catch (error) {
    next(error);
  }
});

settingsRouter.delete('/units/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError('ID không hợp lệ', 400);

    await prisma.unit.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

/**
 * Proxy dynamic VietQR image with clean CORS headers so html-to-image
 * can always export/copy PNG reliably on localhost.
 */
settingsRouter.get('/vietqr-proxy', async (req, res, next) => {
  try {
    const bankCode = String(req.query.bankCode || 'VCB');
    const accountNumber = String(req.query.accountNumber || '');
    const accountHolder = String(req.query.accountHolder || '');
    const amount = String(req.query.amount || '0');
    const addInfo = String(req.query.addInfo || '');

    if (!accountNumber) throw new AppError('Thiếu số tài khoản', 400);

    const template = String(req.query.template || 'compact2');
    const query = new URLSearchParams({
      amount,
      addInfo,
      accountName: accountHolder,
    });
    const targetUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNumber)}-${encodeURIComponent(template)}.png?${query.toString()}`;
    const upstream = await fetch(targetUrl);
    if (!upstream.ok) {
      throw new AppError('Không thể tải ảnh VietQR động', 502);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buffer);
  } catch (error) {
    next(error);
  }
});
