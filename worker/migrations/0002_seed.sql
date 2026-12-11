-- 0002_seed.sql: Initial Real Data (T8 -> T12/2025 from Google Sheets)

INSERT OR IGNORE INTO PropertySetting (
  id, buildingName, address, defaultElectricRate, bankCode, bankName, bankAccountNumber, bankAccountHolder, qrMode
) VALUES (
  1, 'Tòa nhà 793/43 Trần Xuân Soạn', '793/43 Trần Xuân Soạn, P. Tân Hưng, Q.7', 4000, 'VCB', 'Vietcombank (VCB)', '9827777721', 'TRAN HUYNH MINH TRI', 'DYNAMIC'
);

INSERT OR IGNORE INTO Unit (id, code, name, sortOrder, defaultRent, defaultWater, defaultTrash, defaultElevator, defaultOther) VALUES
  (1, 'TANG_G', 'Tầng G', 1, 25000000, 1200000, 0, 0, 0),
  (2, 'TANG_1', 'Tầng 1', 2, 14000000, 400000, 0, 400000, 0),
  (3, 'TANG_2', 'Tầng 2', 3, 20000000, 200000, 0, 500000, 0),
  (4, 'TANG_3', 'Tầng 3', 4, 20000000, 400000, 150000, 200000, 0);

INSERT OR IGNORE INTO BillingCycle (id, year, month, actualElectricBill, actualWaterBill, actualServiceBill, note) VALUES
  (1, 2025, 8, 13600000, 1850000, 1395000, 'Dữ liệu chuẩn hóa từ Tháng 8'),
  (2, 2025, 9, 13950000, 1720000, 1395000, 'Dữ liệu chuẩn hóa từ Tháng 9'),
  (3, 2025, 10, 14120000, 1640000, 1395000, 'Dữ liệu chuẩn hóa từ Tháng 10'),
  (4, 2025, 11, 14340154, 1580375, 1395000, 'Dữ liệu thực tế Tháng 11'),
  (5, 2025, 12, 17076416, 1580375, 1395000, 'Dữ liệu thực tế Tháng 12');

INSERT OR IGNORE INTO UnitBill (cycleId, unitId, oldElectricIndex, newElectricIndex, kwhUsed, electricRate, electricCost, waterCost, trashCost, elevatorCost, otherCost, rentCost, totalAmount, rentPaid, utilityPaid, status) VALUES
  -- T8
  (1, 1, 84500, 86250, 1750, 4000, 7000000, 1200000, 0, 0, 0, 25000000, 33200000, 1, 1, 'PAID'),
  (1, 2, 1620, 1810, 190, 4000, 760000, 400000, 0, 400000, 0, 14000000, 15560000, 1, 1, 'PAID'),
  (1, 3, 9200, 9740, 540, 4000, 2160000, 200000, 0, 500000, 0, 20000000, 22860000, 1, 1, 'PAID'),
  (1, 4, 5100, 5620, 520, 4000, 2080000, 400000, 150000, 200000, 0, 20000000, 22830000, 1, 1, 'PAID'),
  -- T9
  (2, 1, 86250, 88040, 1790, 4000, 7160000, 1200000, 0, 0, 0, 25000000, 33360000, 1, 1, 'PAID'),
  (2, 2, 1810, 1995, 185, 4000, 740000, 400000, 0, 400000, 0, 14000000, 15540000, 1, 1, 'PAID'),
  (2, 3, 9740, 10310, 570, 4000, 2280000, 200000, 0, 500000, 0, 20000000, 22980000, 1, 1, 'PAID'),
  (2, 4, 5620, 6090, 470, 4000, 1880000, 400000, 150000, 200000, 0, 20000000, 22630000, 1, 1, 'PAID'),
  -- T10
  (3, 1, 88040, 89830, 1790, 4000, 7160000, 1200000, 0, 0, 0, 25000000, 33360000, 1, 1, 'PAID'),
  (3, 2, 1995, 2175, 180, 4000, 720000, 400000, 0, 400000, 0, 14000000, 15520000, 1, 1, 'PAID'),
  (3, 3, 10310, 10890, 580, 4000, 2320000, 200000, 0, 500000, 0, 20000000, 23020000, 1, 1, 'PAID'),
  (3, 4, 6090, 6560, 470, 4000, 1880000, 400000, 150000, 200000, 0, 20000000, 22630000, 1, 1, 'PAID'),
  -- T11
  (4, 1, 89830, 91621, 1791, 4000, 7164000, 1200000, 0, 0, 0, 25000000, 33364000, 1, 1, 'PAID'),
  (4, 2, 2175, 2359, 184, 4000, 736000, 400000, 0, 400000, 0, 14000000, 15536000, 1, 1, 'PAID'),
  (4, 3, 10890, 11466, 576, 4000, 2304000, 200000, 0, 500000, 0, 20000000, 23004000, 1, 1, 'PAID'),
  (4, 4, 6560, 7034, 474, 4000, 1896000, 400000, 150000, 200000, 0, 20000000, 22646000, 1, 1, 'PAID'),
  -- T12
  (5, 1, 91621, 93479, 1858, 4000, 7432000, 0, 0, 0, 0, 25000000, 32432000, 0, 0, 'UNPAID'),
  (5, 2, 2359, 2540, 181, 4000, 724000, 400000, 0, 400000, 0, 14000000, 15524000, 1, 1, 'PAID'),
  (5, 3, 11466, 12008, 542, 4000, 2168000, 200000, 0, 500000, 0, 20000000, 22868000, 0, 0, 'UNPAID'),
  (5, 4, 7034, 7502, 468, 4000, 1872000, 400000, 150000, 200000, 0, 20000000, 22622000, 1, 1, 'PAID');

INSERT OR IGNORE INTO FixedExpenseTemplate (id, scope, groupName, title, defaultAmount, dueDay, paymentMethod) VALUES
  (1, 'BUILDING', 'Nhà ở & Tiện ích', 'Tiền bảo vệ', 500000, 1, 'Tiền mặt / QR'),
  (2, 'BUILDING', 'Nhà ở & Tiện ích', 'Tiền rác tòa nhà', 250000, 6, 'Chuyển khoản NH'),
  (3, 'BUILDING', 'Nhà ở & Tiện ích', 'Dọn dẹp nhà chung', 270000, 15, 'Tiền mặt / QR'),
  (4, 'BUILDING', 'Viễn thông', 'Tiền Internet tòa nhà', 325000, 2, 'Ví điện tử (ZaloPay)'),
  (5, 'BUILDING', 'Viễn thông', 'Tiền lưu trữ Camera', 50000, 6, 'Chuyển khoản NH'),
  (6, 'PERSONAL', 'Giải trí & Đăng ký', 'Netflix', 275000, 10, 'Chuyển khoản NH'),
  (7, 'PERSONAL', 'Giải trí & Đăng ký', 'YouTube Music', 69000, 12, 'Ví điện tử (ZaloPay)'),
  (8, 'PERSONAL', 'Viễn thông', 'iCloud+', 25000, 15, 'Ví điện tử (ZaloPay)'),
  (9, 'PERSONAL', 'Viễn thông', 'Cước điện thoại', 70000, 5, 'Chuyển khoản NH'),
  (10, 'PERSONAL', 'Công việc & Phát triển', 'Tiền VPS mạng', 345000, 1, 'Chuyển khoản NH'),
  (11, 'PERSONAL', 'Đi lại & Vận hành', 'Tiền xăng xe', 600000, 20, 'Tiền mặt / QR'),
  (12, 'PERSONAL', 'Sức khỏe & Thể thao', 'Tiền Gym', 320000, 5, 'Chuyển khoản NH');

INSERT INTO "Transaction" (date, year, month, type, scope, unitLabel, category, title, amount, paymentMethod, note) VALUES
  ('2025-08-05', 2025, 8, 'EXPENSE', 'BUILDING', 'Tầng 3', 'Sửa chữa', 'Sửa ổ khóa T3', 1000000, 'Tiền mặt / QR', 'Thay mới ổ khóa cửa chính Tầng 3'),
  ('2025-08-06', 2025, 8, 'EXPENSE', 'BUILDING', 'Tầng 3', 'Dọn dẹp', 'Phí dọn nhà bàn giao', 930000, 'Chuyển khoản NH', 'Vệ sinh trước khi bàn giao khách mới'),
  ('2025-08-07', 2025, 8, 'EXPENSE', 'BUILDING', 'Cả tòa', 'Vật tư', 'Hộp đựng chìa khóa + thẻ nhà', 550000, 'Tiền mặt / QR', ''),
  ('2025-08-10', 2025, 8, 'EXPENSE', 'BUILDING', 'Cả tòa', 'Môi giới', 'Phí môi giới', 20000000, 'Chuyển khoản NH', 'Hoa hồng cho thuê phòng'),
  ('2025-08-12', 2025, 8, 'EXPENSE', 'BUILDING', 'Cả tòa', 'Chuyển gia đình', 'Chuyển mẹ đợt 1', 22500000, 'Chuyển khoản NH', 'Chuyển tiền nhà tháng 8 đợt 1'),
  ('2025-08-18', 2025, 8, 'EXPENSE', 'BUILDING', 'Cả tòa', 'Chuyển gia đình', 'Chuyển mẹ đợt 2', 37000000, 'Chuyển khoản NH', 'Chuyển tiền nhà tháng 8 đợt 2'),
  ('2025-08-20', 2025, 8, 'EXPENSE', 'BUILDING', 'Tầng 3', 'Sửa chữa', 'Làm cửa ngăn Lầu 3 vs L4', 6000000, 'Chuyển khoản NH', 'Thi công cửa ngăn giữa Tầng 3 và Tầng 4'),
  ('2025-08-11', 2025, 8, 'INCOME', 'BUILDING', 'Tầng 3', 'Tiền cọc', 'Cọc thuê nhà', 60000000, 'Chuyển khoản NH', 'Đặt cọc giữ phòng khách thuê mới'),
  ('2025-08-15', 2025, 8, 'INCOME', 'BUILDING', 'Cả tòa', 'Hỗ trợ gia đình', 'Mẹ chuyển hỗ trợ', 5850000, 'Chuyển khoản NH', 'Hỗ trợ chi phí sửa chữa'),
  ('2025-11-05', 2025, 11, 'EXPENSE', 'PERSONAL', 'Cá nhân', 'Đi lại', 'Đổ xăng & bảo dưỡng xe', 600000, 'Tiền mặt / QR', ''),
  ('2025-12-03', 2025, 12, 'EXPENSE', 'PERSONAL', 'Cá nhân', 'Sức khỏe', 'Phí tập Gym tháng 12', 320000, 'Chuyển khoản NH', '');
