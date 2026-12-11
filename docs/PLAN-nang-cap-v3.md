# Kế hoạch Nâng cấp v3: Tích hợp QR Chính chủ Local, Copy Ảnh Zalo & Tinh gọn Toàn diện

> **Quy trình**: `/plan` — Kế hoạch chiến lược (chưa chỉnh sửa mã nguồn)  
> **Phạm vi**: Chạy 100% trên Local (`FE: 5138`, `BE: 3003`, `DB: Docker PostgreSQL`).

---

## 1. Phân tích 6 Yêu cầu & Giải pháp Kỹ thuật

| # | Yêu cầu | Giải pháp cụ thể |
| :-: | :--- | :--- |
| **1** | **Ghi nhớ thời gian ở Chi phí cố định** | Lưu `selectedYear` & `selectedMonth` vào `localStorage` (mặc định lần đầu là tháng/năm hiện tại thay vì cứng `12/2025`). Chuyển tab qua lại luôn giữ nguyên đúng tháng/năm bạn vừa chọn (áp dụng cho cả Chi phí cố định & Nút tròn Chi tiêu cá nhân). |
| **2** | **Bỏ hoàn toàn "Trích lục & Tra cứu"** | Gỡ tab `Trích lục & Tra cứu` khỏi thanh điều hướng và xóa `SearchArchivePage.tsx`. App chỉ còn **4 tab tinh gọn**: *Tổng quan* · *Chốt Điện Nước & QR* · *Thu Chi & Cố định* · *Cài đặt*. Ở *Sổ Thu / Chi* thêm bộ chọn kỳ (Tháng/Năm) + ô lọc nhanh để bấm kỳ nào xem đúng kỳ đó. |
| **3** | **Chi tiêu cá nhân: Thêm Sửa & Xóa cho Chi phí cố định** | Trong Drawer Chi tiêu cá nhân (nút tròn FAB), mỗi khoản chi cố định cá nhân có thêm nút **Sửa** (chỉnh tên, số tiền, ngày hạn) và nút **Xóa** (chọn xóa tháng này hoặc xóa hẳn định kỳ). Bổ sung API `PATCH /api/fixed-expenses/templates/:id`. |
| **4** | **Cài đặt Tòa nhà: Chỉ hiện Tầng & Giá thuê + cho Sửa** | Ẩn toàn bộ dòng chi tiết phụ (`Nước: ... · Rác: ... · Thang máy: ...`) trong danh sách Tầng. Chỉ hiển thị **Tên tầng** + **Giá thuê** thật gọn, kèm nút **Sửa** trực tiếp (inline/modal nhỏ). |
| **5** | **Chốt Điện Nước: Click thẳng vào Tầng để mở chi tiết** | Biến tên từng tầng (`Tầng G`, `Tầng 1`, `Tầng 2`, `Tầng 3`...) thành vùng bấm trực quan — click phát mở ngay popup Chi tiết & Chỉnh sửa tầng đó mà không cần tìm nút Edit nhỏ. |
| **6** | **Sửa lỗi Tải ảnh PNG + Thêm nút Copy Ảnh + Tích hợp QR Vietcombank của bạn** | 1. **Cắt sạch & tích hợp trực tiếp ảnh QR Vietcombank** bạn vừa gửi (`TRAN HUYNH MINH TRI — 9827777721`, bỏ thanh pin/sóng trên và 3 nút dưới) vào `frontend/public/my-vcb-qr.png` (chạy local 100%, không lỗi mạng/CORS).<br>2. **Sửa lỗi tải PNG**: Dùng ảnh same-origin + cấu hình `toBlob({ skipFonts: true, pixelRatio: 2 })` để khắc phục lỗi CORS từ Google Fonts và domain ngoài.<br>3. **Thêm nút "Copy Ảnh"**: Dùng Clipboard API (`ClipboardItem` `image/png`) để copy thẳng **hình ảnh phiếu** → chỉ cần sang Zalo nhấn `Ctrl + V` là gửi ngay! |

> [!IMPORTANT]
> **Nguyên nhân lỗi "Tải ảnh PNG" trước đây**:
> 1. Ảnh QR lấy từ domain ngoài (`img.vietqr.io`) và font từ `fonts.googleapis.com` khiến trình duyệt chặn `html-to-image` khi xuất canvas (lỗi Cross-Origin/Tainted Canvas).
> 2. Khi tích hợp ảnh QR chính chủ của bạn thẳng vào `frontend/public/my-vcb-qr.png` (same-origin local) và bật `skipFonts: true` (kèm fallback proxy backend `/api/settings/vietqr-proxy` nếu bạn muốn bật lại chế độ VietQR động), cả **Tải ảnh PNG** lẫn **Copy Ảnh (Ctrl+V vào Zalo)** sẽ hoạt động mượt 100% trên local.

> [!WARNING]
> **Quyền Clipboard khi Copy Ảnh trên trình duyệt**:
> `navigator.clipboard.write` yêu cầu ngữ cảnh an toàn (`http://localhost:5138` được Chrome/Edge mặc định tin cậy là secure context). Hệ thống sẽ có thông báo rõ ràng *"Đã copy ảnh phiếu — nhấn Ctrl+V vào Zalo để gửi"* khi thành công.

---

## 2. Chuỗi phụ thuộc (Dependency Chain)

```mermaid
flowchart LR
  A["1. Cắt & lưu ảnh QR Vietcombank vào frontend/public/my-vcb-qr.png"] --> B["2. Backend: Thêm PATCH fixed-expenses/templates/:id & VietQR proxy local"]
  B --> C["3. Frontend: Sửa InvoiceModal (QR local + Tải PNG + Copy Ảnh PNG)"]
  B --> D["4. Frontend: Gỡ Trích lục, thêm nhớ thời gian localStorage & lọc kỳ Sổ Thu Chi"]
  B --> E["5. Frontend: Sửa/Xóa cố định trong FAB, gọn Cài đặt Tầng, Click tên Tầng ở Chốt ĐN"]
  C & D & E --> F["6. Typecheck, Unit Test, Build & Xác minh thực tế Local"]
```

---

## 3. Phân rã Triển khai

### Phase A — Xử lý Ảnh QR & Backend API (`backend/`)
1. **Ảnh QR chính chủ**: Cắt gọn ảnh bạn vừa tải lên (chỉ giữ khung thẻ mã QR Vietcombank `VietQR / napas 247 / TRAN HUYNH MINH TRI / 9827777721` thật sắc nét), lưu vào `frontend/public/my-vcb-qr.png`.
2. **`fixed-expenses-router.ts`**: Thêm `PATCH /api/fixed-expenses/templates/:id` để cập nhật tên, số tiền mặc định, ngày đến hạn (và tự cập nhật bản ghi tháng hiện tại nếu đang chọn).
3. **`settings-router.ts`**: Cập nhật mặc định `qrMode = "CUSTOM_IMAGE"` dùng `/my-vcb-qr.png`; thêm endpoint proxy `GET /api/settings/vietqr-proxy` (nếu người dùng chuyển sang VietQR động thì ảnh vẫn đi qua `localhost:3003` kèm CORS header chuẩn để tải/copy ảnh không bao giờ lỗi).

### Phase B — Frontend Tinh gọn & Sửa lỗi Ảnh (`frontend/`)
1. **`App.tsx` & `TransactionsPage.tsx`**:
   - Xóa tab `Trích lục & Tra cứu` khỏi navigation và xóa `SearchArchivePage.tsx`.
   - Thêm hook/helper `usePersistedPeriod` lưu `year / month` vào `localStorage` cho Chi phí cố định và Sổ Thu/Chi (có bộ chọn kỳ tháng/năm ngay trên Sổ Thu/Chi).
2. **`PersonalExpenseFab.tsx`**:
   - Dùng chung cơ chế lưu thời gian đã chọn (`localStorage`).
   - Thêm nút **Sửa** (mở inline form chỉnh tên + số tiền + ngày hạn) và nút **Xóa** (chọn xóa tháng này hoặc xóa hẳn định kỳ) cho từng khoản chi cố định cá nhân.
3. **`SettingsPage.tsx`**:
   - Danh sách Tầng chỉ hiển thị **Tên tầng** + **Giá thuê** + nút **Sửa** (chỉnh nhanh tên tầng & giá thuê trực tiếp). Bỏ dòng thông số nước/rác/thang máy nhỏ ở dưới.
4. **`BillingPage.tsx`**:
   - Click trực tiếp vào tên tầng (VD: `Tầng G`, `Tầng 1`...) mở ngay popup Chi tiết & Chỉnh sửa tầng đó.
5. **`InvoiceModal.tsx`**:
   - Mặc định hiển thị ảnh QR Vietcombank chính chủ (`/my-vcb-qr.png`) của bạn (vẫn giữ nút chuyển nhanh sang VietQR động nếu cần).
   - **Tải ảnh PNG**: Dùng `toBlob(..., { pixelRatio: 2, skipFonts: true, backgroundColor: '#ffffff' })` → tạo ObjectURL và tải file `.png` mượt mà.
   - **Copy Ảnh (nút chính)**: Copy trực tiếp blob `image/png` vào Clipboard để dán `Ctrl+V` thẳng vào Zalo. Giữ thêm nút nhỏ *Copy chữ* bên cạnh.

---

## 4. Kế hoạch Kiểm thử & Xác minh (Verification Plan)
1. **Automated Check**:
   - `npm --prefix backend run test` & `typecheck` (0 lỗi).
   - `npm --prefix frontend run typecheck` & `build` (0 lỗi).
2. **Xác minh thực tế trên Local (`http://localhost:5138`)**:
   - Đổi tháng/năm ở *Chi phí cố định*, chuyển sang *Tổng quan* rồi quay lại → kiểm tra giữ nguyên đúng tháng/năm đã chọn.
   - Xác nhận thanh menu chỉ còn 4 tab (không còn *Trích lục & Tra cứu*).
   - Mở nút tròn *Chi tiêu cá nhân* → thử Sửa & Xóa 1 khoản chi cố định cá nhân.
   - Vào *Cài đặt Tòa nhà* → xác nhận chỉ hiện Tầng + Giá thuê và sửa được giá thuê.
   - Vào *Chốt Điện Nước* → click thẳng vào tên `Tầng 3` → mở ngay popup chi tiết.
   - Mở *Phiếu QR* → kiểm tra hiển thị sắc nét ảnh QR Vietcombank của bạn, bấm **Tải ảnh PNG** tải file về thành công, bấm **Copy Ảnh** copy ảnh vào clipboard thành công.
