# Bài Vui

Mở [index.html](index.html) bằng trình duyệt để chơi ngay. Tất cả hình ảnh, phông chữ và mã trò chơi đều có sẵn trong thư mục này.

- **Xì dách** đấu với nhà cái. Rút thêm bài hoặc dằn khi đủ 16 điểm.
- **Poker Texas Hold’em** đấu tay đôi. Cả hai bên có tối đa 20 lần mức chơi. Bạn có thể xem, theo, tố, tất tay hoặc bỏ bài.
- **Tiến lên miền Nam** đấu với ba máy. Chọn các lá muốn đánh hoặc dùng **Gợi ý** nhiều lần để duyệt các bộ hợp lệ. Bấm Esc để bỏ chọn.

Mở **Hướng dẫn** trong sảnh hoặc nút ⓘ ở bàn để xem chi tiết luật. Trong **Cài đặt**, bạn có thể điều chỉnh tốc độ máy đánh, chuyển động, âm thanh và mức xu cho ván tiếp theo.

Mỗi người bắt đầu với 10.000 xu ảo. Bạn có thể nhận thêm 1.000 xu hằng ngày hoặc khi thiếu xu để vào ván. Game chỉ dùng xu ảo. Hồ sơ, xu, thành tích và 50 kết quả gần nhất được lưu trên trình duyệt nếu trình duyệt cho phép. Các bản mở từ địa chỉ hoặc tệp khác nhau có thể có dữ liệu riêng. Ván đang chơi sẽ mất khi đóng hoặc tải lại trang.

## Phát triển

Dùng Node.js 22.12 trở lên để chạy máy chủ Vite. Mở trực tiếp tệp HTML không cần Node.js.

- `npm ci` cài các gói phục vụ phát triển.
- `npm run dev` mở máy chủ cục bộ.
- `npm test` kiểm tra luật chơi, bộ bài hợp lệ và mô phỏng ván đấu.
- `npm run build` tạo trang chủ `dist/index.html` và bản ngoại tuyến `dist/Bai-Vui.html`. Mỗi tệp đã chứa đầy đủ mã trò chơi, hình ảnh, phông chữ và giấy phép.

Trên Vercel, dùng `npm run build` cho **Build Command** và `dist` cho **Output Directory**. Trang chủ `/` và đường dẫn `/Bai-Vui.html` đều mở được game.

[games.js](games.js) xử lý bài và nước đi của máy. [app.js](app.js) xử lý giao diện, lượt đánh, âm thanh và lưu dữ liệu. Thông tin về các hình do ImageGen tạo có trong [assets/ART.md](assets/ART.md). Giấy phép phông chữ Nunito và Montserrat nằm trong thư mục [assets/fonts](assets/fonts).
