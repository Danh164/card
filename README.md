# Casino TechNews

Mở [Casino TechNews trực tuyến](https://card-mu-amber.vercel.app/) để chơi và lưu tiến độ theo tài khoản. Muốn chơi ngoại tuyến, mở [Casino-TechNews.html](dist/Casino-TechNews.html) trong trình duyệt. Tệp đã đóng gói chứa cả hình ảnh, phông chữ, âm thanh và mã trò chơi. Nếu vừa tải mã nguồn, dùng `npm ci` rồi `npm run build` để tạo tệp này. Bạn cũng có thể mở thẳng [index.html](index.html) để chơi với máy.

## Đăng nhập, kết bạn và mời chơi

Dùng [trang đăng nhập](https://card-mu-amber.vercel.app/#taikhoan) trên Vercel. Nếu muốn chơi trong mạng nội bộ, chạy `npm start` và mở [Casino TechNews trên máy chủ cục bộ](http://localhost:3000/). Trên điện thoại hoặc máy khác cùng Wi-Fi, dùng địa chỉ mạng in trong terminal. Mọi người cần mở cùng máy chủ.

1. Chọn **Đăng nhập → Tạo tài khoản**. Tên đăng nhập dài 3–18 ký tự gồm chữ cái không dấu, số và dấu gạch dưới. Mật khẩu dài 8–128 ký tự. Chọn ảnh đại diện ở sảnh để đổi hồ sơ hoặc đăng xuất.
2. Trong **Bạn bè**, nhập tên đăng nhập để kết bạn, kể cả khi người đó đang ngoại tuyến. Mục **Lời mời** cho phép đồng ý, từ chối hoặc hủy yêu cầu đã gửi.
3. Chọn **Bạn bè → Online → Mời chơi**, rồi chọn trò. Game tạo phòng và gửi lời mời. Nếu đã có phòng, bấm **Mời người chơi** và chọn **Mời vào phòng**. Bạn có thể mời cả người chưa kết bạn đang rảnh.
4. Người nhận chọn **Vào phòng** từ thông báo hoặc mục **Lời mời**. Lời mời có hiệu lực trong 90 giây và hết hiệu lực khi phòng đầy, đóng, bắt đầu ván hoặc người mời rời phòng.

Tên đăng nhập, tên hiển thị, ảnh đại diện và trạng thái online hiển thị cho người đã đăng nhập trên cùng máy chủ. Hồ sơ và bạn bè được lưu trên máy chủ. Phiên đăng nhập kéo dài tối đa 7 ngày.

Trên Vercel, đăng nhập trước khi chơi để đồng bộ xu ảo, thành tích, 50 kết quả gần nhất, mức cược lại và cài đặt chơi với máy. Đợi sảnh báo **Đã đồng bộ** trước khi đổi thiết bị. Khi mất mạng, giữ trang mở để thử lưu lại khi có kết nối hoặc nhấn **Thử lại**. Nếu hai máy cùng thay đổi tiến độ, máy có bản cũ sẽ báo **Có bản lưu mới**. Nhấn **Tải lại trang** để nhận bản trên máy chủ. Các thay đổi chưa lưu trên máy cũ sẽ bị bỏ qua.

Tiến độ khách lưu riêng trong trình duyệt. Máy chủ Node cục bộ dùng kho tài khoản SQLite riêng, lưu tiến độ theo tài khoản trên từng trình duyệt. Dữ liệu cục bộ không tự chuyển sang Vercel.

## Chơi online

Trên máy chủ Node hoặc Vercel có Neon, chọn **Chơi online** để xem **Phòng đang chờ**. Nhấn **Vào** để tham gia ngay. Danh sách tự cập nhật sau 10 giây, hoặc nhấn **Làm mới**. Chỉ các phòng công khai chưa bắt đầu và còn ghế mới xuất hiện.

Khi tạo phòng từ sảnh, bỏ chọn **Hiện trong danh sách phòng** nếu chỉ muốn chơi với bạn bè. Phòng tạo từ lời mời mặc định là riêng tư. Bản HTML tĩnh dùng mã phòng như sau.

1. Chọn **Chơi online**, chọn trò và chọn mức cược 50, 100, 200 hoặc 500 điểm. Với Tiến lên, chọn thêm **Theo ván** hoặc **Đếm lá**. Nếu chưa đăng nhập, nhập tên. Nhấn **Tạo phòng**.
2. Gửi mã phòng 6 ký tự cho bạn bè. Người cùng chơi mở game, chọn **Nhập mã** rồi **Vào phòng**. Khi chơi trên web, nút **Sao chép link** tạo liên kết điền sẵn mã.
3. Xì dách, Poker, Ba lá, Tài xỉu, Bầu cua, Bass và Đua ngựa nhận 2–10 người. Cát tê tối đa 8 người, Sâm 5, Tiến lên, Mậu binh và Phỏm 4 để đủ bài trong bộ 52 lá. Nhấn **Bảng điểm** để xem xếp hạng theo tổng điểm, số ván thắng, số ván đã chơi và điểm ván vừa kết thúc của từng người đang ở phòng. Với Tiến lên, chủ phòng chọn **Theo ván** hoặc **Đếm lá** trong phòng chờ rồi bấm **Bắt đầu**.
4. Chạm biểu tượng mặt cười để gửi biểu cảm. Chạm mã phòng để xem tổng điểm và số ván thắng. Bấm **Chi tiết** khi kết thúc để xem kết quả từng ghế. Khi mọi người sẵn sàng, ván mới bắt đầu. Ở các trò đặt phỉnh, chọn **Chơi lại** để giữ cược cũ hoặc **Đặt mới** để chọn lại các cửa.

Chủ phòng chọn mức cược chung khi tạo phòng, kể cả khi mời từ danh sách bạn bè. Mọi người xem mức này trong phòng chờ và bảng điểm. Mỗi lượt chơi bài có 30 giây. Điểm online chỉ tính trong phòng, tách khỏi ví xu và thành tích chơi với máy. Tất cả đều là điểm ảo.

- **Xì dách** giữ luật đấu tay đôi khi có 2 người. Từ 3 người, vị trí nhà cái luân phiên sau mỗi ván. Cái đi cuối và so bài với từng người, mỗi cửa bằng mức cược phòng. Người chơi dằn từ 16 điểm. Từ 15 điểm, cái có thể nhấn **Xét** dưới từng cửa rồi rút thêm trước khi xét cửa khác. **Xét tất cả** chốt các cửa còn lại. Các cửa đã xét giữ kết quả cũ kể cả khi cái quắc sau đó. Điểm được cộng một lần cuối ván. Hết giờ, máy rút đến khi được dằn hoặc đủ 5 lá. Người khác quắc vẫn phải chờ cái chơi xong. Cùng quắc thì hòa.
- **Poker** bắt đầu mỗi ván với 20 lần mức cược phòng cho mỗi ghế. Cược lớn bằng mức cược phòng, cược nhỏ bằng một nửa. Hết giờ, máy tự xem nếu có thể hoặc bỏ bài. Những người đồng hạng cao nhất chia tổng cược, điểm dư chia theo thứ tự từ sau ghế D. Bài của người đã bỏ luôn được giữ kín.
- **Tiến lên** chia 13 lá mỗi người. Người hết bài đầu tiên được ghi một ván thắng. Theo ván, mỗi người thua trả một lần mức cược phòng. Đếm lá, mỗi người thua trả theo số lá còn lại. Ví dụ ở mức 100 điểm, nếu còn 2, 4, 7 lá thì ba người trả 200, 400, 700 điểm và người về nhất nhận 1.300 điểm. Tiền chặt riêng từng lần: heo đen ½ mức, heo đỏ 1 mức, đôi heo cộng giá trị hai lá; ba đôi thông/tứ quý 2 mức, bốn đôi thông 3 mức (tính theo bộ bị chặt). Người đánh bộ bị chặt trả người chặt. Bảng điểm tách tiền ván và tiền chặt. Hết giờ, máy tự bỏ lượt hoặc đánh lá nhỏ nhất khi mở vòng.
- **Tài xỉu, Bầu cua, Bass và Đua ngựa** cho cả bàn 30 giây để đặt cùng lúc. Mỗi phỉnh bằng mức cược phòng. Nhấn **START** ở Bass hoặc **Chốt cược** ở ba trò còn lại để xác nhận. Khi tất cả đã chốt hoặc hết giờ, cả phòng nhận chung một kết quả. Cược của người khác được giữ kín đến lúc đó. Ai chưa chốt được bỏ qua. Mỗi người tính điểm riêng với nhà cái ảo.

Chủ phòng cần giữ trang mở. Đóng hoặc tải lại trang chủ phòng sẽ kết thúc phòng. Thanh trên cùng cho biết lượt vừa qua và lượt hiện tại, hoặc số người đã chốt ở bàn đặt phỉnh.

### Khi khách mất kết nối

Máy chủ Node và bản HTTPS có Neon giữ ghế khách **30 giây từ khi phát hiện mất kết nối**. Bản HTTPS đánh dấu vắng nếu lần ghi nhận gần nhất đã qua 10 giây. Khi kết nối lại hoặc tải lại cùng thẻ trình duyệt, người chơi tự nhận lại bài, điểm và lượt hiện tại. Mã khôi phục chỉ nằm trong bộ nhớ phiên của thẻ. Cần giữ nguyên tài khoản và cho phép lưu phiên để khôi phục sau khi tải lại.

Đồng hồ lượt vẫn chạy. Nếu hết lượt, bàn áp dụng quy tắc hết giờ của trò đang chơi. Khách chủ động rời bàn hoặc hết thời gian giữ ghế thì ván dừng, mọi người về phòng chờ. Bản tệp tĩnh dùng PeerJS vẫn dừng ván khi khách mất kết nối.

### Chọn cách kết nối

- **Bản Vercel có Neon** chuyển tin nhắn phòng qua HTTPS tại `/api/room`. Hai người có thể dùng Wi-Fi và 4G khác nhau. Cả hai cần mở cùng địa chỉ web và tải lại trang sau khi cập nhật. Danh sách có thể mất vài giây để cập nhật. Chủ phòng phải giữ trình duyệt mở để điều hành ván chơi.
- **Tệp HTML hoặc web tĩnh**. Chế độ khách dùng mã phòng và không cần đăng nhập. Hai bên có thể ở khác mạng. Mỗi người mở bản đóng gói cùng phiên bản, có Internet và trình duyệt hỗ trợ WebRTC. PeerJS Cloud giúp thiết lập kết nối. Trình duyệt chủ phòng giữ bộ bài, kiểm tra lượt và gửi cho từng khách phần bài được phép xem. Chỉ dùng với bạn bè tin cậy. Nếu mạng chặn WebRTC hoặc không liên lạc được với dịch vụ kết nối, hãy dùng máy chủ Node.
- **Máy chủ Node**. Chạy `npm start` rồi mở `http://localhost:3000`. Thiết bị cùng Wi-Fi dùng địa chỉ mạng in trong terminal hoặc liên kết mời của chủ phòng. Mọi người phải kết nối tới cùng máy chủ. Máy chủ quản lý bộ bài và lượt chơi qua WebSocket. Chế độ này dùng được trong mạng nội bộ khi không có Internet sau khi cài các gói.
- Phòng WebSocket và phòng WebRTC hoạt động độc lập. Nếu mã không tìm thấy, kiểm tra hai bên đã mở cùng loại bản chơi và chủ phòng còn ở bàn.

## Chơi với máy

Trong sảnh, chọn trò hoặc nhấn **Chơi lại** bên dưới lời chào. Chọn phỉnh 50, 100, 200 hoặc 500 xu, chọn thêm cách tính nếu chơi Tiến lên rồi nhấn **Vào bàn**. Bấm **Ván mới** để tiếp tục cùng mức cược. Muốn đổi mức, trở về sảnh và chọn lại trò. Tiến lên cần đủ xu dự phòng trước ván để không âm ví (8× mức Theo ván hoặc 20× mức Đếm lá; không trừ số dự phòng khi vào bàn). Gợi ý trong ván chỉ dùng thông tin đã lộ. Bạn có thể tắt gợi ý Xì dách và Poker trong **Cài đặt**.

Cả ba trò bài đều có đồng hồ 30 giây mỗi lượt khi chơi với máy hoặc online. Mở cài đặt, xem gợi ý hay xếp bài không đặt lại đồng hồ. Hết giờ, Poker tự xem nếu miễn phí hoặc bỏ bài nếu cần theo. Tiến lên tự bỏ lượt hoặc đánh lá thấp nhất khi mở vòng. Xì dách tự dằn nếu đủ điểm hoặc rút thêm đến khi được dằn, đủ 5 lá hay quắc.

- **Xì dách** cho chọn từ 1 đến 5 máy. Với 1 máy, bạn đấu với nhà cái. Bạn được dằn từ 16 điểm. Với 2 hoặc 3 lá, Át có thể tính 1, 10 hoặc 11. Từ lá thứ 4, mọi lá Át trên tay đều tính 1, kể cả những lá đã rút trước đó. Quy tắc này áp dụng cho cả người chơi và nhà cái. Nhấn tỷ lệ quắc để xem rủi ro rút lá tiếp theo. Ngay cả khi bạn quắc, nhà cái vẫn rút đến ít nhất 17 điểm hoặc đủ 5 lá rồi mới so. Nếu cả hai cùng quắc thì hòa. Xì dách và Xì bàng được xét ngay sau khi chia.
  - Với 2–5 máy, bạn làm cái và đi cuối. Chuẩn bị một lần mức cược cho mỗi cửa. Từ 15 điểm, bấm **Xét cửa** để chốt riêng từng kết quả hoặc chọn **Xét tất cả**. Bạn có thể rút thêm giữa các lần xét. Đã xét ở điểm nào thì giữ kết quả ở điểm đó, kể cả khi bạn quắc sau này.
- **Poker Texas Hold’em** có 2–6 ghế. Mỗi người vào bàn với cùng số phỉnh, tối đa 20 lần cược lớn. Bấm **Ván mới** để giữ số ghế và chuyển nút chia bài **D** sang người kế tiếp. **Nhật ký** ghi số phỉnh thêm vào quỹ theo từng vòng cược. Bài của người đã bỏ luôn được giữ kín với những người khác. Bạn có thể xem, theo, tố, tất tay hoặc bỏ bài. Khi chỉ còn bạn và một đối thủ, nhấn **Phân tích bài** hoặc **Hòa vốn** để xem phần tổng cược kỳ vọng khi so bài với một tay bài ngẫu nhiên. Máy tính trên 320 lượt chia mô phỏng, hoặc xét mọi cặp bài có thể có của đối thủ khi đã mở đủ 5 lá chung. Khi so bài, năm lá tạo thành bộ thắng sáng lên.
- **Tiến lên miền Nam** đấu với ba máy. Chọn **Theo ván** để mỗi người thua trả một lần mức chơi hoặc **Đếm lá** để trả theo số lá còn lại nhân mức chơi. Chạm từng lá hoặc vuốt ngang để chọn cả dãy.
- **Tài xỉu** dùng tổng ba viên xúc xắc. Xỉu từ 3 đến 10, Tài từ 11 đến 18. **Bộ ba vẫn tính tổng**. Ví dụ, đặt 1.500 xu vào Tài và ra 5–5–5 sẽ lãi 1.500 xu. Có 39 cửa gồm Tài, Xỉu, Chẵn, Lẻ, bộ ba bất kỳ, 16 tổng điểm, 6 đôi, 6 bộ ba theo số và 6 mặt số. Đôi trúng khi có ít nhất hai viên cùng số đã chọn. Mặt số lãi theo số lần xuất hiện. Mỗi cửa được tính độc lập.
  - Nhấn **Bàn thử** để tự chọn ba mặt, xem các cửa trúng và hệ số của cả năm nhóm. Ví dụ 5–5–5 trúng bảy cửa gồm Tài, Lẻ, Tổng 15, Đôi 5, Mặt 5, Bộ ba bất kỳ và Ba số 5. Thử không tốn xu, không lưu vào lịch sử và giữ nguyên phiếu nháp. Sau khi lắc, số bên cạnh tên nhóm cho biết có bao nhiêu cửa trúng. Chọn nhóm để xem đường nối từ xúc xắc đến từng ô.
- **Bầu cua** có sáu hình Nai, Bầu, Cua, Cá, Gà, Tôm. Đặt được nhiều ô. Mỗi lần hình xuất hiện, bạn lãi thêm một lần mức đã đặt ở ô đó. Ô không xuất hiện mất phần đã đặt.
  - Trước khi chốt, chạm phỉnh rồi chạm ô nhận hoặc kéo phỉnh sang ô khác. Mỗi lần chuyển một phỉnh và giữ nguyên vốn. Chạm bát hoặc vuốt lên để mở. Trong phòng, thao tác này chốt phiếu của bạn. Khi có kết quả, mỗi viên làm tăng bộ đếm trên ô tương ứng.
- **Bass** là máy xèng trái cây có 24 ô đèn, 8 phím chọn cửa và hai ô thưởng. Chọn hình rồi nhấn **START**. Xem [bảng thưởng và cách chơi](#xèng-trái-cây-cổ-điển).
- **Đua ngựa** có 6 ngựa với cơ hội như nhau. Chọn **Về nhất** hoặc **Top 3**, chạm vào làn hoặc ô vé rồi nhấn **Đua ngay**. Ngựa về nhất lãi ×5 ở cửa Về nhất. Ngựa đứng hạng 1–3 lãi ×1 ở cửa Top 3. Có thể đặt cả hai loại vé cho cùng một ngựa.
  - Nhấn một ngựa trên bảng thứ hạng để ghim theo dõi. Màu áo và số ngựa giúp đối chiếu với làn chạy. **Xem kết quả** bỏ qua đoạn đua. Sau ván, chọn **Xem chậm về đích** để xem lại ở tốc độ 0,5× hoặc **Ảnh về đích** khi tắt chuyển động.

Ở bốn trò đặt phỉnh, mỗi lần chạm thêm một phỉnh bằng mức chơi đã chọn. Riêng Bass không giới hạn số phỉnh (chơi với máy vẫn cần đủ xu); Tài xỉu, Bầu cua và Đua ngựa tối đa 10 phỉnh mỗi ván. Chuyển nhóm cửa vẫn giữ các phỉnh đã đặt. **Hoàn tác** hủy lần đặt hoặc chuyển phỉnh gần nhất. **Xóa hết** bỏ tất cả. Hệ số × ở Bass tính cả vốn, ở các trò còn lại chỉ tính lãi trên phần đặt đúng. Cửa trượt mất phần đã đặt. Cả bốn trò đều có **Phiếu cược** để xem lãi lỗ từng cửa.

Trong **Cài đặt**, bật **Tăng tốc máy và hiệu ứng** để xem kết quả nhanh hơn hoặc tắt **Chuyển động** để hiện ngay kết quả. Xem lại đường đua hay thứ tự đèn giữ nguyên điểm, xu và lịch sử.

Ở màn hình kết quả, **Chơi lại** dùng đúng số phỉnh và từng cửa của ván vừa xong. Khi chơi với máy, bấm một lần để chơi ngay. Nút **Chơi lại** tại sảnh cũng dùng mức cũ. Khi chơi online, lựa chọn này tự chốt cược cũ ở ván tiếp theo. Nếu mọi người đều chơi lại, phòng bắt đầu ngay. Nếu có người chọn **Đặt mới**, phòng đợi họ chốt hoặc hết giờ.

Muốn thay đổi trước khi chơi, nhấn **Đặt mới**. Trong lúc chọn cửa, **Cược lại** khôi phục các phỉnh cũ để bạn chỉnh trước khi xác nhận.

Để tự mở bài, bật **Cài đặt → Chạm để lật bài** trước khi vào ván Xì dách hoặc Poker với máy. Chạm từng lá úp hoặc chọn **Lật cả hai lá**. Máy sẽ đợi bạn mở xong. Mặc định và khi chơi online, hai lá đầu tự lật. Bạn có thể tắt **Chuyển động** mà vẫn giữ âm thanh.

### Xèng trái cây cổ điển

Máy Bass dùng bố cục trong ảnh người chơi gửi. Cách chạy đèn và đoán số dựa theo [hướng dẫn Fruit Mary](https://gcis.nat.gov.tw/graphics/game_pic/320/game320a_002.pdf). Hệ số có [nhiều phiên bản](https://www.cnblogs.com/Nobel/archive/2011/06/29/2093058.html). Bảng dưới là quy ước của Casino TechNews, chỉ dùng xu ảo hoặc điểm phòng.

1. Chạm biểu tượng trên mặt máy, bộ đếm hoặc phím tròn để đặt. Dãy số đỏ đếm số phỉnh từng cửa. **−1** rút phỉnh gần nhất, **XÓA** bỏ toàn bộ, **WIN** mở bảng thưởng. Trên máy tính có thể dùng phím **1–8** từ trái sang phải, **Backspace** để rút và **Space** để quay.
2. Bấm **START** để quay hoặc chốt trong phòng. Ô lớn có một hình, ô nhỏ có ba viên xúc xắc. Ba ô LED hiển thị **Vốn**, **Tổng nhận** và **Lãi ròng**. Đặt 100 xu vào Táo và trúng hai đèn Táo ×5 thì nhận 1.000 xu, lãi 900 xu. Chạm đèn sau ván để xem số thưởng. Nhấn **Xem lại đèn** để phát lại đúng thứ tự dừng hoặc đọc danh sách khi tắt chuyển động.
3. Nếu có lãi, bấm **PAY**, bắt đầu ván mới hoặc rời bàn để giữ lãi. Mỗi người cũng có thể đoán một lần bằng chính phần lãi. **SMALL** là 1–6, **BIG** là 8–13. Máy chọn đều từ 1 đến 13. Đúng thì lãi gấp đôi, sai hoặc ra 7 thì hòa vốn.
4. **START** sau khi mở kết quả hoạt động như **Chơi lại**. Chọn **MỚI** để đổi cửa. Phiếu cũ có Anh đào cần đặt lại vì máy mới thay cửa này bằng Đu đủ. Lịch sử cũ vẫn giữ tên cũ.

| Phím | Ô lớn | Ô nhỏ | Trọng số mỗi ô lớn | Trọng số mỗi ô nhỏ |
| --- | ---: | ---: | ---: | ---: |
| BAR | ×120 | ×50 | 36 | 96 |
| 77 | ×40 | ×3 | 165 | 840 |
| Sao đôi | ×30 | ×3 | 220 | 840 |
| Dưa hấu | ×20 | ×3 | 330 | 840 |
| Chuông | ×20 | ×3 | 165 | 840 |
| Đu đủ | ×15 | ×3 | 220 | 840 |
| Cam | ×10 | ×3 | 330 | 840 |
| Táo | ×5 | ×3 | 330 | 840 |

Máy chọn mỗi ô theo trọng số cố định, độc lập với phỉnh đã đặt. Xác suất dừng ở một ô bằng trọng số của ô chia cho tổng 9.877. Mỗi ô **Cơ hội (?)** hoặc **Vận may (!)** có trọng số 200. Khi trúng một trong hai ô, máy tặng 1, 2 hoặc 3 đèn với xác suất bằng nhau. Mỗi đèn được chọn theo trọng số còn lại, bỏ qua hai ô thưởng và các ô đã sáng. Nếu nhiều đèn trúng cùng một cửa, máy cộng các khoản trả thưởng rồi chỉ trừ số phỉnh đặt một lần.

### Chọn và xếp bài Tiến lên

Bấm **Vòng** ở giữa bàn để xem lại các lượt đánh, chặt và bỏ lượt theo từng vòng. Người giành quyền đánh trước có dấu **Mở vòng**. Trong bảng điểm, bấm dòng tiền chặt hoặc phạt thối để mở đúng lượt phát sinh. Nhật ký dùng các lá đã công khai. Xem lại vẫn tính thời gian lượt và giữ nguyên điểm.

Khi chơi với máy hoặc online, các lá sáng có thể tham gia một nước đánh hợp lệ ở lượt của bạn. Chạm một lá để xem gợi ý ngay phía trên lá đó. Các lá ghép thêm được có dấu **+**. Chạm vào tên bộ như **Đôi 7** hay **Sảnh 5–9** để đánh ngay. Nút **Đánh gợi ý** cũng đánh ngay bộ ghi trên nút. Nếu đã chọn lá, gợi ý chỉ dùng các bộ chứa đủ những lá đó.

Khi đối thủ đánh đôi, chạm một lá đủ sức chặn để chọn luôn cả đôi. Nếu có nhiều cách ghép, chạm vào bộ mong muốn phía trên để đánh ngay. Game cũng tự ghép khi chặn bộ ba, sảnh, đôi thông hoặc tứ quý bằng bộ cùng loại. Bạn vẫn tự quyết định khi nào chặt bằng bộ khác loại. Để tự chọn bài, chạm hoặc vuốt qua các lá rồi bấm **Đánh bài**. Bấm **×** hoặc Esc để bỏ chọn.

Mỗi lần bấm **Xếp bài**, kiểu xếp đổi ngay theo vòng **Tăng dần → Giảm dần → Gom đôi → Gom sảnh → Theo chất → Tăng dần**. Game nhớ kiểu xếp cho ván sau. Xếp lại chỉ đổi thứ tự hiển thị của bạn, giữ nguyên các lá đang chọn và thời gian còn lại.

Máy cân nhắc số lượt cần để đánh hết phần bài còn lại và cách chặn đối thủ còn một lá. Khi không có bất kỳ nước chặn hợp lệ nào, kể cả chặt bằng tứ quý hoặc đôi thông, bàn tự chuyển lượt sau khoảng nửa giây. Tính năng này luôn bật khi chơi với máy và online.

Mỗi người bắt đầu với 10.000 xu ảo. Nhận thêm 1.000 xu mỗi ngày hoặc bổ sung miễn phí khi thiếu xu vào ván. Vào bàn Tiến lên với máy cần đủ 8 lần mức chơi theo ván hoặc 20 lần mức chơi đếm lá, bao gồm dự phòng tiền chặt và thối. Hồ sơ, xu, thành tích và 50 kết quả gần nhất được lưu trong trình duyệt nếu được phép. Các địa chỉ web hoặc tệp khác nhau có thể lưu dữ liệu riêng.

Mở **Hướng dẫn** hoặc nút ⓘ ở bàn để xem luật theo chế độ. Trong **Cài đặt** có công tắc âm thanh tổng, nhạc nền, hiệu ứng âm thanh và chuyển động. Khi chơi với máy, bạn còn có thể đổi tốc độ. Bảng **Cài đặt** và **Biểu cảm** mở ngay dưới nút. Chạm lại nút, chạm bên ngoài hoặc nhấn Esc để đóng.

## Phát triển và triển khai

Dùng Node.js 24 trở lên để chạy máy chủ với SQLite tích hợp.

- `npm ci` cài các gói theo tệp khóa.
- `npm run dev` chạy Vite và WebSocket cho phát triển.
- `npm test` kiểm tra luật chơi, gợi ý, bài riêng, lượt, thời gian, điểm, ván tiếp theo, kết nối giữa hai máy khách và tài khoản. Các kiểm thử Postgres dùng PGlite và không cần truy cập Neon.
- `npm run build` tạo `dist/index.html` và `dist/Casino-TechNews.html`. Trên Vercel, sử dụng lệnh này cho **Build Command** và `dist` cho **Output Directory**. Bản tĩnh không có dịch vụ đám mây và tệp mở trực tiếp dùng WebRTC.
- `npm start` đóng gói rồi chạy máy chủ Node. Có thể đặt biến môi trường `PORT`. Dữ liệu tài khoản nằm trong `~/.bai-vui/accounts.sqlite`. Đặt `BAIVUI_DB` để dùng đường dẫn khác, trên ổ đĩa bền vững ngoài thư mục web. Mật khẩu được băm bằng scrypt với salt riêng. Phiên dùng cookie HttpOnly.
- Để mở dịch vụ trên Internet, dùng HTTPS, chuyển `/api/account` và hai kết nối WebSocket `/play`, `/social` tới cùng một tiến trình Node, giữ nguyên Host. Địa chỉ HTTP nội bộ chỉ dành cho phát triển hoặc mạng tin cậy.

### Tài khoản trên Vercel

Triển khai từ thư mục gốc dự án, gồm [vercel.json](vercel.json) và các hàm [api/account.js](api/account.js), [api/room.js](api/room.js). Kết nối Neon Postgres qua Vercel Marketplace với môi trường Production để cấp `DATABASE_URL`, sau đó triển khai lại. Hàm cũng nhận `POSTGRES_URL`. Bản dựng chỉ chèn cờ bật tài khoản. Giữ chuỗi kết nối trong biến môi trường máy chủ.

Phòng online cần quyền tạo bảng `bv_tables` trong cùng cơ sở dữ liệu. Mỗi trình duyệt đang trong phòng hỏi máy chủ sau 650 ms kể từ lần nhận phản hồi trước và gửi ngay khi có thao tác. Theo dõi hạn mức hàm Vercel và Neon khi có nhiều người chơi. Dữ liệu chờ chuyển có thể gồm bài riêng từng ghế. Phòng hết hạn khi chủ mất liên lạc khoảng 40 giây và được dọn khi có phòng mới. Khi mạng chập chờn, giữ nguyên tab để trình duyệt tự thử lại. Đồng hồ lượt vẫn chạy. Tải lại trang sẽ mất ghế.

Trình duyệt gửi yêu cầu đến `/api/account` trên cùng tên miền. [cloud-db.js](cloud-db.js) khởi tạo các bảng `bv_*` khi cần. [cloud-accounts.js](cloud-accounts.js) xử lý tài khoản, phiên, bạn bè, lời mời và phiên bản tiến độ. Cả hai máy chủ đều băm mật khẩu bằng scrypt với salt riêng. Trên Vercel, cookie phiên dùng HttpOnly, Secure và SameSite=Lax.

Chỉ cấp cơ sở dữ liệu riêng cho Preview nếu cần kiểm thử đăng nhập. Khi không có cơ sở dữ liệu, bản tĩnh cho phép chơi với máy hoặc qua mã phòng. Nút đăng nhập dẫn đến trang trực tuyến. Có thể đổi đích bằng biến `BAIVUI_SERVER_URL` trỏ tới địa chỉ gốc HTTPS khi đóng gói.

[games.js](games.js) xử lý luật. [rooms.js](rooms.js) điều hành phòng và tạo trạng thái riêng cho mỗi ghế. [network.js](network.js) xử lý kết nối. [server.js](server.js) cung cấp máy chủ WebSocket. [app.js](app.js) và [online.js](online.js) điều khiển giao diện. [effects.js](effects.js) và [audio.js](audio.js) xử lý chuyển động và âm thanh.

Thông tin hình ảnh và âm thanh nằm trong [assets/ART.md](assets/ART.md). Tệp đóng gói bao gồm giấy phép Nunito, Montserrat và PeerJS.


## Sâm, Ba lá, Cát tê, Mậu binh và Phỏm

Cả năm bàn dùng chung giao diện bàn nỉ viền vàng, bộ lá bài, hiệu ứng chia/lật/đánh bài và nhận xu như các bàn cũ. Ghế người chơi bố trí quanh bàn, bài của bạn ở dưới; trên điện thoại các ghế và bài tự xuống hàng. Có thể tắt hiệu ứng hoặc chơi nhanh trong Cài đặt. Cả năm bàn có ảnh bìa riêng, chơi với máy và chơi online bằng mã phòng. Chơi với máy có bốn ghế (bạn và 3 AI), riêng Ba lá có sáu ghế (bạn và 5 AI). Cả hai chế độ chọn mức 50, 100, 200 hoặc 500 xu ảo và áp dụng cùng luật tính lãi/lỗ bên dưới. Sau mỗi ván, ghế mở bài được luân phiên; máy chỉ đánh theo bài của mình và luật bàn. Ví cần đủ mức lỗ tối đa trước khi vào ván (Sâm 80× mức, Mậu binh 9× mức, các game còn lại 1× mức). Kết quả chơi với AI được cộng/trừ một lần và lưu vào lịch sử và ví xu hiện có. Không có nạp/rút tiền thật.

Online: Sâm tối đa 5 ghế, Cát tê 8, Mậu binh và Phỏm 4, Ba lá 10. Phòng dùng cùng kết quả và mức tính, có 30 giây mỗi lượt, chỉ truyền bài riêng của người nhận và những lá đã được công khai theo luật từng bàn. Người chơi xác nhận chơi tiếp để mở ván mới. Số điểm ảo lãi/lỗ cộng dồn trong phòng, không cộng vào ví xu tài khoản; chủ phòng WebRTC phải giữ trang mở. Máy chủ Node là trọng tài độc lập nếu dùng WebSocket.

Luật cho cả bàn AI và online theo biến thể sau; Sâm có luật đặc biệt mô tả bên dưới. Các game khác chỉ áp dụng những luật đã liệt kê:

- Sâm: đánh bộ hợp lệ, bỏ lượt đến vòng mới. Người hết bài nhận mức phòng × số lá còn lại của từng đối thủ.
- Ba lá: lần lượt lật bài; điểm cao nhất thắng. Người thua trả một mức phòng, chia đều cho người đồng hạng cao nhất.
- Cát tê: sáu lá; sau bốn vòng loại người chưa có tùng. Thắng vòng sáu hoặc còn lại một người, nhận một mức phòng từ mỗi đối thủ.
- Mậu binh hiển thị 13 lá thành ba hàng 3–5–5. Lá vàng tạo bộ hoặc là lá cao nhất của mậu thầu. Kéo thả hoặc chạm hai lá để đổi chỗ. Xem trước chi nào sẽ yếu hơn chi trước khi thả lá. Bản B sao chép A ở lần mở đầu tiên. Mỗi bản có thể hoàn tác 30 bước. Hai bản chỉ ở trên thiết bị đến khi đổi ván hoặc tải lại trang. Chỉ cách xếp đã xác nhận được gửi đi. Nhấn **Tự xếp** để lấy lại gợi ý và **Xong** để nộp bài khi đến lượt. Mỗi chi thắng hoặc thua một mức phòng với mỗi đối thủ.
- Phỏm hiển thị lá vừa đánh, người đánh và người được ăn. Nếu ghép được nhiều bộ, chọn một bộ rồi bấm **Ăn phỏm đã chọn**, hoặc **Bốc nọc**. Chạm một lá trên tay để xem phỏm và điểm rác nếu đánh lá đó. Đối thủ chỉ thấy bộ đã ăn. Hạ phỏm sau bốn lượt, ù hoặc điểm rác thấp nhất thắng. Người móm thua người có phỏm. Người thua trả một mức phòng.

Các bàn có nhạc nền nguyên bản riêng. Bản web chỉ tải MP3 phù hợp với bàn đang chơi; hai bản HTML ngoại tuyến vẫn nhúng đầy đủ tài nguyên.

### Tiến lên — luật thối và tới trắng

- Phạt thối: khi người đầu tiên hết bài, từng đối thủ trả thêm xu cho người về nhất theo đúng mức chặt (heo đen ½, heo đỏ 1, ba đôi thông/tứ quý 2, bốn đôi thông 3). Nếu các bộ chồng nhau, chọn tổ hợp bộ rời nhau có mức phạt lớn nhất; một lá không bị tính hai lần. Bốn heo được tính theo màu từng lá.
- Tới trắng tự động ngay khi chia bài: sảnh rồng (đủ 3 đến A), 6 đôi, 5 đôi thông, tứ quý heo, 12 lá đồng chất, 4 sám; riêng ván đầu thêm tứ quý 3 hoặc ba đôi thông chứa 3 bích. Nếu nhiều người cùng có bộ, ưu tiên theo thứ tự trên, rồi theo lượt mở bàn. Người khác trả 5 mức, không tính thêm tiền ván hay thối; người tới trắng đi trước ván sau.
- Chi tiết điểm và lịch sử ví lưu riêng tiền ván, chặt, thối, tới trắng; online cộng điểm riêng trong phòng. Bàn kết thúc công khai các lá còn lại để kiểm tra phạt.
- Khi nhận xu, hiệu ứng thắng phối hợp tiếng chip va chạm và xu đổ về, dùng tài nguyên âm thanh hiện có và tuân theo tùy chọn bật/tắt hiệu ứng.

### Bàn chơi và UX

- Mậu binh: sau khi mọi ghế nộp bài, mở chi đầu, giữa, cuối lần lượt ngay quanh bàn (3–5–5). Mỗi chi hiện loại bài, điểm từng ghế, thắng/thua so với bạn và điểm tích lũy. Có tự động, tạm dừng, chuyển chi, bỏ qua và xem lại. Điểm thực tế chỉ chốt một lần, theo cùng bộ tính điểm cũ.
- Cát tê: bốn vòng đầu giữ kín lá úp và ghi số tùng từng ghế. Sau vòng 4, ghế không có tùng được đánh dấu **Gục**. Hai vòng cuối trưng từng lá theo lượt, kể cả lá bỏ (không tính chặn). Bàn giữ kết quả vòng 5 khi so vòng 6. Máy dùng lá nhỏ nhất đủ chặn để giữ bài mạnh.
- **Ba lá** cho phép chạm hoặc vuốt từng lá khi đến lượt. Hé một hoặc hai lá chỉ thay đổi giao diện trên thiết bị của bạn. Khi hé lá cuối, chọn **Lật cả bộ** hoặc hết giờ ở phòng online, cả bộ được công khai. Vương miện đánh dấu cả những người đồng dẫn đầu. Bàn hiển thị phép tính nút và nhận diện Ba tây.
- **Cát tê** đánh dấu lá chặn hợp lệ bằng mũi tên. Vòng 4 tô viền đỏ cho ghế chưa có tùng. Chạm số vòng đã xong để xem lại từng nước công khai, kể cả ván kết thúc sớm. Đồng hồ vẫn chạy khi xem lại. Chọn một lá hoặc bấm nút trở về để tiếp tục chơi.
- **Phỏm** lưu bài rác từng ghế và đánh dấu lá đã bị ăn. Có thể xếp bài theo hạng hoặc chất trên các bàn cần chọn lá.
- Poker nhập số cược chính xác bên cạnh thanh trượt; Tiến lên có danh sách lá còn lại trong chi tiết kết quả. Các bàn Tài xỉu, Bầu cua, Bass, Đua ngựa xem toàn bộ phiếu đã chọn trước khi chốt. Luật trả xu ảo hiện hành giữ nguyên.

- Tiến lên: hiệu ứng va đập và chuông riêng theo loại bộ bị chặt (heo đen/đỏ, đôi heo, ba/bốn đôi thông, tứ quý). Phát theo sự kiện mới, không phát lại lịch sử phòng; tôn trọng công tắc hiệu ứng âm thanh.
- Sâm: tô sáng lá hợp lệ, làm mờ lá không chặn được, gợi ý bộ theo bài đã chọn, tự ghép bộ chặn cùng loại và luân phiên gợi ý. Năm bàn bài mới có bàn và lá bài lớn hơn; tay bài dài xếp chồng trên màn hẹp.

### Sâm — báo Sâm, đền làng, chặt và thối heo

- Trước ván, lần lượt chọn báo Sâm hoặc không báo. Người đầu tiên báo sẽ đi trước. Mỗi đối thủ trả 20 mức khi báo thành công (không bị chặn, kể cả bộ cuối); nếu bị chặn, người báo trả 20 mức cho từng đối thủ. Không cộng tiền lá/thối khi kết thúc do báo Sâm; tiền chặt phát sinh vẫn tính.
- Nếu người kế tiếp còn một lá, đánh lẻ quá thấp hoặc bỏ lượt dù giữ lá hợp lệ cao hơn lá thắng khiến người đó hết bài ngay thì phải trả thay tiền lá của các người thua. Phạt thối/chặt vẫn tính riêng từng người. Bàn bỏ qua các ghế đã bỏ lượt khi xác định người kế tiếp. Dấu **!** cảnh báo rủi ro theo bài bạn cầm và thông tin công khai. Nút chọn lá lẻ cao nhất để bạn xác nhận trước khi đánh.
- Tứ quý chặt một heo và mỗi heo thối ở ván thường: 5 mức/lá, không phân biệt chất. Tiền lá, báo Sâm, đền làng, chặt và thối có sổ riêng, được cộng một lần ở cuối ván. Ví chơi máy dự phòng tối đa 80 mức cho bàn 4 người để không âm xu; phòng online vẫn dùng điểm/xu ảo của phòng.
- Bàn báo Sâm trong phòng có 12 giây mỗi ghế, hết giờ tự chọn không báo. Âm thanh riêng khi báo, báo thành công/thất bại, chặt và phạt; bảng chi tiết xu và lịch sử ví lưu các khoản.
