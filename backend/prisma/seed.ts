import { PrismaClient, BillStatus, FinanceScope, FixedExpenseStatus, TransactionType } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_ELECTRIC_RATE = 4000;
const SEED_YEAR = 2025;

interface SeedUnitBillInput {
  unitCode: string;
  oldElectricIndex: number;
  newElectricIndex: number;
  waterCost: number;
  trashCost: number;
  elevatorCost: number;
  otherCost: number;
  rentCost: number;
  status: BillStatus;
}

function buildUnitBill(input: SeedUnitBillInput) {
  const kwhUsed = Math.max(0, input.newElectricIndex - input.oldElectricIndex);
  const electricCost = kwhUsed * DEFAULT_ELECTRIC_RATE;
  const totalAmount =
    electricCost +
    input.waterCost +
    input.trashCost +
    input.elevatorCost +
    input.otherCost +
    input.rentCost;

  return {
    oldElectricIndex: input.oldElectricIndex,
    newElectricIndex: input.newElectricIndex,
    kwhUsed,
    electricRate: DEFAULT_ELECTRIC_RATE,
    electricCost,
    waterCost: input.waterCost,
    trashCost: input.trashCost,
    elevatorCost: input.elevatorCost,
    otherCost: input.otherCost,
    rentCost: input.rentCost,
    totalAmount,
    rentPaid: input.status === BillStatus.PAID,
    utilityPaid: input.status === BillStatus.PAID,
    status: input.status,
    paidAt: input.status === BillStatus.PAID ? new Date(SEED_YEAR, 11, 5) : null,
  };
}

async function main() {
  // 1. Property settings from the user's Google Sheets
  await prisma.propertySetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      buildingName: 'Tòa nhà 793/43 Trần Xuân Soạn',
      address: '793/43 Trần Xuân Soạn, P. Tân Hưng, Q.7',
      defaultElectricRate: DEFAULT_ELECTRIC_RATE,
      bankCode: 'VCB',
      bankName: 'Vietcombank (VCB)',
      bankAccountNumber: '9827777721',
      bankAccountHolder: 'TRAN HUYNH MINH TRI',
    },
  });

  // 2. Units (Tầng G, 1, 2, 3)
  const unitsData = [
    { code: 'TANG_G', name: 'Tầng G', sortOrder: 1, defaultRent: 25000000, defaultWater: 1200000, defaultTrash: 0, defaultElevator: 0, defaultOther: 0 },
    { code: 'TANG_1', name: 'Tầng 1', sortOrder: 2, defaultRent: 14000000, defaultWater: 400000, defaultTrash: 0, defaultElevator: 400000, defaultOther: 0 },
    { code: 'TANG_2', name: 'Tầng 2', sortOrder: 3, defaultRent: 20000000, defaultWater: 200000, defaultTrash: 0, defaultElevator: 500000, defaultOther: 0 },
    { code: 'TANG_3', name: 'Tầng 3', sortOrder: 4, defaultRent: 20000000, defaultWater: 400000, defaultTrash: 150000, defaultElevator: 200000, defaultOther: 0 },
  ];

  const unitMap = new Map<string, number>();
  for (const unit of unitsData) {
    const record = await prisma.unit.upsert({
      where: { code: unit.code },
      update: {},
      create: unit,
    });
    unitMap.set(record.code, record.id);
  }

  // 3. Billing cycles (Months 8 -> 12 from Google Sheets)
  const cyclesData: Array<{
    month: number;
    actualElectricBill: number;
    actualWaterBill: number;
    actualServiceBill: number;
    note: string;
    bills: SeedUnitBillInput[];
  }> = [
    {
      month: 8,
      actualElectricBill: 13600000,
      actualWaterBill: 1850000,
      actualServiceBill: 800000,
      note: 'Dữ liệu chuẩn hóa từ tab Quản lý Tháng 8',
      bills: [
        { unitCode: 'TANG_G', oldElectricIndex: 84500, newElectricIndex: 86250, waterCost: 1200000, trashCost: 0, elevatorCost: 0, otherCost: 0, rentCost: 25000000, status: BillStatus.PAID },
        { unitCode: 'TANG_1', oldElectricIndex: 1620, newElectricIndex: 1810, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0, rentCost: 14000000, status: BillStatus.PAID },
        { unitCode: 'TANG_2', oldElectricIndex: 9200, newElectricIndex: 9740, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
        { unitCode: 'TANG_3', oldElectricIndex: 5100, newElectricIndex: 5620, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
      ],
    },
    {
      month: 9,
      actualElectricBill: 13950000,
      actualWaterBill: 1720000,
      actualServiceBill: 800000,
      note: 'Dữ liệu chuẩn hóa từ tab Quản lý Tháng 9',
      bills: [
        { unitCode: 'TANG_G', oldElectricIndex: 86250, newElectricIndex: 88040, waterCost: 1200000, trashCost: 0, elevatorCost: 0, otherCost: 0, rentCost: 25000000, status: BillStatus.PAID },
        { unitCode: 'TANG_1', oldElectricIndex: 1810, newElectricIndex: 1995, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0, rentCost: 14000000, status: BillStatus.PAID },
        { unitCode: 'TANG_2', oldElectricIndex: 9740, newElectricIndex: 10310, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
        { unitCode: 'TANG_3', oldElectricIndex: 5620, newElectricIndex: 6090, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
      ],
    },
    {
      month: 10,
      actualElectricBill: 14120000,
      actualWaterBill: 1640000,
      actualServiceBill: 800000,
      note: 'Dữ liệu chuẩn hóa từ tab Quản lý Tháng 10',
      bills: [
        { unitCode: 'TANG_G', oldElectricIndex: 88040, newElectricIndex: 89830, waterCost: 1200000, trashCost: 0, elevatorCost: 0, otherCost: 0, rentCost: 25000000, status: BillStatus.PAID },
        { unitCode: 'TANG_1', oldElectricIndex: 1995, newElectricIndex: 2175, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0, rentCost: 14000000, status: BillStatus.PAID },
        { unitCode: 'TANG_2', oldElectricIndex: 10310, newElectricIndex: 10890, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
        { unitCode: 'TANG_3', oldElectricIndex: 6090, newElectricIndex: 6560, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
      ],
    },
    {
      month: 11,
      actualElectricBill: 14340154,
      actualWaterBill: 1580375,
      actualServiceBill: 800000,
      note: 'Dữ liệu thực tế từ tab Quản lý Tháng 11',
      bills: [
        { unitCode: 'TANG_G', oldElectricIndex: 89830, newElectricIndex: 91621, waterCost: 1200000, trashCost: 0, elevatorCost: 0, otherCost: 0, rentCost: 25000000, status: BillStatus.PAID },
        { unitCode: 'TANG_1', oldElectricIndex: 2175, newElectricIndex: 2359, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0, rentCost: 14000000, status: BillStatus.PAID },
        { unitCode: 'TANG_2', oldElectricIndex: 10890, newElectricIndex: 11466, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
        { unitCode: 'TANG_3', oldElectricIndex: 6560, newElectricIndex: 7034, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
      ],
    },
    {
      month: 12,
      actualElectricBill: 17076416,
      actualWaterBill: 1580375,
      actualServiceBill: 800000,
      note: 'Dữ liệu thực tế từ tab Quản lý tháng 12 (EVN tăng cao cần kiểm tra hao hụt)',
      bills: [
        { unitCode: 'TANG_G', oldElectricIndex: 91621, newElectricIndex: 93479, waterCost: 0, trashCost: 0, elevatorCost: 0, otherCost: 0, rentCost: 25000000, status: BillStatus.UNPAID },
        { unitCode: 'TANG_1', oldElectricIndex: 2359, newElectricIndex: 2540, waterCost: 400000, trashCost: 0, elevatorCost: 400000, otherCost: 0, rentCost: 14000000, status: BillStatus.PAID },
        { unitCode: 'TANG_2', oldElectricIndex: 11466, newElectricIndex: 12008, waterCost: 200000, trashCost: 0, elevatorCost: 500000, otherCost: 0, rentCost: 20000000, status: BillStatus.UNPAID },
        { unitCode: 'TANG_3', oldElectricIndex: 7034, newElectricIndex: 7502, waterCost: 400000, trashCost: 150000, elevatorCost: 200000, otherCost: 0, rentCost: 20000000, status: BillStatus.PAID },
      ],
    },
  ];

  for (const cycleInput of cyclesData) {
    const cycle = await prisma.billingCycle.upsert({
      where: { year_month: { year: SEED_YEAR, month: cycleInput.month } },
      update: {},
      create: {
        year: SEED_YEAR,
        month: cycleInput.month,
        actualElectricBill: cycleInput.actualElectricBill,
        actualWaterBill: cycleInput.actualWaterBill,
        actualServiceBill: cycleInput.actualServiceBill,
        note: cycleInput.note,
      },
    });

    for (const billInput of cycleInput.bills) {
      const unitId = unitMap.get(billInput.unitCode);
      if (!unitId) continue;

      await prisma.unitBill.upsert({
        where: { cycleId_unitId: { cycleId: cycle.id, unitId } },
        update: {},
        create: {
          cycleId: cycle.id,
          unitId,
          ...buildUnitBill(billInput),
        },
      });
    }
  }

  // 4. Transactions from Month 8 (only seed if table is empty to avoid duplicates on re-run)
  const existingTxCount = await prisma.transaction.count();
  if (existingTxCount === 0) {
    const transactionsData = [
      // Building expenses - Month 8
      { date: new Date(SEED_YEAR, 7, 2), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Tầng 4', category: 'Tiện ích', title: 'Mạng Internet', amount: 325000, paymentMethod: 'Ví điện tử (ZaloPay)', note: '' },
      { date: new Date(SEED_YEAR, 7, 5), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Tầng 3', category: 'Sửa chữa', title: 'Sửa ổ khóa T3', amount: 1000000, paymentMethod: 'Tiền mặt / QR', note: 'Thay mới ổ khóa cửa chính Tầng 3' },
      { date: new Date(SEED_YEAR, 7, 6), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Tầng 3', category: 'Dọn dẹp', title: 'Phí dọn nhà bàn giao', amount: 930000, paymentMethod: 'Chuyển khoản NH', note: 'Vệ sinh trước khi bàn giao khách mới' },
      { date: new Date(SEED_YEAR, 7, 7), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Vật tư', title: 'Hộp đựng chìa khóa + thẻ nhà', amount: 550000, paymentMethod: 'Tiền mặt / QR', note: '' },
      { date: new Date(SEED_YEAR, 7, 8), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Tầng G', category: 'Tiện ích', title: 'Phí rác + camera', amount: 150000, paymentMethod: 'Chuyển khoản NH', note: '' },
      { date: new Date(SEED_YEAR, 7, 9), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Tiện ích', title: 'Phí bảo vệ', amount: 400000, paymentMethod: 'Tiền mặt / QR', note: '' },
      { date: new Date(SEED_YEAR, 7, 10), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Môi giới', title: 'Phí môi giới', amount: 20000000, paymentMethod: 'Chuyển khoản NH', note: 'Hoa hồng cho thuê phòng' },
      { date: new Date(SEED_YEAR, 7, 12), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Chuyển gia đình', title: 'Chuyển mẹ đợt 1', amount: 22500000, paymentMethod: 'Chuyển khoản NH', note: 'Chuyển tiền nhà tháng 8 đợt 1' },
      { date: new Date(SEED_YEAR, 7, 18), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Chuyển gia đình', title: 'Chuyển mẹ đợt 2', amount: 37000000, paymentMethod: 'Chuyển khoản NH', note: 'Chuyển tiền nhà tháng 8 đợt 2' },
      { date: new Date(SEED_YEAR, 7, 20), year: SEED_YEAR, month: 8, type: TransactionType.EXPENSE, scope: FinanceScope.BUILDING, unitLabel: 'Tầng 3', category: 'Sửa chữa', title: 'Làm cửa ngăn Lầu 3 vs L4', amount: 6000000, paymentMethod: 'Chuyển khoản NH', note: 'Thi công cửa ngăn giữa Tầng 3 và Tầng 4' },
      // Building extra incomes - Month 8
      { date: new Date(SEED_YEAR, 7, 11), year: SEED_YEAR, month: 8, type: TransactionType.INCOME, scope: FinanceScope.BUILDING, unitLabel: 'Tầng 3', category: 'Tiền cọc', title: 'Cọc thuê nhà', amount: 60000000, paymentMethod: 'Chuyển khoản NH', note: 'Đặt cọc giữ phòng khách thuê mới' },
      { date: new Date(SEED_YEAR, 7, 15), year: SEED_YEAR, month: 8, type: TransactionType.INCOME, scope: FinanceScope.BUILDING, unitLabel: 'Cả tòa', category: 'Hỗ trợ gia đình', title: 'Mẹ chuyển hỗ trợ', amount: 5850000, paymentMethod: 'Chuyển khoản NH', note: 'Hỗ trợ chi phí sửa chữa' },
      // Sample personal expenses in Month 11 & 12
      { date: new Date(SEED_YEAR, 10, 5), year: SEED_YEAR, month: 11, type: TransactionType.EXPENSE, scope: FinanceScope.PERSONAL, unitLabel: 'Cá nhân', category: 'Đi lại', title: 'Đổ xăng & bảo dưỡng xe', amount: 600000, paymentMethod: 'Tiền mặt / QR', note: '' },
      { date: new Date(SEED_YEAR, 11, 3), year: SEED_YEAR, month: 12, type: TransactionType.EXPENSE, scope: FinanceScope.PERSONAL, unitLabel: 'Cá nhân', category: 'Sức khỏe', title: 'Phí tập Gym tháng 12', amount: 320000, paymentMethod: 'Chuyển khoản NH', note: '' },
    ];

    await prisma.transaction.createMany({ data: transactionsData });
  }

  // 5. Fixed Expense Templates (Deduplicated & cleanly split between BUILDING and PERSONAL)
  const templatesData = [
    { scope: FinanceScope.BUILDING, groupName: 'Nhà ở & Tiện ích', title: 'Tiền bảo vệ', defaultAmount: 500000, dueDay: 1, paymentMethod: 'Tiền mặt / QR' },
    { scope: FinanceScope.BUILDING, groupName: 'Nhà ở & Tiện ích', title: 'Tiền rác tòa nhà', defaultAmount: 250000, dueDay: 6, paymentMethod: 'Chuyển khoản NH' },
    { scope: FinanceScope.BUILDING, groupName: 'Nhà ở & Tiện ích', title: 'Dọn dẹp nhà chung', defaultAmount: 270000, dueDay: 15, paymentMethod: 'Tiền mặt / QR' },
    { scope: FinanceScope.BUILDING, groupName: 'Viễn thông', title: 'Tiền Internet tòa nhà', defaultAmount: 325000, dueDay: 2, paymentMethod: 'Ví điện tử (ZaloPay)' },
    { scope: FinanceScope.BUILDING, groupName: 'Viễn thông', title: 'Tiền lưu trữ Camera', defaultAmount: 50000, dueDay: 6, paymentMethod: 'Chuyển khoản NH' },
    { scope: FinanceScope.PERSONAL, groupName: 'Giải trí & Đăng ký', title: 'Netflix', defaultAmount: 275000, dueDay: 10, paymentMethod: 'Chuyển khoản NH' },
    { scope: FinanceScope.PERSONAL, groupName: 'Giải trí & Đăng ký', title: 'YouTube Music', defaultAmount: 69000, dueDay: 12, paymentMethod: 'Ví điện tử (ZaloPay)' },
    { scope: FinanceScope.PERSONAL, groupName: 'Viễn thông', title: 'iCloud+', defaultAmount: 25000, dueDay: 15, paymentMethod: 'Ví điện tử (ZaloPay)' },
    { scope: FinanceScope.PERSONAL, groupName: 'Viễn thông', title: 'Cước điện thoại', defaultAmount: 70000, dueDay: 5, paymentMethod: 'Chuyển khoản NH' },
    { scope: FinanceScope.PERSONAL, groupName: 'Công việc & Phát triển', title: 'Tiền VPS mạng', defaultAmount: 345000, dueDay: 1, paymentMethod: 'Chuyển khoản NH' },
    { scope: FinanceScope.PERSONAL, groupName: 'Đi lại & Vận hành', title: 'Tiền xăng xe', defaultAmount: 600000, dueDay: 20, paymentMethod: 'Tiền mặt / QR' },
    { scope: FinanceScope.PERSONAL, groupName: 'Sức khỏe & Thể thao', title: 'Tiền Gym', defaultAmount: 320000, dueDay: 5, paymentMethod: 'Chuyển khoản NH' },
  ];

  for (const tpl of templatesData) {
    const created = await prisma.fixedExpenseTemplate.upsert({
      where: { title: tpl.title },
      update: {},
      create: tpl,
    });

    // Seed Month 11 & Month 12 fixed expense checklist
    const m11Status =
      tpl.title === 'Tiền VPS mạng'
        ? FixedExpenseStatus.OVERDUE
        : tpl.title === 'Tiền rác tòa nhà'
          ? FixedExpenseStatus.PENDING
          : FixedExpenseStatus.PAID;

    await prisma.fixedExpenseRecord.upsert({
      where: { templateId_year_month: { templateId: created.id, year: SEED_YEAR, month: 11 } },
      update: {},
      create: {
        templateId: created.id,
        year: SEED_YEAR,
        month: 11,
        amount: tpl.defaultAmount,
        dueDay: tpl.dueDay,
        paymentMethod: tpl.paymentMethod,
        status: m11Status,
        paidAt: m11Status === FixedExpenseStatus.PAID ? new Date(SEED_YEAR, 10, tpl.dueDay) : null,
      },
    });

    await prisma.fixedExpenseRecord.upsert({
      where: { templateId_year_month: { templateId: created.id, year: SEED_YEAR, month: 12 } },
      update: {},
      create: {
        templateId: created.id,
        year: SEED_YEAR,
        month: 12,
        amount: tpl.defaultAmount,
        dueDay: tpl.dueDay,
        paymentMethod: tpl.paymentMethod,
        status: tpl.dueDay <= 5 ? FixedExpenseStatus.PAID : FixedExpenseStatus.PENDING,
        paidAt: tpl.dueDay <= 5 ? new Date(SEED_YEAR, 11, tpl.dueDay) : null,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    process.stderr.write(`Seed error: ${String(error)}\n`);
    await prisma.$disconnect();
    process.exit(1);
  });
