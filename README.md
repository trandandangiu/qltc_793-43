# SmartLedger — Phần mềm Quản lý Thu Chi & Tòa Nhà Thông Minh

Ứng dụng quản lý thu chi tòa nhà cho thuê (4 tầng + phát sinh) tách bạch với chi tiêu cá nhân, hỗ trợ chốt điện nước tự kế thừa chỉ số, đối soát tự động với hóa đơn EVN/Nước, xuất Phiếu báo tiền kèm mã **VietQR động**, và trích lục tìm kiếm đa chiều.

## Hạ tầng Local
- **Database**: PostgreSQL 16 (Docker Container, port `5432`)
- **Backend API**: Express + TypeScript + Prisma + Zod (`http://localhost:3003`)
- **Frontend UI**: React 19 + Vite + Tailwind CSS + Recharts (`http://localhost:5138`)

## Hướng dẫn khởi chạy nhanh
```powershell
# 1. Khởi chạy PostgreSQL bằng Docker
docker compose up -d

# 2. Khởi tạo bảng & nạp dữ liệu mẫu (T8 - T12)
npm --prefix backend run db:generate
npm --prefix backend run db:push
npm --prefix backend run db:seed

# 3. Chạy Backend (port 3003)
npm --prefix backend run dev

# 4. Chạy Frontend (port 5138)
npm --prefix frontend run dev
```

Mở trình duyệt tại: **http://localhost:5138**
