# Trị Liệu

Mã nguồn website tiếng Việt theo kế hoạch phát triển Trị Liệu. Khách có thể xem chuyên gia, mức phí và cách gặp trước khi gửi yêu cầu hẹn. Điều phối xác nhận giờ bằng quy trình thủ công trong đợt thử nghiệm.

## Chạy trên máy

Cần **Node.js 24 trở lên**. Dự án dùng HTML render phía máy chủ, JavaScript, CSS và SQLite tích hợp trong Node.js. Có thể chạy ngay sau khi giải nén.

```sh
npm start
```

Mở [trang chủ](http://127.0.0.1:3000/) và [khu vực điều phối](http://127.0.0.1:3000/dieu-phoi). Tài khoản demo mặc định là **admin**, mật khẩu **tri-lieu-demo-2026**. Dùng **ban@example.com** hoặc **0900000000** để thử yêu cầu. Chế độ mặc định chạy trên loopback và dữ liệu lưu trong `data/tri-lieu.sqlite`.

```sh
npm test
```

Nếu PowerShell chặn script `npm.ps1`, dùng `npm.cmd start` và `npm.cmd test`. Có thể chạy trực tiếp bằng `node --env-file-if-exists=.env src/server.mjs`.

## Thử luồng chính

1. Tại trang chủ, chọn **Xem chuyên gia và chi phí**. Mở hồ sơ đang nhận yêu cầu và xem hình thức, giá, thời lượng.
2. Chọn **Gửi yêu cầu hẹn**, nhập liên hệ mẫu, đọc thông báo dữ liệu và gửi. Màn hình hiển thị mã yêu cầu và thời hạn phản hồi.
3. Đăng nhập điều phối và mở yêu cầu vừa tạo. Chọn **Ghi nhận đã liên hệ**, rồi nhập một giờ tương lai và nơi hoặc cách tham gia.
4. Chọn **Xác nhận lịch**. Đổi giờ, hủy và các việc cần liên hệ xuất hiện trong chi tiết. Khoảng trùng giờ của cùng chuyên gia bị chặn. Điều phối tự gửi thông tin qua kênh đã thống nhất và đánh dấu **Đã thực hiện** trong hàng đợi.
5. Dùng khu vực **Hồ sơ chuyên gia** để tạo hồ sơ, bật xuất bản và bật nhận lịch. Dùng **Duyệt bài viết** để ghi tác giả, người duyệt và trạng thái.

Màn hình **Lịch của tôi** dành cho tài khoản chuyên gia, chỉ hiện các lịch đã xác nhận được phân công và thông tin tham gia. Tạo tài khoản điều phối hoặc chuyên gia bằng lệnh dưới đây sau khi đặt biến môi trường `STAFF_PASSWORD` qua công cụ quản lý bí mật của bạn. Lệnh áp dụng lại tài khoản cùng tên để thay mật khẩu hoặc cập nhật vai trò.

```sh
node --env-file-if-exists=.env src/staff.mjs dieu-phoi-1 coordinator
node --env-file-if-exists=.env src/staff.mjs chuyen-gia-1 expert an-nhien
```

## Chỗ sửa nội dung và chức năng

| Nơi | Nội dung |
| --- | --- |
| `src/content.mjs` | Hồ sơ demo, lĩnh vực, bài viết, hướng dẫn và câu hỏi thường gặp. |
| `src/views.mjs` | Nội dung trang, biểu mẫu, metadata và các màn hình quản trị. |
| `public/style.css`, `public/site.js` | Giao diện đáp ứng theo độ rộng màn hình và hành vi tăng cường ở biểu mẫu. |
| `src/server.mjs` | Định tuyến, kiểm tra nguồn gửi, session, kiểm soát quyền, HTML và API JSON. |
| `src/store.mjs` | SQLite, hồ sơ, lịch, trạng thái, nhật ký thao tác, giới hạn tần suất, đo lường và ẩn danh dữ liệu. |
| `test/app.test.mjs` | Ca kiểm thử tích hợp cho HTTP, dữ liệu, truy cập và đặt hẹn. |

Ảnh phòng tư vấn đã được tạo bằng công cụ ImageGen tích hợp và tối ưu WebP tại `public/room.webp`. Có thể thay bằng ảnh có quyền sử dụng. Ảnh đại diện có thể thêm ở `public/experts/<slug>.webp`. Khi thiếu ảnh, giao diện dùng chữ cái trong tên. Ảnh hồ sơ chỉ được phục vụ khi hồ sơ đủ điều kiện xuất bản.

<details>
<summary>Prompt tạo ảnh trang chủ</summary>

> Create a single photorealistic editorial website hero photograph for a Vietnamese mental wellbeing counselling practice. Landscape 4:3 composition, no text/logos. Calm welcoming modern Vietnamese counselling room. Two oatmeal linen armchairs angled toward each other, a low oak side table with a water glass, olive branches in a clay vase, sheer floor-to-ceiling curtains with soft warm afternoon light from the left, subtle sage green wall and warm sand tones. Candid high-end interior photography, realistic materials, refined quiet daylight, natural shadow, no people, clean scene. Keep the seating visible near center for responsive crops.

</details>

## API tham chiếu

| Phương thức | Đường dẫn | Hợp đồng |
| --- | --- | --- |
| GET | `/api/experts` | Danh sách công khai, hỗ trợ `q`, `topic`, `modality`. |
| GET | `/api/experts/{slug}` | Hồ sơ công khai, trả 404 khi hồ sơ chưa xuất bản hoặc không tồn tại. |
| POST | `/api/booking-requests` | JSON với `requestKey` (UUID v4), `expertSlug`, `modality`, `contactMode`, `contact`, `acknowledge` và các trường tùy chọn `displayName`, `timePreference`, `source`. |
| GET | `/healthz` | Phản hồi máy chủ dùng cho kiểm tra hoạt động. |

`modality` nhận `online` hoặc `offline`. `contactMode` nhận `email` hoặc `phone`. `acknowledge` nhận `true` hoặc chuỗi `1`. Dùng cùng khóa và dữ liệu khi thử lại sau lỗi mạng. API trả 201 cho yêu cầu mới, 200 cho lần thử lại trùng khớp, 422 cho dữ liệu sai, 409 cho xung đột, 429 khi vượt giới hạn và 503 khi tạm dừng tiếp nhận.

## Mở môi trường thật

1. Dùng `.env.example` làm bản mẫu. Đặt `APP_MODE=production`, `APP_ORIGIN` là origin HTTPS thật, `APP_SECRET` ngẫu nhiên, `ADMIN_PASSWORD` riêng, `OPERATOR_NAME`, `PRIVACY_EMAIL`, `SUPPORT_EMAIL` và `POLICY_VERSION`. Giữ `BOOKING_OPEN=false` lúc thiết lập. Dùng một tệp SQLite riêng cho production.
2. Cấu hình `SLA_HOURS` theo số giờ liên tục mà đội đáp ứng được, kể cả thứ Bảy và Chủ nhật nếu khoảng này đi qua cuối tuần. Nếu đội dùng giờ làm việc, chỉnh công thức hạn phản hồi và thêm ca kiểm thử ngày nghỉ trước khi công bố. Sắp người trực, người dự phòng và thời hạn lưu dữ liệu theo quy trình đã duyệt.
3. Triển khai Node 24 với HTTPS qua reverse proxy và ổ đĩa ghi được, bền vững. Có thể dùng `Dockerfile` và gắn volume ở `/app/data`. Dùng một instance ghi SQLite. Nếu proxy thay địa chỉ máy khách, cấu hình IP của proxy trực tiếp qua `TRUST_PROXY_IP` và cho proxy kiểm soát phần tử cuối của `X-Forwarded-For`. Chặn truy cập thẳng cổng ứng dụng ở ngoài mạng nội bộ.
4. Xác minh chuyên gia, thêm giá, thời lượng và hình thức đang phục vụ. Đối chiếu nội dung quyền riêng tư với cách vận hành. Duyệt bài trước khi xuất bản và kiểm tra liên kết, hiển thị trên điện thoại, quyền truy cập và quy trình phục hồi.
5. Bật `BOOKING_OPEN=true` sau khi điều phối thử xuyên suốt. Chủ hệ thống có nút tạm dừng nhận mới mà vẫn xử lý được hồ sơ đã lưu. Bật `ALLOW_MATCHING=true` nếu đội có thể xử lý yêu cầu chưa chọn chuyên gia.

Bản hiện tại chạy theo mô hình máy chủ Node với SQLite. Nếu hạ tầng đích là **Vercel Functions**, hãy chuyển lớp lưu trữ sang cơ sở dữ liệu bền vững và kiểm thử lại transaction, session, giới hạn tần suất và truy cập đồng thời trước khi mở nhận hẹn.

### Vận hành dữ liệu

- Giới hạn quyền tải bản sao cơ sở dữ liệu. Sao lưu bằng cơ chế nhất quán với SQLite WAL và thử phục hồi trước khi mở dịch vụ. Kiểm soát mã hóa ổ đĩa, sao lưu và tin cậy giữa proxy với ứng dụng trong môi trường triển khai.
- Chạy `npm run redact` để đếm yêu cầu đã kết thúc đủ điều kiện ẩn danh theo `RETENTION_DAYS`. Khi quy trình đã được đội duyệt và thử trên staging, lên lịch `npm run redact -- --apply` để gỡ thông tin liên hệ, tên xưng hô và thông tin tham gia của các yêu cầu đó. Thời hạn lưu nhật ký, bản sao lưu và yêu cầu còn mở cần được quản lý trong quy trình vận hành.
- Bảng điều phối đếm yêu cầu, xác nhận, buổi diễn ra và quá hạn. Số lần xem hồ sơ và gửi yêu cầu theo kênh là số đếm tổng hợp, gồm lượt xem lặp. Dùng `?source=expert`, `?source=facebook` hoặc `?source=zalo` trên URL hồ sơ để theo dõi nguồn. Hệ thống giữ mã nguồn đã biết, không dùng trình ghi phiên hoặc analytics bên ngoài.
- Tự đánh giá và sàng lọc dùng trang thông tin chờ duyệt. Phát hành bộ câu hỏi, quy tắc theo dõi và nội dung hỗ trợ sau khi có xét duyệt chuyên môn. Phần xác nhận lịch dùng tác vụ thủ công. Trang giới thiệu và quyền riêng tư là bản nội dung để đơn vị vận hành đối soát trước khi công khai.

## Đưa mã nguồn vào Codex

Giải nén vào một thư mục mới, mở thư mục `tri-lieu` trong Codex, sau đó mở và gửi nội dung `PROMPT-CODEX.md`. Mở trong thư mục riêng trước khi tích hợp với kho mã nguồn khác.
