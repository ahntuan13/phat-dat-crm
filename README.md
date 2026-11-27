# B2B Flow – Quản lý giao hàng, hóa đơn & công nợ

Web app nội bộ: quản lý **công ty khách hàng**, **báo giá / đơn hàng**, quy trình **Báo giá → Giao hàng trước → Xuất hóa đơn VAT → Thu nợ**, nhật ký giao nhận, in phiếu, xuất CSV.

Repo này trước là app Phương Dung CRM; đã đổi sang app giao hàng nhưng **giữ nguyên** project Firebase (`phuongdung-d0f3f`), tài khoản đăng nhập, GitHub và tự deploy (GitHub Pages + Vibe Host).

🔧 Developed by Ahn Tuan (chỉ dùng trong nội bộ)

## Chạy thử
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # kết quả trong dist/ (Vibe Host / GitHub Pages tự build khi push)
```

## Cấu trúc
```
index.html                    Giao diện (lấy từ file thiết kế phat_dat.html) + menu tài khoản, modal quản trị
src/main.js                   Khởi động: chế độ cục bộ hoặc đăng nhập Firebase
src/app.css                   Tailwind + style gốc + màn hình đăng nhập
src/delivery/app.js           Nghiệp vụ & vẽ giao diện (từ phat_dat.html)
src/delivery/data.js          Lưu dữ liệu: localStorage (cục bộ) hoặc Firestore realtime
src/delivery/icons.js         Icon Lucide dùng trong app
src/ui/admin.js               Menu tài khoản, Tài khoản & phân quyền, Sao lưu, Đổi mật khẩu
src/components/login.js       Đăng nhập, Quên mật khẩu, Thiết lập lần đầu
src/services/                 Phiên & vai trò, quản lý tài khoản, sao lưu đám mây
src/config/firebase-config.js Cấu hình Firebase – file duy nhất cần sửa khi đổi project
firestore.rules               Luật bảo mật Firestore (dán vào Firebase Console → Rules → Publish)
tailwind.config.js            Theme màu / font / bóng đổ của thiết kế
```

## Dữ liệu trên Firestore
| Collection | Nội dung |
|---|---|
| `companies/{id}` | Công ty KH: name, shortName, taxCode, contact, phone, address, creditLimit, color |
| `orders/{id}` | Đơn hàng: companyId, items[], status (QUOTATION/DELIVERED/INVOICED/PAID), deliveryNote, invoiceNumber, paidAmount… |
| `activities/{id}` | Nhật ký giao nhận: type, orderId, companyId, title, desc, time, completed |
| `users/{uid}` | Tài khoản: email, name, role (admin/member/viewer), active |
| `backups/…`, `config/backup` | Sao lưu đám mây |

Dữ liệu cũ của Phương Dung (customers, treatments…) vẫn nằm trong Firestore nhưng app không còn đọc; rules mới không cho truy cập. Có thể xoá trong Firebase Console khi không cần.

Lần đầu đăng nhập khi chưa có dữ liệu, app nạp bộ **dữ liệu mẫu** (4 công ty, 6 đơn). Quản trị viên xoá bằng menu tài khoản → **Xoá toàn bộ dữ liệu** (app tự sao lưu trước).

## Vai trò
| Vai trò | Quyền |
|---|---|
| Quản trị | Toàn quyền: tài khoản, sao lưu & khôi phục, dữ liệu mẫu / xoá dữ liệu |
| Nhân viên | Thêm / sửa công ty, đơn hàng, giao hàng, hóa đơn, thu nợ, nhật ký |
| Chỉ xem | Chỉ xem (nút sửa bị ẩn, rules chặn ghi) |

## Khi đổi tên miền / hosting
Thêm tên miền vào Firebase → Security → Authentication → Settings → **Authorized domains**.
