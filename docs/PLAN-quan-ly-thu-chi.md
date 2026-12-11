# Kế hoạch Kiến trúc & Triển khai: Phần mềm Quản lý Thu Chi & Tòa nhà Thông minh

> **Trạng thái**: Chờ phê duyệt (Phase 2 - `/create`)  
> **Phạm vi**: Chạy Local (Docker PostgreSQL + Backend port `3003` + Frontend port `5138`)  
> **Tiêu chuẩn áp dụng**: `.agent/rules/GEMINI.md`, `code-quality.md`, `frontend.md` (`ui-ux-pro-max`).

---

## 1. Mục tiêu & Bài toán giải quyết
Chuyển đổi toàn bộ nghiệp vụ từ file Google Sheets **`Quản lý Thu chi & Ngân sách Cá nhân`** sang ứng dụng web chạy local với 4 giá trị cốt lõi:
1. **Nhập liệu tối giản (Zero-Friction)**: Tạo kỳ tháng mới tự kế thừa chỉ số điện cũ & đơn giá cố định → chỉ cần nhập 4 chỉ số đồng hồ mới + hóa đơn tổng EVN/Nước.
2. **Tự động tính toán & Đối soát (Zero-Error)**: Khắc phục triệt để lỗi lệch chỉ số cũ/mới và lỗi công thức đối soát; tự động cảnh báo khi thu điện/nước bị hụt so với hóa đơn thực tế.
3. **Phiếu báo tiền & VietQR 1-Click**: Tự sinh phiếu thu chuẩn cho từng tầng kèm mã VietQR động (Vietcombank) để tải ảnh gửi Zalo ngay lập tức.
4. **Trích lục & So sánh thông minh**: Tách bạch dòng tiền **Tòa nhà** vs **Cá nhân**, tìm kiếm/lọc đa chiều tức thời (theo từ khóa, tầng, danh mục, khoảng thời gian) kèm tự động cộng tổng và xuất Excel.

---

## 2. Kiến trúc Hệ thống & Hạ tầng Local

| Thành phần | Công nghệ | Cổng (Port) | Ghi chú |
| :--- | :--- | :---: | :--- |
| **Database** | PostgreSQL 16 (Docker Container) | `5432` | Dữ liệu lưu bền vững bằng Docker Volume (`pgdata`) |
| **Backend API** | Node.js 24 + Express + TypeScript + Prisma ORM + Zod | `3003` | REST API chuẩn, validation chặt chẽ, Unit Test với Vitest |
| **Frontend UI** | Vite + React 19 + TypeScript + Tailwind CSS + Recharts + TanStack Query | `5138` | Responsive Mobile/Desktop, xuất ảnh phiếu báo tiền (`html-to-image`) + VietQR |

### Cấu trúc thư mục dự án
```text
d:\quản lý thu chi\
├── docker-compose.yml            # PostgreSQL 16 container + volume
├── .env.example                  # Mẫu cấu hình môi trường (không hardcode secrets)
├── docs/
│   └── PLAN-quan-ly-thu-chi.md   # Kế hoạch kiến trúc
├── backend/                      # Express + Prisma + TypeScript (Port 3003)
│   ├── prisma/
│   │   ├── schema.prisma         # Database schema
│   │   └── seed.ts               # Dữ liệu mẫu thực tế T8–T12 từ Google Sheets
│   └── src/
│       ├── config/               # Env, Prisma client, Constants
│       ├── modules/
│       │   ├── settings/         # Cấu hình tòa nhà, ngân hàng VietQR, danh sách tầng
│       │   ├── billing/          # Kỳ thanh toán, chốt điện nước, đối soát, xuất phiếu
│       │   ├── transactions/     # Sổ thu/chi phát sinh, tìm kiếm & trích lục
│       │   ├── fixed-expenses/   # Mẫu chi phí cố định & checklist hàng tháng
│       │   └── analytics/        # Dashboard KPI & biểu đồ so sánh đa tháng/tầng
│       ├── middlewares/          # Error handler, Zod validator
│       └── __tests__/            # Unit tests nghiệp vụ tính toán & đối soát
└── frontend/                     # Vite + React + Tailwind (Port 5138)
    └── src/
        ├── api/                  # Client gọi API localhost:3003
        ├── components/           # Atomic UI, InvoiceModal (VietQR), Charts
        └── pages/
            ├── DashboardPage.tsx       # Tổng quan & So sánh đa tháng/tầng
            ├── BillingPage.tsx         # Chốt điện nước, Đối soát & Phiếu VietQR
            ├── TransactionsPage.tsx    # Nhập nhanh Thu/Chi & Checklist Cố định
            ├── SearchArchivePage.tsx   # Trích lục, Lọc đa chiều & Xuất Excel
            └── SettingsPage.tsx        # Quản lý Tầng, Đơn giá & Thông tin VietQR
```

---

## 3. Thiết kế Cơ sở dữ liệu (PostgreSQL + Prisma)

1. **`PropertySetting`**: Thông tin tòa nhà (`793/43 Trần Xuân Soạn, P. Tân Hưng, Q.7`), đơn giá điện mặc định (`4000`), thông tin chuyển khoản (`VCB`, `9827777721`, `TRAN HUYNH MINH TRI`).
2. **`Unit`**: Các tầng/đơn vị cho thuê (`Tầng G`, `Tầng 1`, `Tầng 2`, `Tầng 3`), tên người thuê, tiền thuê mặc định, nước/rác/thang máy mặc định, trạng thái hoạt động.
3. **`BillingCycle`**: Kỳ thanh toán theo `(year, month)` (unique), lưu hóa đơn thực tế EVN (`actualElectricBill`), hóa đơn nước (`actualWaterBill`), phí dịch vụ thực tế (`actualServiceBill`).
4. **`UnitBill`**: Chi tiết điện/nước/tiền thuê của từng tầng trong kỳ:
   - Tự động tính `kwhUsed = newElectricIndex - oldElectricIndex`, `electricCost = kwhUsed * electricRate`, `totalAmount`.
   - Kiểm tra hợp lệ: không cho phép `newElectricIndex < oldElectricIndex`.
   - Trạng thái `PAID` / `UNPAID` + thời điểm thu.
5. **`Transaction`**: Sổ thu chi phát sinh:
   - `type`: `INCOME` | `EXPENSE`
   - `scope`: `BUILDING` (Tòa nhà) | `PERSONAL` (Cá nhân)
   - `unitLabel`: `Cả tòa`, `Tầng G`, `Tầng 1`, `Tầng 2`, `Tầng 3`, `Tầng 4`, `Cá nhân`
   - `category`: `Sửa chữa`, `Tiện ích`, `Chuyển gia đình`, `Tiền cọc`, `Môi giới`, `Đăng ký định kỳ`, `Đi lại`, `Sức khỏe`, `Khác`
   - `title`, `amount`, `date`, `paymentMethod`, `note`.
6. **`FixedExpenseTemplate` & `FixedExpenseRecord`**:
   - Quản lý danh mục chi phí định kỳ (tách rõ `BUILDING` và `PERSONAL`), tự động tạo checklist đầu mỗi tháng, chống nhập trùng (`unique(templateId, year, month)`), tự đánh dấu `OVERDUE` nếu quá `dueDay`.

---

## 4. Dữ liệu khởi tạo (Seed từ Google Sheets T8–T12)
Ngay khi khởi chạy lần đầu, hệ thống tự động nạp dữ liệu thực tế từ bảng tính của bạn:
- Thông tin tòa nhà & 4 tầng (`Tầng G`, `Tầng 1`, `Tầng 2`, `Tầng 3`) đúng đơn giá thực tế.
- Dữ liệu chốt điện nước & hóa đơn thực tế các tháng **8, 9, 10, 11, 12** (đã chuẩn hóa công thức đối soát).
- Các khoản thu/chi phát sinh tiêu biểu (VD: `Sửa ổ khóa T3`, `Làm cửa ngăn Lầu 3 vs L4`, `Chuyển mẹ đợt 1 & 2`, `Cọc thuê nhà`, `Phí môi giới`...).
- Danh sách 12 khoản **Chi phí cố định hàng tháng** (đã tách rõ Tòa nhà vs Cá nhân và loại bỏ dòng Netflix bị trùng).

---

## 5. Kế hoạch Kiểm thử & Bàn giao (Phase 4)
1. **Unit Tests (Vitest)**: Kiểm tra logic tính tiền điện, kế thừa chỉ số cũ/mới, tính chênh lệch đối soát, cảnh báo hụt ngân sách, và bộ lọc trích lục.
2. **Build & Type Check**: Chạy `tsc --noEmit` và `vite build` đảm bảo không có lỗi TypeScript, không có `any` tùy tiện.
3. **Security Check**: Kiểm tra không hardcode credentials, validate toàn bộ input bằng Zod, bật CORS chuẩn cho `http://localhost:5138`.
4. **Khởi chạy Local & Xác minh thực tế**:
   - Chạy Docker PostgreSQL (`docker-compose.yml`).
   - Chạy `prisma db push` & `seed`.
   - Khởi động Backend tại `http://localhost:3003` và Frontend tại `http://localhost:5138`.
   - Kiểm tra healthcheck API & giao diện hoạt động hoàn chỉnh, viết `walkthrough.md`.
