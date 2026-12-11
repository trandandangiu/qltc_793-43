import { Hono } from 'hono';

type Bindings = {
  DB: D1Database;
};

const app = new Hono<{ Bindings: Bindings }>();

const RECONCILIATION_TOLERANCE_PERCENT = 2;

interface UnitRow {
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
  isActive: number;
}

interface UnitBillRow {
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
  rentPaid: number;
  utilityPaid: number;
  status: string;
  paidAt: string | null;
  note: string;
}

interface CycleRow {
  id: number;
  year: number;
  month: number;
  actualElectricBill: number;
  actualWaterBill: number;
  actualServiceBill: number;
  note: string;
}

interface FixedRecordJoined {
  id: number;
  templateId: number;
  year: number;
  month: number;
  amount: number;
  dueDay: number;
  paymentMethod: string;
  status: string;
  paidAt: string | null;
  note: string;
  tplScope: string;
  tplGroupName: string;
  tplTitle: string;
  tplDefaultAmount: number;
  tplDueDay: number;
  tplPaymentMethod: string;
  tplIsActive: number;
  tplNote: string;
}

function mapUnit(row: UnitRow) {
  return { ...row, isActive: Boolean(row.isActive) };
}

function mapUnitBill(row: UnitBillRow, unit: UnitRow) {
  return {
    ...row,
    rentPaid: Boolean(row.rentPaid),
    utilityPaid: Boolean(row.utilityPaid),
    unit: mapUnit(unit),
  };
}

function calcBillPaid(bill: {
  electricCost: number;
  waterCost: number;
  trashCost: number;
  elevatorCost: number;
  otherCost: number;
  rentCost: number;
  rentPaid: number | boolean;
  utilityPaid: number | boolean;
}): number {
  const utilityTotal =
    bill.electricCost + bill.waterCost + bill.trashCost + bill.elevatorCost + bill.otherCost;
  return Math.round(
    (Boolean(bill.rentPaid) ? bill.rentCost : 0) +
      (Boolean(bill.utilityPaid) ? utilityTotal : 0),
  );
}

function evalRecRow(
  key: 'electric' | 'water' | 'service' | 'total',
  label: string,
  collected: number,
  actual: number,
) {
  const difference = Math.round(collected - actual);
  const diffPercent =
    actual > 0 ? Number(((difference / actual) * 100).toFixed(1)) : collected > 0 ? 100 : 0;

  let status: 'SURPLUS' | 'BALANCED' | 'DEFICIT' = 'BALANCED';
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

function calcReconciliation(
  bills: UnitBillRow[],
  actualElectric: number,
  actualWater: number,
  actualService: number,
) {
  const collectedElectric = bills.reduce((s, b) => s + b.electricCost, 0);
  const collectedWater = bills.reduce((s, b) => s + b.waterCost, 0);
  const collectedService = bills.reduce((s, b) => s + b.trashCost + b.elevatorCost + b.otherCost, 0);
  return [
    evalRecRow('electric', 'Điện sinh hoạt & kinh doanh', collectedElectric, actualElectric),
    evalRecRow('water', 'Nước sinh hoạt toàn nhà', collectedWater, actualWater),
    evalRecRow('service', 'Phí dịch vụ (Rác, Thang máy, Khác)', collectedService, actualService),
    evalRecRow(
      'total',
      'TỔNG CỘNG ĐỐI SOÁT',
      collectedElectric + collectedWater + collectedService,
      actualElectric + actualWater + actualService,
    ),
  ];
}

async function ensureFixedRecordsForMonth(
  db: D1Database,
  year: number,
  month: number,
  scopeFilter?: string,
) {
  const sql = scopeFilter
    ? 'SELECT * FROM FixedExpenseTemplate WHERE isActive = 1 AND scope = ?'
    : 'SELECT * FROM FixedExpenseTemplate WHERE isActive = 1';
  const stmt = scopeFilter ? db.prepare(sql).bind(scopeFilter) : db.prepare(sql);
  const { results: templates } = await stmt.all<{
    id: number;
    defaultAmount: number;
    dueDay: number;
    paymentMethod: string;
  }>();

  if (templates.length > 0) {
    await db.batch(
      templates.map((tpl) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO FixedExpenseRecord (templateId, year, month, amount, dueDay, paymentMethod, status)
             VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`,
          )
          .bind(tpl.id, year, month, tpl.defaultAmount, tpl.dueDay, tpl.paymentMethod),
      ),
    );
  }
}

async function getProperty(db: D1Database) {
  await db.prepare('INSERT OR IGNORE INTO PropertySetting (id) VALUES (1)').run();
  return db.prepare('SELECT * FROM PropertySetting WHERE id = 1').first<Record<string, unknown>>();
}

// Health
app.get('/api/health', (c) => c.json({ status: 'ok', service: 'qltc-worker' }));

// ==================== SETTINGS ====================
app.get('/api/settings', async (c) => {
  const db = c.env.DB;
  const property = await getProperty(db);
  const { results: units } = await db
    .prepare('SELECT * FROM Unit ORDER BY sortOrder ASC, id ASC')
    .all<UnitRow>();
  return c.json({ property, units: units.map(mapUnit) });
});

app.put('/api/settings/property', async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.env.DB;
  await db
    .prepare(
      `UPDATE PropertySetting
       SET buildingName = ?, address = ?, defaultElectricRate = ?, bankCode = ?, bankName = ?, bankAccountNumber = ?, bankAccountHolder = ?, qrMode = ?, customQrImage = ?, updatedAt = datetime('now')
       WHERE id = 1`,
    )
    .bind(
      String(body.buildingName ?? ''),
      String(body.address ?? ''),
      Number(body.defaultElectricRate ?? 4000),
      String(body.bankCode ?? 'VCB'),
      String(body.bankName ?? 'Vietcombank (VCB)'),
      String(body.bankAccountNumber ?? ''),
      String(body.bankAccountHolder ?? ''),
      String(body.qrMode ?? 'DYNAMIC'),
      String(body.customQrImage ?? ''),
    )
    .run();
  return c.json(await getProperty(db));
});

app.post('/api/settings/units', async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.env.DB;
  const code = String(body.code ?? '').trim();
  const existing = await db.prepare('SELECT id FROM Unit WHERE code = ?').bind(code).first();
  if (existing) return c.json({ error: `Mã tầng/phòng "${code}" đã tồn tại` }, 409);

  const res = await db
    .prepare(
      `INSERT INTO Unit (code, name, sortOrder, tenantName, defaultRent, defaultWater, defaultTrash, defaultElevator, defaultOther, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      code,
      String(body.name ?? ''),
      Number(body.sortOrder ?? 0),
      String(body.tenantName ?? ''),
      Number(body.defaultRent ?? 0),
      Number(body.defaultWater ?? 0),
      Number(body.defaultTrash ?? 0),
      Number(body.defaultElevator ?? 0),
      Number(body.defaultOther ?? 0),
      body.isActive === false ? 0 : 1,
    )
    .run();

  const created = await db
    .prepare('SELECT * FROM Unit WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first<UnitRow>();
  return c.json(created ? mapUnit(created) : null, 201);
});

app.patch('/api/settings/units/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.env.DB;
  const current = await db.prepare('SELECT * FROM Unit WHERE id = ?').bind(id).first<UnitRow>();
  if (!current) return c.json({ error: 'Không tìm thấy tầng' }, 404);

  await db
    .prepare(
      `UPDATE Unit
       SET name = ?, sortOrder = ?, tenantName = ?, defaultRent = ?, defaultWater = ?, defaultTrash = ?, defaultElevator = ?, defaultOther = ?, isActive = ?, updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      body.name !== undefined ? String(body.name) : current.name,
      body.sortOrder !== undefined ? Number(body.sortOrder) : current.sortOrder,
      body.tenantName !== undefined ? String(body.tenantName) : current.tenantName,
      body.defaultRent !== undefined ? Number(body.defaultRent) : current.defaultRent,
      body.defaultWater !== undefined ? Number(body.defaultWater) : current.defaultWater,
      body.defaultTrash !== undefined ? Number(body.defaultTrash) : current.defaultTrash,
      body.defaultElevator !== undefined ? Number(body.defaultElevator) : current.defaultElevator,
      body.defaultOther !== undefined ? Number(body.defaultOther) : current.defaultOther,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : current.isActive,
      id,
    )
    .run();

  const updated = await db.prepare('SELECT * FROM Unit WHERE id = ?').bind(id).first<UnitRow>();
  return c.json(updated ? mapUnit(updated) : null);
});

app.delete('/api/settings/units/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM Unit WHERE id = ?').bind(id).run();
  return c.body(null, 204);
});

app.get('/api/settings/vietqr-proxy', async (c) => {
  const bankCode = c.req.query('bankCode') || 'VCB';
  const accountNumber = c.req.query('accountNumber') || '';
  const accountHolder = c.req.query('accountHolder') || '';
  const amount = c.req.query('amount') || '0';
  const addInfo = c.req.query('addInfo') || '';
  const template = c.req.query('template') || 'compact2';
  if (!accountNumber) return c.json({ error: 'Thiếu số tài khoản' }, 400);

  const query = new URLSearchParams({ amount, addInfo, accountName: accountHolder });
  const targetUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNumber)}-${encodeURIComponent(template)}.png?${query.toString()}`;
  const upstream = await fetch(targetUrl);
  if (!upstream.ok) return c.json({ error: 'Không thể tải VietQR' }, 502);

  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('content-type') || 'image/png',
      'Cache-Control': 'public, max-age=300',
    },
  });
});

// ==================== BILLING ====================
app.get('/api/billing/cycles', async (c) => {
  const db = c.env.DB;
  const [{ results: cycles }, { results: allBills }, { results: buildingFixed }] =
    await Promise.all([
      db.prepare('SELECT * FROM BillingCycle ORDER BY year DESC, month DESC').all<CycleRow>(),
      db.prepare('SELECT * FROM UnitBill').all<UnitBillRow>(),
      db
        .prepare(
          `SELECT r.year, r.month, r.amount FROM FixedExpenseRecord r
           JOIN FixedExpenseTemplate t ON t.id = r.templateId
           WHERE t.scope = 'BUILDING'`,
        )
        .all<{ year: number; month: number; amount: number }>(),
    ]);

  const summaries = cycles.map((cycle) => {
    const bills = allBills.filter((b) => b.cycleId === cycle.id);
    const totalCollected = bills.reduce((s, b) => s + b.totalAmount, 0);
    const totalPaid = bills.reduce((s, b) => s + calcBillPaid(b), 0);
    const paidCount = bills.filter((b) => Boolean(b.rentPaid) && Boolean(b.utilityPaid)).length;
    const linkedService = buildingFixed
      .filter((r) => r.year === cycle.year && r.month === cycle.month)
      .reduce((s, r) => s + r.amount, 0);
    const effectiveService = linkedService > 0 ? linkedService : cycle.actualServiceBill;
    const rec = calcReconciliation(
      bills,
      cycle.actualElectricBill,
      cycle.actualWaterBill,
      effectiveService,
    );
    return {
      id: cycle.id,
      year: cycle.year,
      month: cycle.month,
      totalCollected,
      totalPaid,
      paidCount,
      totalUnits: bills.length,
      utilityDiff: rec.find((r) => r.key === 'total')?.difference ?? 0,
    };
  });

  return c.json(summaries);
});

app.get('/api/billing/cycles/:year/:month', async (c) => {
  const year = Number(c.req.param('year'));
  const month = Number(c.req.param('month'));
  const db = c.env.DB;

  const cycle = await db
    .prepare('SELECT * FROM BillingCycle WHERE year = ? AND month = ?')
    .bind(year, month)
    .first<CycleRow>();
  if (!cycle) return c.json({ error: `Chưa có dữ liệu kỳ Tháng ${month}/${year}` }, 404);

  await ensureFixedRecordsForMonth(db, year, month, 'BUILDING');

  const [property, { results: bills }, { results: units }, { results: fixedRows }] =
    await Promise.all([
      getProperty(db),
      db.prepare('SELECT * FROM UnitBill WHERE cycleId = ?').bind(cycle.id).all<UnitBillRow>(),
      db.prepare('SELECT * FROM Unit ORDER BY sortOrder ASC, id ASC').all<UnitRow>(),
      db
        .prepare(
          `SELECT r.id, r.amount, r.status, t.title
           FROM FixedExpenseRecord r
           JOIN FixedExpenseTemplate t ON t.id = r.templateId
           WHERE r.year = ? AND r.month = ? AND t.scope = 'BUILDING'
           ORDER BY r.dueDay ASC`,
        )
        .bind(year, month)
        .all<{ id: number; amount: number; status: string; title: string }>(),
    ]);

  const unitMap = new Map(units.map((u) => [u.id, u]));
  const orderedBills = bills
    .filter((b) => unitMap.has(b.unitId))
    .sort((a, b) => (unitMap.get(a.unitId)!.sortOrder ?? 0) - (unitMap.get(b.unitId)!.sortOrder ?? 0));

  const linkedServiceTotal = fixedRows.reduce((s, r) => s + r.amount, 0);
  const reconciliation = calcReconciliation(
    orderedBills,
    cycle.actualElectricBill,
    cycle.actualWaterBill,
    linkedServiceTotal,
  );

  const totals = {
    kwhUsed: orderedBills.reduce((s, b) => s + b.kwhUsed, 0),
    electricCost: orderedBills.reduce((s, b) => s + b.electricCost, 0),
    waterCost: orderedBills.reduce((s, b) => s + b.waterCost, 0),
    trashCost: orderedBills.reduce((s, b) => s + b.trashCost, 0),
    elevatorCost: orderedBills.reduce((s, b) => s + b.elevatorCost, 0),
    otherCost: orderedBills.reduce((s, b) => s + b.otherCost, 0),
    rentCost: orderedBills.reduce((s, b) => s + b.rentCost, 0),
    totalAmount: orderedBills.reduce((s, b) => s + b.totalAmount, 0),
    paidAmount: orderedBills.reduce((s, b) => s + calcBillPaid(b), 0),
  };

  return c.json({
    cycle: {
      ...cycle,
      actualServiceBill: linkedServiceTotal,
      unitBills: orderedBills.map((b) => mapUnitBill(b, unitMap.get(b.unitId)!)),
    },
    totals,
    reconciliation,
    property,
    linkedServiceItems: fixedRows,
  });
});

app.post('/api/billing/cycles', async (c) => {
  const body = await c.req.json<{ year: number; month: number; note?: string }>();
  const year = Number(body.year);
  const month = Number(body.month);
  const db = c.env.DB;

  const existing = await db
    .prepare('SELECT id FROM BillingCycle WHERE year = ? AND month = ?')
    .bind(year, month)
    .first();
  if (existing) return c.json({ error: `Kỳ Tháng ${month}/${year} đã tồn tại` }, 409);

  const [property, { results: activeUnits }, prevCycle] = await Promise.all([
    getProperty(db),
    db
      .prepare('SELECT * FROM Unit WHERE isActive = 1 ORDER BY sortOrder ASC, id ASC')
      .all<UnitRow>(),
    db
      .prepare(
        `SELECT * FROM BillingCycle
         WHERE year < ? OR (year = ? AND month < ?)
         ORDER BY year DESC, month DESC LIMIT 1`,
      )
      .bind(year, year, month)
      .first<CycleRow>(),
  ]);

  const prevBills = prevCycle
    ? (
        await db
          .prepare('SELECT * FROM UnitBill WHERE cycleId = ?')
          .bind(prevCycle.id)
          .all<UnitBillRow>()
      ).results
    : [];
  const prevByUnit = new Map(prevBills.map((b) => [b.unitId, b]));
  const electricRate = Number(property?.defaultElectricRate ?? 4000);

  const insertCycle = await db
    .prepare(
      `INSERT INTO BillingCycle (year, month, actualElectricBill, actualWaterBill, actualServiceBill, note)
       VALUES (?, ?, 0, ?, ?, ?)`,
    )
    .bind(
      year,
      month,
      prevCycle?.actualWaterBill ?? 0,
      prevCycle?.actualServiceBill ?? 0,
      String(body.note ?? ''),
    )
    .run();

  const cycleId = Number(insertCycle.meta.last_row_id);

  if (activeUnits.length > 0) {
    await db.batch(
      activeUnits.map((unit) => {
        const prev = prevByUnit.get(unit.id);
        const carryIndex = prev ? prev.newElectricIndex : 0;
        const total =
          unit.defaultWater +
          unit.defaultTrash +
          unit.defaultElevator +
          unit.defaultOther +
          unit.defaultRent;
        return db
          .prepare(
            `INSERT INTO UnitBill (
              cycleId, unitId, tenantName, oldElectricIndex, newElectricIndex, kwhUsed,
              electricRate, electricCost, waterCost, trashCost, elevatorCost, otherCost,
              rentCost, totalAmount, rentPaid, utilityPaid, status
            ) VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?, ?, ?, 0, 0, 'UNPAID')`,
          )
          .bind(
            cycleId,
            unit.id,
            unit.tenantName,
            carryIndex,
            carryIndex,
            electricRate,
            unit.defaultWater,
            unit.defaultTrash,
            unit.defaultElevator,
            unit.defaultOther,
            unit.defaultRent,
            total,
          );
      }),
    );
  }

  return c.json({ id: cycleId, year, month }, 201);
});

app.delete('/api/billing/cycles/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM UnitBill WHERE cycleId = ?').bind(id),
    db.prepare('DELETE FROM BillingCycle WHERE id = ?').bind(id),
  ]);
  return c.body(null, 204);
});

app.patch('/api/billing/cycles/:id/actuals', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<Record<string, unknown>>();
  await c.env.DB
    .prepare(
      `UPDATE BillingCycle
       SET actualElectricBill = ?, actualWaterBill = ?, actualServiceBill = ?, note = COALESCE(?, note), updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      Number(body.actualElectricBill ?? 0),
      Number(body.actualWaterBill ?? 0),
      Number(body.actualServiceBill ?? 0),
      body.note !== undefined ? String(body.note) : null,
      id,
    )
    .run();
  const updated = await c.env.DB
    .prepare('SELECT * FROM BillingCycle WHERE id = ?')
    .bind(id)
    .first();
  return c.json(updated);
});

app.patch('/api/billing/unit-bills/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<Record<string, unknown>>();
  const oldIdx = Number(body.oldElectricIndex ?? 0);
  const newIdx = Number(body.newElectricIndex ?? 0);
  if (newIdx < oldIdx) {
    return c.json({ error: 'Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ' }, 400);
  }

  const rate = Number(body.electricRate ?? 4000);
  const water = Number(body.waterCost ?? 0);
  const trash = Number(body.trashCost ?? 0);
  const elevator = Number(body.elevatorCost ?? 0);
  const other = Number(body.otherCost ?? 0);
  const rent = Number(body.rentCost ?? 0);

  const kwhUsed = Number((newIdx - oldIdx).toFixed(2));
  const electricCost = Math.round(kwhUsed * rate);
  const totalAmount = Math.round(electricCost + water + trash + elevator + other + rent);

  const db = c.env.DB;
  await db
    .prepare(
      `UPDATE UnitBill
       SET oldElectricIndex = ?, newElectricIndex = ?, kwhUsed = ?, electricRate = ?,
           electricCost = ?, waterCost = ?, trashCost = ?, elevatorCost = ?, otherCost = ?,
           rentCost = ?, totalAmount = ?, note = COALESCE(?, note), updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      oldIdx,
      newIdx,
      kwhUsed,
      rate,
      electricCost,
      water,
      trash,
      elevator,
      other,
      rent,
      totalAmount,
      body.note !== undefined ? String(body.note) : null,
      id,
    )
    .run();

  const updated = await db
    .prepare('SELECT * FROM UnitBill WHERE id = ?')
    .bind(id)
    .first<UnitBillRow>();
  if (!updated) return c.json({ error: 'Không tìm thấy hóa đơn' }, 404);
  const unit = await db
    .prepare('SELECT * FROM Unit WHERE id = ?')
    .bind(updated.unitId)
    .first<UnitRow>();
  return c.json(unit ? mapUnitBill(updated, unit) : updated);
});

app.patch('/api/billing/unit-bills/:id/payment-part', async (c) => {
  const id = Number(c.req.param('id'));
  const { part } = await c.req.json<{ part: 'rent' | 'utility' }>();
  const db = c.env.DB;
  const bill = await db.prepare('SELECT * FROM UnitBill WHERE id = ?').bind(id).first<UnitBillRow>();
  if (!bill) return c.json({ error: 'Không tìm thấy hóa đơn tầng' }, 404);

  const nextRent = part === 'rent' ? (bill.rentPaid ? 0 : 1) : bill.rentPaid;
  const nextUtil = part === 'utility' ? (bill.utilityPaid ? 0 : 1) : bill.utilityPaid;
  const nextStatus = nextRent && nextUtil ? 'PAID' : 'UNPAID';

  await db
    .prepare(
      `UPDATE UnitBill
       SET rentPaid = ?, utilityPaid = ?, status = ?, paidAt = ?, updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(nextRent, nextUtil, nextStatus, nextStatus === 'PAID' ? new Date().toISOString() : null, id)
    .run();

  const updated = await db
    .prepare('SELECT * FROM UnitBill WHERE id = ?')
    .bind(id)
    .first<UnitBillRow>();
  const unit = await db
    .prepare('SELECT * FROM Unit WHERE id = ?')
    .bind(bill.unitId)
    .first<UnitRow>();
  return c.json(updated && unit ? mapUnitBill(updated, unit) : updated);
});

// ==================== TRANSACTIONS ====================
app.get('/api/transactions', async (c) => {
  const db = c.env.DB;
  const conditions: string[] = [];
  const params: unknown[] = [];

  const q = c.req.query('q')?.trim();
  if (q) {
    conditions.push('(title LIKE ? OR note LIKE ? OR category LIKE ? OR unitLabel LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  const type = c.req.query('type');
  if (type === 'INCOME' || type === 'EXPENSE') {
    conditions.push('type = ?');
    params.push(type);
  }
  const scope = c.req.query('scope');
  if (scope === 'BUILDING' || scope === 'PERSONAL') {
    conditions.push('scope = ?');
    params.push(scope);
  }
  const year = c.req.query('year');
  if (year && !Number.isNaN(Number(year))) {
    conditions.push('year = ?');
    params.push(Number(year));
  }
  const month = c.req.query('month');
  if (month && !Number.isNaN(Number(month))) {
    conditions.push('month = ?');
    params.push(Number(month));
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results: items } = await db
    .prepare(`SELECT * FROM "Transaction" ${whereSql} ORDER BY date DESC, id DESC`)
    .bind(...params)
    .all<{ type: string; amount: number }>();

  const totalIncome = items
    .filter((i) => i.type === 'INCOME')
    .reduce((s, i) => s + i.amount, 0);
  const totalExpense = items
    .filter((i) => i.type === 'EXPENSE')
    .reduce((s, i) => s + i.amount, 0);

  return c.json({
    items,
    summary: {
      count: items.length,
      totalIncome,
      totalExpense,
      netAmount: totalIncome - totalExpense,
    },
  });
});

app.post('/api/transactions', async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const dateStr = String(body.date ?? new Date().toISOString().slice(0, 10));
  const parsed = new Date(dateStr);
  const year = parsed.getFullYear();
  const month = parsed.getMonth() + 1;

  const res = await c.env.DB
    .prepare(
      `INSERT INTO "Transaction" (date, year, month, type, scope, unitLabel, category, title, amount, paymentMethod, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      dateStr,
      year,
      month,
      String(body.type ?? 'EXPENSE'),
      String(body.scope ?? 'BUILDING'),
      String(body.unitLabel ?? 'Cả tòa'),
      String(body.category ?? 'Khác'),
      String(body.title ?? ''),
      Number(body.amount ?? 0),
      String(body.paymentMethod ?? 'Chuyển khoản NH'),
      String(body.note ?? ''),
    )
    .run();

  const created = await c.env.DB
    .prepare('SELECT * FROM "Transaction" WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return c.json(created, 201);
});

app.delete('/api/transactions/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM "Transaction" WHERE id = ?').bind(id).run();
  return c.body(null, 204);
});

// ==================== FIXED EXPENSES ====================
app.get('/api/fixed-expenses/monthly/:year/:month', async (c) => {
  const year = Number(c.req.param('year'));
  const month = Number(c.req.param('month'));
  const db = c.env.DB;

  await ensureFixedRecordsForMonth(db, year, month);

  const { results } = await db
    .prepare(
      `SELECT r.*,
              t.scope AS tplScope, t.groupName AS tplGroupName, t.title AS tplTitle,
              t.defaultAmount AS tplDefaultAmount, t.dueDay AS tplDueDay,
              t.paymentMethod AS tplPaymentMethod, t.isActive AS tplIsActive, t.note AS tplNote
       FROM FixedExpenseRecord r
       JOIN FixedExpenseTemplate t ON t.id = r.templateId
       WHERE r.year = ? AND r.month = ?
       ORDER BY t.scope ASC, r.dueDay ASC`,
    )
    .bind(year, month)
    .all<FixedRecordJoined>();

  const records = results.map((r) => ({
    id: r.id,
    templateId: r.templateId,
    year: r.year,
    month: r.month,
    amount: r.amount,
    dueDay: r.dueDay,
    paymentMethod: r.paymentMethod,
    status: r.status,
    paidAt: r.paidAt,
    note: r.note,
    template: {
      id: r.templateId,
      scope: r.tplScope,
      groupName: r.tplGroupName,
      title: r.tplTitle,
      defaultAmount: r.tplDefaultAmount,
      dueDay: r.tplDueDay,
      paymentMethod: r.tplPaymentMethod,
      isActive: Boolean(r.tplIsActive),
      note: r.tplNote,
    },
  }));

  const totalAmount = records.reduce((s, r) => s + r.amount, 0);
  const paidAmount = records
    .filter((r) => r.status === 'PAID')
    .reduce((s, r) => s + r.amount, 0);

  return c.json({
    year,
    month,
    records,
    summary: {
      totalAmount,
      paidAmount,
      remainingAmount: totalAmount - paidAmount,
      progressPercent: totalAmount > 0 ? Number(((paidAmount / totalAmount) * 100).toFixed(1)) : 0,
      buildingTotal: records
        .filter((r) => r.template.scope === 'BUILDING')
        .reduce((s, r) => s + r.amount, 0),
      personalTotal: records
        .filter((r) => r.template.scope === 'PERSONAL')
        .reduce((s, r) => s + r.amount, 0),
    },
  });
});

app.post('/api/fixed-expenses/templates', async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const title = String(body.title ?? '').trim();
  const db = c.env.DB;
  const existing = await db
    .prepare('SELECT id FROM FixedExpenseTemplate WHERE title = ?')
    .bind(title)
    .first();
  if (existing) {
    return c.json({ error: `Khoản chi cố định "${title}" đã tồn tại` }, 409);
  }

  const res = await db
    .prepare(
      `INSERT INTO FixedExpenseTemplate (scope, groupName, title, defaultAmount, dueDay, paymentMethod, isActive, note)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    )
    .bind(
      String(body.scope ?? 'PERSONAL'),
      String(body.groupName ?? 'Khác'),
      title,
      Number(body.defaultAmount ?? 0),
      Number(body.dueDay ?? 1),
      String(body.paymentMethod ?? 'Chuyển khoản NH'),
      String(body.note ?? ''),
    )
    .run();

  const created = await db
    .prepare('SELECT * FROM FixedExpenseTemplate WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return c.json(created, 201);
});

app.patch('/api/fixed-expenses/templates/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.env.DB;

  await db
    .prepare(
      `UPDATE FixedExpenseTemplate
       SET title = COALESCE(?, title), defaultAmount = COALESCE(?, defaultAmount), dueDay = COALESCE(?, dueDay), updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      body.title !== undefined ? String(body.title) : null,
      body.defaultAmount !== undefined ? Number(body.defaultAmount) : null,
      body.dueDay !== undefined ? Number(body.dueDay) : null,
      id,
    )
    .run();

  if (body.recordId) {
    await db
      .prepare(
        `UPDATE FixedExpenseRecord
         SET amount = COALESCE(?, amount), dueDay = COALESCE(?, dueDay), updatedAt = datetime('now')
         WHERE id = ?`,
      )
      .bind(
        body.defaultAmount !== undefined ? Number(body.defaultAmount) : null,
        body.dueDay !== undefined ? Number(body.dueDay) : null,
        Number(body.recordId),
      )
      .run();
  }

  const updated = await db
    .prepare('SELECT * FROM FixedExpenseTemplate WHERE id = ?')
    .bind(id)
    .first();
  return c.json(updated);
});

app.patch('/api/fixed-expenses/records/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<Record<string, unknown>>();
  const status = body.status ? String(body.status) : null;

  await c.env.DB
    .prepare(
      `UPDATE FixedExpenseRecord
       SET amount = COALESCE(?, amount), status = COALESCE(?, status), paidAt = ?, updatedAt = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      body.amount !== undefined ? Number(body.amount) : null,
      status,
      status === 'PAID' ? new Date().toISOString() : null,
      id,
    )
    .run();

  const updated = await c.env.DB
    .prepare('SELECT * FROM FixedExpenseRecord WHERE id = ?')
    .bind(id)
    .first();
  return c.json(updated);
});

app.delete('/api/fixed-expenses/records/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const deleteTemplate = c.req.query('deleteTemplate') === 'true';
  const db = c.env.DB;
  const rec = await db
    .prepare('SELECT templateId FROM FixedExpenseRecord WHERE id = ?')
    .bind(id)
    .first<{ templateId: number }>();
  if (!rec) return c.json({ error: 'Không tìm thấy khoản chi cố định' }, 404);

  await db.prepare('DELETE FROM FixedExpenseRecord WHERE id = ?').bind(id).run();
  if (deleteTemplate) {
    await db
      .prepare('UPDATE FixedExpenseTemplate SET isActive = 0 WHERE id = ?')
      .bind(rec.templateId)
      .run();
  }
  return c.body(null, 204);
});

// ==================== ANALYTICS ====================
app.get('/api/analytics/overview', async (c) => {
  const reqYear = c.req.query('year') ? Number(c.req.query('year')) : undefined;
  const reqMonth = c.req.query('month') ? Number(c.req.query('month')) : undefined;
  const db = c.env.DB;

  const [{ results: cycles }, { results: allBills }, { results: units }, { results: txs }, { results: fixedRows }] =
    await Promise.all([
      db.prepare('SELECT * FROM BillingCycle ORDER BY year ASC, month ASC').all<CycleRow>(),
      db.prepare('SELECT * FROM UnitBill').all<UnitBillRow>(),
      db.prepare('SELECT * FROM Unit WHERE isActive = 1 ORDER BY sortOrder ASC').all<UnitRow>(),
      db
        .prepare(`SELECT * FROM "Transaction" WHERE scope = 'BUILDING' ORDER BY date DESC, id DESC`)
        .all<{
          id: number;
          year: number;
          month: number;
          type: string;
          unitLabel: string;
          category: string;
          title: string;
          amount: number;
        }>(),
      db
        .prepare(
          `SELECT r.id, r.year, r.month, r.amount, t.title, t.groupName
           FROM FixedExpenseRecord r
           JOIN FixedExpenseTemplate t ON t.id = r.templateId
           WHERE t.scope = 'BUILDING'`,
        )
        .all<{
          id: number;
          year: number;
          month: number;
          amount: number;
          title: string;
          groupName: string;
        }>(),
    ]);

  const unitMap = new Map(units.map((u) => [u.id, u]));

  const monthlyTrend = cycles.map((cycle) => {
    const label = `T${cycle.month}/${cycle.year}`;
    const bills = allBills.filter((b) => b.cycleId === cycle.id);
    const unitRevenue = bills.reduce((s, b) => s + b.totalAmount, 0);
    const unitPaidRevenue = bills.reduce((s, b) => s + calcBillPaid(b), 0);
    const extraIncome = txs
      .filter((t) => t.year === cycle.year && t.month === cycle.month && t.type === 'INCOME')
      .reduce((s, t) => s + t.amount, 0);
    const txExpense = txs
      .filter((t) => t.year === cycle.year && t.month === cycle.month && t.type === 'EXPENSE')
      .reduce((s, t) => s + t.amount, 0);
    const fixedExpense = fixedRows
      .filter((r) => r.year === cycle.year && r.month === cycle.month)
      .reduce((s, r) => s + r.amount, 0);

    const totalBuildingIncome = unitRevenue + extraIncome;
    const totalBuildingExpense =
      cycle.actualElectricBill + cycle.actualWaterBill + txExpense + fixedExpense;
    const rec = calcReconciliation(
      bills,
      cycle.actualElectricBill,
      cycle.actualWaterBill,
      fixedExpense,
    );

    const kwhByUnit: Record<string, number> = {};
    for (const b of bills) {
      const unit = unitMap.get(b.unitId);
      if (unit) kwhByUnit[unit.name] = b.kwhUsed;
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
      electricDiff: rec.find((r) => r.key === 'electric')?.difference ?? 0,
      totalUtilityDiff: rec.find((r) => r.key === 'total')?.difference ?? 0,
      kwhByUnit,
    };
  });

  const selectedCycle =
    (reqYear && reqMonth
      ? cycles.find((cyc) => cyc.year === reqYear && cyc.month === reqMonth)
      : cycles[cycles.length - 1]) ?? null;

  const latest = selectedCycle
    ? monthlyTrend.find(
        (m) => m.year === selectedCycle.year && m.month === selectedCycle.month,
      ) ?? null
    : null;

  const breakdown = selectedCycle
    ? (() => {
        const bills = allBills
          .filter((b) => b.cycleId === selectedCycle.id)
          .sort(
            (a, b) =>
              (unitMap.get(a.unitId)?.sortOrder ?? 0) - (unitMap.get(b.unitId)?.sortOrder ?? 0),
          );
        const cycleFixed = fixedRows.filter(
          (r) => r.year === selectedCycle.year && r.month === selectedCycle.month,
        );
        const fixedTotal = cycleFixed.reduce((s, r) => s + r.amount, 0);

        return {
          year: selectedCycle.year,
          month: selectedCycle.month,
          incomeItems: [
            ...bills.map((bill) => {
              const utilityTotal =
                bill.electricCost +
                bill.waterCost +
                bill.trashCost +
                bill.elevatorCost +
                bill.otherCost;
              return {
                id: `unit-${bill.id}`,
                source: unitMap.get(bill.unitId)?.name ?? `Tầng #${bill.unitId}`,
                title: `Tiền thuê (${Math.round(bill.rentCost).toLocaleString('vi-VN')}đ) + Điện nước (${Math.round(utilityTotal).toLocaleString('vi-VN')}đ)`,
                category: 'Thu theo tầng',
                amount: bill.totalAmount,
                paidAmount: calcBillPaid(bill),
                rentPaid: Boolean(bill.rentPaid),
                utilityPaid: Boolean(bill.utilityPaid),
              };
            }),
            ...txs
              .filter(
                (t) =>
                  t.year === selectedCycle.year &&
                  t.month === selectedCycle.month &&
                  t.type === 'INCOME',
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
            ...cycleFixed.map((r) => ({
              id: `fixed-${r.id}`,
              source: 'Cả tòa',
              title: r.title,
              category: `Cố định (${r.groupName})`,
              amount: r.amount,
            })),
            ...txs
              .filter(
                (t) =>
                  t.year === selectedCycle.year &&
                  t.month === selectedCycle.month &&
                  t.type === 'EXPENSE',
              )
              .map((t) => ({
                id: `tx-ex-${t.id}`,
                source: t.unitLabel,
                title: t.title,
                category: t.category,
                amount: t.amount,
              })),
          ],
          utilityReconciliation: calcReconciliation(
            bills,
            selectedCycle.actualElectricBill,
            selectedCycle.actualWaterBill,
            fixedTotal,
          ),
        };
      })()
    : null;

  return c.json({
    latest,
    monthlyTrend,
    unitNames: units.map((u) => u.name),
    breakdown,
  });
});

export default app;
