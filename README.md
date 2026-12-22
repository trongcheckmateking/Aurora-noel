# Aurora-noel

**Aurora Noël by Trọng** là một cây thông Giáng sinh tương tác trong ánh hoàng hôn ở Đại học Tôn Đức Thắng. Kéo để xoay cây, tìm 72 bài thơ nhỏ trong những hộp quà, hoặc xòe tay để cả cây bung thành một quả cầu ánh sáng. Xoay cây để chuyển dần giữa sắc hồng, tím và xanh lá. Khi bung cây, những hạt sáng cũng đổi màu theo góc xoay.

## Chạy trên máy tính

Cần Python 3.9 trở lên để chạy máy chủ cục bộ và đóng gói. Dự án dùng HTML, CSS, JavaScript thuần và đã kèm tài nguyên cần thiết.

```sh
git clone https://github.com/trongcheckmateking/Aurora-noel.git
cd Aurora-noel
python -m http.server 8000 --bind 127.0.0.1
```

Mở [http://127.0.0.1:8000/](http://127.0.0.1:8000/) trong Chrome hoặc Edge. Đợi cây hiện dần hoặc chạm vào cảnh để xem ngay. Nhấn **Ctrl+C** trong cửa sổ lệnh để dừng máy chủ.

Trên Windows, nếu lệnh `python` chưa hoạt động, dùng `py`. Trên macOS hoặc Linux, dùng `python3` nếu cần.

## Tạo một file HTML để gửi

Chạy lệnh sau ở thư mục gốc của dự án.

```sh
python build.py
```

Gửi **`dist/Aurora-Noel-Globe.html`** cho người nhận. File đã chứa cả hình ảnh, phông chữ, mã xử lý cử chỉ và mô hình nhận diện bàn tay. Có thể mở trực tiếp trong trình duyệt để xem cây, bật nhạc và chạm vào quà khi ngoại tuyến. File `index.html` ở thư mục gốc cần đi kèm các thư mục `src`, `assets` và `vendor`.

## Tạo album riêng

1. Chọn **Album → Thêm ảnh**. Chọn tối đa 24 tấm từ máy rồi đợi xử lý xong.
2. Chọn **Bung ảnh** để xem trình chiếu. Chạm vào một ảnh để xem lớn, vuốt ngang để đổi ảnh.
3. Để chia sẻ, vào lại **Album → Lưu HTML kèm ảnh** rồi gửi file `Aurora-Noel-Ky-Niem.html`. Album chỉ tồn tại trong phiên hiện tại cho đến khi bạn lưu file.

Ảnh được xử lý trên máy. **Ai có file đã lưu đều xem được ảnh**. Bản mã nguồn và bản tạo bằng `python build.py` khởi đầu với album trống.

## Điều khiển

| Thao tác | Chuột, cảm ứng hoặc bàn phím | Camera |
| --- | --- | --- |
| Xoay cây | Kéo ngang, kéo dọc để đổi góc nhìn hoặc dùng phím mũi tên | Nắm tay và di chuyển ngang |
| Bung cây | Nhấn **Bung hạt** hoặc **Bung ảnh**, hoặc tách hai ngón trên màn hình | Xòe đủ năm ngón và giữ một nhịp |
| Xoay quả cầu | Kéo theo hướng bất kỳ rồi thả | Di chuyển bàn tay đang xòe |
| Xem ảnh trong quả cầu | Chạm vào một ảnh | Giơ ba ngón cuối, chụm ngón cái và trỏ thành dấu OK. Giữ để xem, thả để trả ảnh, chụm lại để chọn ảnh khác |
| Xem ảnh lớn | Chạm ảnh, vuốt ngang hoặc dùng phím trái và phải | Gập ba ngón cuối, tách ngón cái và trỏ để mở ảnh, chụm lại để thu nhỏ |
| Thu cây | Nhấn **Cây thông** hoặc chụm hai ngón trên màn hình | Nắm cả bàn tay |

- Để đọc thiệp, chạm hộp quà, ông già Noel, gấu bông hoặc đốm vàng trong quả cầu.
- Khi bật camera, trình chiếu tự động tạm dừng để bạn chọn ảnh. Mỗi lượt chọn ngẫu nhiên sẽ đi hết album trước khi xáo lại. Bạn có thể bấm **Trình chiếu** để xem tự động.
- **Đèn** có ba lựa chọn Vàng ấm, Đa sắc và Trắng xanh. Bật **Đèn tự nháy** để chỉnh tốc độ.
- Nhạc sẽ tự phát khi trình duyệt cho phép. Nếu chưa nghe thấy, chạm **Bật nhạc**. Dùng **Cử chỉ** để xem lại hướng dẫn hoặc mở lại phần giới thiệu.

## Dùng camera trên điện thoại

1. Mở trang qua HTTPS trong Chrome trên Android hoặc Safari trên iPhone. Nếu tự triển khai, có thể đưa file đã đóng gói lên máy chủ HTTPS và đặt tên là `index.html`.
2. Nhấn **Bật camera**, cho phép trình duyệt dùng camera rồi đợi khung xem trước hiện ra.
3. Giữ trọn bàn tay trong khung, đủ sáng, xòe tay một lúc rồi nắm lại. Nhấn **Tắt camera** khi dùng xong.

Trình xem nhanh trong ứng dụng nhắn tin có thể chặn JavaScript hoặc quyền camera. Nếu mở file tải về gặp lỗi, hãy dùng trình duyệt đầy đủ. Nếu trình duyệt vẫn chặn camera khi mở file cục bộ, hãy dùng HTTPS hoặc chọn video bàn tay có sẵn. Địa chỉ `127.0.0.1` trên điện thoại chỉ đến chính điện thoại đó.

Hình ảnh camera và video được xử lý trên thiết bị bằng MediaPipe. Ứng dụng không gửi khung hình đi. Bản mã nguồn đọc mô hình từ `vendor/` lúc bắt đầu nhận diện. Bản đóng gói dùng dữ liệu nhúng sẵn. Tùy chọn đèn được lưu trong trình duyệt khi bộ nhớ cục bộ khả dụng.

## Chỉnh sửa và kiểm tra

| Tệp | Nội dung |
| --- | --- |
| [index.html](index.html) | Tiêu đề, chữ ký, lời giới thiệu, bảng đèn và các hộp thoại |
| [src/app.js](src/app.js) | Tìm `wishes` để sửa tiêu đề và bốn dòng thơ của từng thiệp (xuống dòng bằng `\n`), `lightSets` để đổi màu đèn, `turnBall` để sửa cách xoay, `classify` để xem nhận diện cử chỉ |
| [src/style.css](src/style.css) | Màu sắc, phông chữ và bố cục trên điện thoại |
| [assets](assets) | Hình nền TDTU, cây thông, quà, ông già Noel, gấu bông và phông chữ |
| [vendor](vendor) | Mô hình, WebAssembly, mã chạy MediaPipe và thông tin giấy phép |
| [src/portable.js](src/portable.js) | Nhúng tài nguyên khi lưu album từ bản chạy trên máy chủ |
| [build.py](build.py) | Ghép tất cả thành một file HTML duy nhất |

Sau khi sửa, tải lại trang cục bộ, thử **Bung hạt → xoay → chạm một chấm vàng → đóng thiệp → Cây thông** rồi chạy lại `python build.py`. Nếu đã cài Node.js, có thể kiểm tra cấu trúc trang, 72 lời chúc, các cử chỉ mô phỏng và hình cầu ở bảy kích thước màn hình.

```sh
node --check src/app.js
node --check src/portable.js
node tests/check.mjs
```

Xem [thông tin thư viện và phông chữ](vendor/NOTICES.txt). Giấy phép Great Vibes nằm trong [index.html](index.html).
