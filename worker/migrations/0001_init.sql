-- 0001_init.sql: SmartLedger D1 Schema (SQLite)

CREATE TABLE IF NOT EXISTS PropertySetting (
  id INTEGER PRIMARY KEY DEFAULT 1,
  buildingName TEXT NOT NULL DEFAULT 'Tòa nhà 793/43 Trần Xuân Soạn',
  address TEXT NOT NULL DEFAULT '793/43 Trần Xuân Soạn, P. Tân Hưng, Q.7',
  defaultElectricRate REAL NOT NULL DEFAULT 4000,
  bankCode TEXT NOT NULL DEFAULT 'VCB',
  bankName TEXT NOT NULL DEFAULT 'Vietcombank (VCB)',
  bankAccountNumber TEXT NOT NULL DEFAULT '9827777721',
  bankAccountHolder TEXT NOT NULL DEFAULT 'TRAN HUYNH MINH TRI',
  qrMode TEXT NOT NULL DEFAULT 'DYNAMIC',
  customQrImage TEXT NOT NULL DEFAULT '',
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Unit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sortOrder INTEGER NOT NULL DEFAULT 0,
  tenantName TEXT NOT NULL DEFAULT '',
  defaultRent REAL NOT NULL DEFAULT 0,
  defaultWater REAL NOT NULL DEFAULT 0,
  defaultTrash REAL NOT NULL DEFAULT 0,
  defaultElevator REAL NOT NULL DEFAULT 0,
  defaultOther REAL NOT NULL DEFAULT 0,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS BillingCycle (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  actualElectricBill REAL NOT NULL DEFAULT 0,
  actualWaterBill REAL NOT NULL DEFAULT 0,
  actualServiceBill REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(year, month)
);

CREATE TABLE IF NOT EXISTS UnitBill (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cycleId INTEGER NOT NULL,
  unitId INTEGER NOT NULL,
  tenantName TEXT NOT NULL DEFAULT '',
  oldElectricIndex REAL NOT NULL DEFAULT 0,
  newElectricIndex REAL NOT NULL DEFAULT 0,
  kwhUsed REAL NOT NULL DEFAULT 0,
  electricRate REAL NOT NULL DEFAULT 4000,
  electricCost REAL NOT NULL DEFAULT 0,
  waterCost REAL NOT NULL DEFAULT 0,
  trashCost REAL NOT NULL DEFAULT 0,
  elevatorCost REAL NOT NULL DEFAULT 0,
  otherCost REAL NOT NULL DEFAULT 0,
  rentCost REAL NOT NULL DEFAULT 0,
  totalAmount REAL NOT NULL DEFAULT 0,
  rentPaid INTEGER NOT NULL DEFAULT 0,
  utilityPaid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'UNPAID',
  paidAt TEXT,
  note TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(cycleId, unitId),
  FOREIGN KEY (cycleId) REFERENCES BillingCycle(id) ON DELETE CASCADE,
  FOREIGN KEY (unitId) REFERENCES Unit(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "Transaction" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  type TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'BUILDING',
  unitLabel TEXT NOT NULL DEFAULT 'Cả tòa',
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  amount REAL NOT NULL,
  paymentMethod TEXT NOT NULL DEFAULT 'Chuyển khoản NH',
  note TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS FixedExpenseTemplate (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'PERSONAL',
  groupName TEXT NOT NULL,
  title TEXT NOT NULL UNIQUE,
  defaultAmount REAL NOT NULL,
  dueDay INTEGER NOT NULL DEFAULT 1,
  paymentMethod TEXT NOT NULL DEFAULT 'Chuyển khoản NH',
  isActive INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS FixedExpenseRecord (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  templateId INTEGER NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  amount REAL NOT NULL,
  dueDay INTEGER NOT NULL DEFAULT 1,
  paymentMethod TEXT NOT NULL DEFAULT 'Chuyển khoản NH',
  status TEXT NOT NULL DEFAULT 'PENDING',
  paidAt TEXT,
  note TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(templateId, year, month),
  FOREIGN KEY (templateId) REFERENCES FixedExpenseTemplate(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cycle_ym ON BillingCycle(year, month);
CREATE INDEX IF NOT EXISTS idx_unitbill_cycle ON UnitBill(cycleId);
CREATE INDEX IF NOT EXISTS idx_tx_ym ON "Transaction"(year, month);
CREATE INDEX IF NOT EXISTS idx_fixed_ym ON FixedExpenseRecord(year, month);
