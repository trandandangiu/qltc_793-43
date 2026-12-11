# Kế hoạch Nâng cấp v2: Tinh gọn Nhập liệu, Tách QR Điện Nước & Drill-down Tổng quan

> **Quy trình**: `/plan` — Kế hoạch chiến lược (chưa chỉnh sửa mã nguồn)  
> **Phạm vi**: Nâng cấp đồng bộ Database (Prisma), Backend API (`port 3003`) và Frontend UI (`port 5138`).

---

## 1. Mục tiêu rõ ràng (7 Yêu cầu Nâng cấp)

| # | Yêu cầu | Giải pháp thiết kế |
| :-: | :--- | :--- |
| **1** | **Xóa kỳ chốt điện nước** | Thêm API `DELETE /api/billing/cycles/:id` + nút **Xóa kỳ** kèm hộp thoại xác nhận (hiện rõ tên kỳ & cảnh báo xóa toàn bộ hóa đơn tầng trong kỳ đó). |
| **2** | **Phiếu QR dùng tài khoản của bạn** | Mặc định tạo **VietQR động** bằng chính STK `VCB - 9827777721 - TRAN HUYNH MINH TRI` (tự điền đúng số tiền & nội dung). Bổ sung thêm tùy chọn **Tải lên ảnh QR cá nhân** trong Cài đặt nếu bạn muốn hiển thị ảnh QR tĩnh có sẵn từ app ngân hàng. |
| **3** | **Xóa Chi phí cố định** | Thêm nút **Xóa** ở từng dòng Chi phí cố định (cho phép chọn: *Xóa khỏi tháng này* hoặc *Xóa hẳn khoản định kỳ cho các tháng sau*). |
| **4** | **Tổng quan Tòa nhà: Click xem chi tiết (Drill-down) & Bỏ Chi tiêu cá nhân** | Loại bỏ hoàn toàn chi tiêu cá nhân khỏi Tổng quan Tòa nhà. 3 thẻ KPI (**Tổng thu**, **Tổng chi**, **Điện nước**) đều click được để mở ngăn kéo chi tiết liệt kê từng khoản cấu thành. |
| **5** | **Nút tròn nổi (FAB) cho Chi tiêu cá nhân** | Thêm 1 nút tròn gọn ở góc dưới phải màn hình. Click vào mở **Modal / Drawer Chi tiêu cá nhân riêng biệt** (xem tổng chi tháng, thêm nhanh chi cá nhân, quản lý chi cố định cá nhân). |
| **6** | **Tách đóng Điện nước trước & Tách QR (Tổng / Điện nước / Tiền thuê)** | Cho phép đánh dấu thu độc lập `Tiền thuê` và `Điện nước & Dịch vụ` trên từng tầng. Modal Phiếu QR có 3 tab chuyển 1 click: **QR Tổng cộng**, **QR Chỉ Điện nước & Dịch vụ**, và **QR Chỉ Tiền thuê**. |
| **7** | **Tối giản ô nhập liệu tránh rối mắt** | Bảng Chốt điện nước chỉ để nổi bật ô nhập **Chỉ số điện mới** (gõ xong bấm `Enter` tự lưu); các cột ít thay đổi (`Số cũ`, `Nước`, `Rác`, `Thang máy`, `Tiền thuê`) hiển thị dạng text sạch và chỉnh trong popup gọn khi bấm *Sửa*. Form Nhập nhanh Thu/Chi rút gọn tối đa trường hiển thị. |

> [!IMPORTANT]
> **Thay đổi Database Schema (Không mất dữ liệu cũ)**:
> - Thêm `customQrImageUrl` (nullable text) vào `PropertySetting` để lưu ảnh QR cá nhân nếu bạn muốn tải lên.
> - Thêm `rentPaid` (boolean) và `utilityPaid` (boolean) vào `UnitBill` để theo dõi trường hợp khách đóng tiền điện nước trước khi đóng tiền nhà. Dữ liệu T8–T12 hiện có sẽ tự động đồng bộ từ trường `status` cũ (không mất dữ liệu).

> [!WARNING]
> **An toàn thao tác Xóa**:
> - Xóa kỳ thanh toán (`BillingCycle`) sẽ xóa cascade toàn bộ `UnitBill` của kỳ đó. Bắt buộc có hộp thoại xác nhận 2 bước (nhắc rõ số tầng bị ảnh hưởng) trước khi thực thi.

---

## 2. Chuỗi phụ thuộc (Dependency Chain)

```mermaid
flowchart LR
  A["1. Prisma Schema + DB Push"] --> B["2. Backend APIs (Delete Cycle, Delete Fixed, Split Payment, Drill-down)"]
  B --> C["3. Frontend: Nút tròn Chi tiêu cá nhân & Drill-down Tổng quan"]
  B --> D["4. Frontend: Tối giản Bảng Chốt Điện Nước + Nút Xóa Kỳ + QR 3 chế độ"]
  B --> E["5. Frontend: Nút Xóa Chi phí cố định + Upload Ảnh QR Cài đặt"]
  C & D & E --> F["6. Unit Test, Typecheck, Build & Xác minh Local"]
```

---

## 3. Phân rã Triển khai theo Giai đoạn

### Phase A — Database & Backend API (`backend/`)
1. **Schema (`backend/prisma/schema.prisma`)**:
   - `PropertySetting`: thêm `customQrImage String @default("")` và `qrMode String @default("DYNAMIC")` (`DYNAMIC` | `CUSTOM_IMAGE`).
   - `UnitBill`: thêm `rentPaid Boolean @default(false)` và `utilityPaid Boolean @default(false)`. Tự động đồng bộ `status = PAID` khi cả 2 đều `true`.
2. **Billing API (`billing-router.ts`)**:
   - `DELETE /api/billing/cycles/:id`: xóa kỳ thanh toán & toàn bộ `unitBills` liên quan.
   - `PATCH /api/billing/unit-bills/:id/payment-part`: bật/tắt trạng thái thu riêng cho `rentPaid` hoặc `utilityPaid` (tính lại tổng `paidAmount` chính xác theo từng phần đã thu).
3. **Fixed Expenses API (`fixed-expenses-router.ts`)**:
   - `DELETE /api/fixed-expenses/records/:id`: xóa bản ghi tháng hiện tại (có query `?deleteTemplate=true` nếu muốn xóa hẳn khoản lặp lại hàng tháng).
4. **Analytics Drill-down API (`analytics-router.ts`)**:
   - `GET /api/analytics/overview`: bỏ `personalExpense` khỏi KPI tòa nhà; bổ sung mảng chi tiết cho kỳ đang chọn:
     - `incomeBreakdown`: danh sách từng tầng đã thu (tách tiền thuê & điện nước) + các khoản thu phát sinh tòa nhà.
     - `expenseBreakdown`: hóa đơn thực tế EVN/Nước/Dịch vụ + các khoản chi phát sinh tòa nhà + chi phí cố định tòa nhà.
     - `utilityBreakdown`: bảng đối soát chi tiết từng dòng (Điện, Nước, Dịch vụ, Tổng) kèm số tiền thu, hóa đơn thực, chênh lệch và đánh giá.
5. **Settings API (`settings-router.ts`)**:
   - Cho phép lưu `customQrImage` (ảnh QR dạng Data URL tối ưu dung lượng) và `qrMode`.

### Phase B — Frontend UI/UX Tối giản & Thông minh (`frontend/`)
1. **Tổng quan Tòa nhà (`DashboardPage.tsx`)**:
   - Chỉ giữ **3 thẻ KPI cốt lõi của Tòa nhà**: `Tổng thu tòa nhà`, `Tổng chi tòa nhà`, `Điện & Nước (Chênh lệch)` + `Lãi ròng tòa nhà`. Bỏ hoàn toàn chi tiêu cá nhân khỏi trang này và bảng so sánh.
   - Biến 3 thẻ KPI thành **thẻ tương tác (có hiệu ứng hover + dòng gợi ý "Nhấn để xem chi tiết")**:
     - Click **Tổng thu** → mở Drawer/Modal danh sách toàn bộ khoản thu cấu thành.
     - Click **Tổng chi** → mở Drawer/Modal danh sách toàn bộ khoản chi cấu thành.
     - Click **Điện & Nước** → mở Drawer/Modal bảng đối soát chi tiết từng mục điện/nước/dịch vụ.
2. **Nút tròn Chi tiêu cá nhân (`PersonalExpenseFab.tsx`)**:
   - Đặt nút tròn nổi cố định góc dưới phải trên mọi trang (icon Ví cá nhân + badge gọn).
   - Click mở Drawer riêng biệt gồm: Tổng chi cá nhân tháng hiện tại, Form thêm nhanh 1 dòng (chỉ cần Số tiền + Nội dung + Danh mục), và danh sách chi tiêu + chi cố định cá nhân.
3. **Chốt Điện Nước tinh gọn + Xóa kỳ + Đóng tách phần (`BillingPage.tsx`)**:
   - Thêm nút **Xóa kỳ** màu đỏ dịu bên cạnh dropdown chọn tháng (có modal xác nhận).
   - **Tối giản bảng nhập liệu**:
     - Chỉ hiển thị duy nhất 1 ô `<input>` cho **Chỉ số mới** trên mỗi dòng (bấm `Enter` tự lưu ngay).
     - Các cột `Số cũ`, `Nước`, `Rác`, `Thang máy`, `Tiền thuê` hiển thị text gọn sạch; khi cần điều chỉnh chỉ bấm icon **Sửa** để mở modal chỉnh sửa nhanh cho tầng đó.
   - **Trạng thái thu 2 phần**: Hiển thị 2 pill nhỏ dễ bấm: `Thuê nhà` (tick/chưa) và `Điện nước` (tick/chưa) — hỗ trợ ngay trường hợp khách đóng điện nước trước.
4. **Phiếu QR 3 Chế độ + Hỗ trợ ảnh QR cá nhân (`InvoiceModal.tsx`)**:
   - Thêm thanh chọn 3 chế độ ngay đầu modal:
     - `Tổng cộng (Thuê + ĐN)`
     - `Chỉ Điện nước & Dịch vụ`
     - `Chỉ Tiền thuê nhà`
   - Tự động cập nhật danh sách khoản mục, tổng tiền, mã **VietQR động (VCB 9827777721)** và nội dung copy Zalo theo đúng chế độ chọn.
   - Hỗ trợ chuyển sang **Ảnh QR cá nhân** nếu người dùng đã tải ảnh lên trong Cài đặt.
5. **Xóa Chi phí cố định & Rút gọn Form Thu Chi (`TransactionsPage.tsx`)**:
   - Thêm nút **Xóa** (icon thùng rác) trên mỗi dòng Chi phí cố định, có tùy chọn xóa tháng này hoặc xóa hẳn định kỳ.
   - Tối giản form Nhập nhanh Thu/Chi: chỉ hiện 3 ô chính (`Số tiền`, `Nội dung`, `Tầng/Danh mục`), ẩn các trường phụ vào nút *"Thêm ghi chú / ngày"*.

---

## 4. Kế hoạch Kiểm thử & Xác minh (Verification Plan)
1. **Automated Tests (Vitest)**:
   - Bổ sung unit test cho logic tính tiền đã thu theo phần (`rentPaid` vs `utilityPaid`) và logic tính tổng theo 3 chế độ QR (`TOTAL`, `UTILITY_ONLY`, `RENT_ONLY`).
2. **Typecheck & Build**:
   - `npm --prefix backend run typecheck` & `npm --prefix frontend run typecheck` (0 lỗi).
   - `npm --prefix frontend run build` pass sạch.
3. **Manual Verification trên Local (`localhost:5138` & `localhost:3003`)**:
   - Tạo thử kỳ Tháng 1/2026 rồi bấm **Xóa kỳ** → xác nhận kỳ biến mất sạch và UI tự quay về T12/2025.
   - Đánh dấu 1 tầng đã đóng `Điện nước` nhưng chưa đóng `Tiền thuê` → mở Phiếu QR kiểm tra cả 3 tab QR (Tổng / Điện nước / Tiền thuê) tính đúng tiền & sinh đúng mã QR.
   - Ở Tổng quan Tòa nhà: click lần lượt vào **Tổng thu**, **Tổng chi**, **Điện nước** → kiểm tra hiện đúng danh sách chi tiết; xác nhận không còn dữ liệu cá nhân.
   - Click **Nút tròn Chi tiêu cá nhân** → thêm thử 1 khoản chi cá nhân và xác nhận tách biệt hoàn toàn.
   - Xóa thử 1 dòng Chi phí cố định → kiểm tra cập nhật tức thì.
