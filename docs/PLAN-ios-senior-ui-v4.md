# Kế hoạch Nâng cấp v4: Giao diện App iOS Thân thiện Người lớn tuổi, Icon & Nền Tòa nhà 3D

> **Quy trình**: `/plan` — Kế hoạch chiến lược (chưa chỉnh sửa mã nguồn)  
> **Phạm vi**: Tối ưu toàn diện trải nghiệm iOS (iPhone Safari / PWA Add to Home Screen) + Desktop, thân thiện người lớn tuổi, và tinh gọn VietQR.

---

## 1. Mục tiêu rõ ràng (4 Yêu cầu Cốt lõi)

| # | Yêu cầu | Giải pháp thiết kế chi tiết |
| :-: | :--- | :--- |
| **1** | **Giao diện App iOS dễ thao tác, dễ thấy cho người lớn tuổi** | • **Chuẩn PWA iOS**: Thêm `manifest.webmanifest`, `apple-mobile-web-app-capable`, `apple-touch-icon` (dùng chính icon tòa nhà 3D mới) và tôn trọng Safe Area (tai thỏ / thanh Home iPhone).<br>• **iOS Bottom Tab Bar trên điện thoại**: 4 tab lớn ngay tầm ngón cái (`min-h-[58px]`, icon to + chữ rõ) thay vì phải bấm menu góc trên. Trên máy tính giữ nguyên Sidebar trái thu gọn được.<br>• **Senior-Friendly UI**: Tăng cỡ chữ gốc & độ tương phản (`16px` trở lên cho nội dung, số tiền to đậm rõ nét, nút bấm tối thiểu `48px` dễ chạm không nhầm).<br>• **Mobile Card View (Không cuộn ngang)**: Ở *Chốt Điện Nước* và *Chi phí cố định*, trên màn hình điện thoại tự chuyển từ bảng ngang sang **dạng thẻ dọc lớn** cho từng tầng/khoản chi → người lớn tuổi chỉ cần cuộn dọc đọc cực rõ.<br>• **Hỗ trợ mở trực tiếp từ iPhone cùng Wi-Fi**: Frontend tự động nhận diện `window.location.hostname` để gọi Backend `:3003`, giúp mở bằng IP LAN trên iPhone chạy mượt ngay! |
| **2** | **Mặc định hiện "Chi phí cố định" trước** | Ở trang *Thu Chi & Cố định*, đặt tab mặc định là **`Chi phí cố định`** và xếp nút tab này lên đầu tiên bên trái. |
| **3** | **Dùng ảnh tòa nhà 3D vừa gửi làm Icon/Logo & Background mới** | • Cắt sạch phần khung icon 3D tòa nhà lưu vào `frontend/public/app-icon.png` → thay thế toàn bộ Logo ở Sidebar, Mobile Header, Favicon và Apple Touch Icon (iPhone Home Screen).<br>• Dùng ảnh tòa nhà 3D làm **Background toàn trang** phủ lớp kính trắng mờ dịu (`bg-white/88 backdrop-blur-sm`) và đồng bộ tone màu chủ đạo sang **Xanh Dương iOS / Trắng kính / Slate đậm** hài hòa với bầu trời xanh trong ảnh (dễ chịu cho mắt người lớn tuổi). |
| **4** | **Bỏ chức năng "Dùng ảnh QR tài khoản của tôi"** | • Xóa nút chuyển đổi QR tĩnh trong `InvoiceModal.tsx` — chỉ dùng duy nhất **VietQR động tự điền số tiền** (đã ổn định qua proxy local).<br>• Xóa khối chọn chế độ QR & upload ảnh QR trong `SettingsPage.tsx`.<br>• Dọn sạch ảnh QR tĩnh cũ (`my-vcb-qr.png`, `my-vcb-qr.jpg`) khỏi `frontend/public/`. |

> [!IMPORTANT]
> **Mở app trên iPhone cùng mạng Wi-Fi (Không cần deploy lên mạng)**:
> Hiện tại Frontend đang gọi cứng `http://localhost:3003/api`, nếu mở trên iPhone bằng IP máy tính (VD `http://192.168.1.10:5138`) thì `localhost` sẽ trỏ vào chính iPhone và không gọi được Backend. Trong bản nâng cấp này, mình sẽ cấu hình:
> 1. Frontend tự động gọi `http://${window.location.hostname}:3003/api`.
> 2. Backend cho phép CORS từ `localhost:5138` và các địa chỉ mạng LAN nội bộ (`192.168.x.x`, `10.x.x.x`, `172.16-31.x.x`) ở cổng `5138`.
> 3. Khi hoàn tất mình sẽ hiển thị sẵn **địa chỉ IP Wi-Fi local** để bạn gõ trực tiếp vào Safari trên iPhone và bấm **Chia sẻ → Thêm vào Màn hình chính**!

> [!WARNING]
> **Lưu ý cỡ chữ & thao tác trên iOS Safari**:
> Trên iPhone Safari, các ô `<input>` có `font-size < 16px` sẽ khiến Safari tự động zoom phóng to màn hình rất khó chịu. Kế hoạch này bắt buộc mọi `<input>` và `<select>` trên mobile có cỡ chữ tối thiểu **`16px` (`text-base`)** để thao tác mượt như app native.

---

## 2. Chuỗi phụ thuộc (Dependency Chain)

```mermaid
flowchart LR
  A["1. Xử lý ảnh 3D Tòa nhà -> app-icon.png & bg-building-3d.jpg + Dọn QR tĩnh cũ"] --> B["2. Backend CORS LAN + Frontend Auto-Hostname API & iOS PWA Meta"]
  B --> C["3. App Layout: iOS Bottom Tab Bar + Logo/Background mới + Senior Typography"]
  B --> D["4. Mobile Card Views cho Chốt Điện Nước & Chi phí cố định (mặc định tab Cố định)"]
  B --> E["5. Dọn bỏ ảnh QR tĩnh ở InvoiceModal & SettingsPage"]
  C & D & E --> F["6. Typecheck, Unit Test, Build & Kiểm chứng LAN/Mobile"]
```

---

## 3. Phân rã Triển khai

### Phase A — Tài nguyên Ảnh, PWA iOS & Kết nối LAN
1. **Ảnh Icon & Background**:
   - Cắt sát khung squircle tòa nhà 3D (`media_1796872747980_7b7682f8.jpg`) → `frontend/public/app-icon.png` (512×512).
   - Lưu bản mềm làm nền → `frontend/public/bg-building-3d.jpg`.
   - Xóa `frontend/public/my-vcb-qr.png`, `frontend/public/my-vcb-qr.jpg`, `frontend/public/bg-red-building.jpg`, `frontend/public/favicon.svg`.
2. **PWA iOS (`frontend/index.html` & `frontend/public/manifest.webmanifest`)**:
   - Khai báo `apple-mobile-web-app-capable`, `apple-touch-icon` trỏ `/app-icon.png`, `viewport-fit=cover`, `theme-color` xanh iOS (`#0284c7`).
3. **Kết nối LAN cho iPhone**:
   - `frontend/src/api/client.ts` & `format.ts`: tự động dùng `http://${window.location.hostname}:3003/api`.
   - `backend/src/app.ts`: cho phép CORS từ `localhost:5138` và IP mạng LAN nội bộ `:5138`.

### Phase B — Giao diện iOS thân thiện Người lớn tuổi & Cập nhật Nghiệp vụ
1. **`App.tsx` & `index.css`**:
   - Dùng `app-icon.png` làm logo ở Sidebar & Mobile Header (thay `RedBuildingLogo`).
   - Dùng `bg-building-3d.jpg` làm hình nền toàn trang phủ kính trắng sáng dịu (`bg-white/86 backdrop-blur-[3px]`), tone màu nhấn **Xanh iOS (`sky-600 / blue-600`)** tương phản cao, chữ to rõ dễ đọc.
   - Trên màn hình điện thoại (`< lg`): thay menu trượt bằng **iOS Bottom Tab Bar** cố định ở đáy màn hình (có `pb-[env(safe-area-inset-bottom)]`), 4 nút to rõ (`Tổng quan`, `Điện nước`, `Thu chi`, `Cài đặt`).
   - Nút tròn **Chi tiêu cá nhân (FAB)** tự động đặt ở `bottom-24 right-4` trên mobile để không đè lên Bottom Tab Bar.
2. **`TransactionsPage.tsx`**:
   - Đổi tab mặc định thành **`'fixed'` (Chi phí cố định)** và đưa nút *Chi phí cố định* lên đầu tiên.
   - Thêm giao diện **Card dọc to rõ** trên điện thoại cho danh sách Chi phí cố định (tên khoản chi to đậm, số tiền rõ, nút trạng thái lớn 1 chạm).
3. **`BillingPage.tsx`**:
   - Thêm giao diện **Mobile Card View** cho từng tầng trên màn hình điện thoại: mỗi tầng là 1 thẻ lớn, ô nhập **Số điện mới** to rõ (`text-lg`, `min-h-12`), nút tick `Điện nước` & `Tiền nhà` lớn dễ bấm, nút `Phiếu QR` to nổi bật.
4. **`InvoiceModal.tsx` & `SettingsPage.tsx`**:
   - Xóa hoàn toàn logic & nút chuyển đổi *"Dùng ảnh QR tài khoản của tôi"* — luôn hiển thị **VietQR tự động điền số tiền**.
   - Trong `SettingsPage.tsx`, bỏ hẳn khu vực upload ảnh QR cá nhân cho giao diện thật tinh gọn.

---

## 4. Kế hoạch Kiểm thử & Xác minh (Verification Plan)
1. **Automated Check**:
   - `npm --prefix backend run typecheck` & `test` (0 lỗi, 5/5 pass).
   - `npm --prefix frontend run build` (`tsc -b && vite build`, 0 lỗi).
2. **Xác minh thực tế Local & LAN iPhone**:
   - Kiểm tra `http://localhost:5138/app-icon.png`, `http://localhost:5138/bg-building-3d.jpg`, `http://localhost:5138/manifest.webmanifest` trả `200 OK`.
   - Kiểm tra mở tab *Thu Chi & Cố định* mặc định hiện ngay **Chi phí cố định**.
   - Kiểm tra *Phiếu QR* chỉ dùng VietQR động, không còn nút QR tĩnh; *Cài đặt* không còn khung upload ảnh QR.
   - Lấy sẵn địa chỉ IP Wi-Fi máy tính (`http://<IP-LAN>:5138`) để bạn mở trực tiếp trên iPhone kiểm tra giao diện iOS!
