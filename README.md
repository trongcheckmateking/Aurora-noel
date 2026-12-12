# Aurora-noel

**Aurora Noël by Trọng** là một cây thông Giáng sinh tương tác dưới bầu trời cực quang. Kéo để xoay cây, tìm 72 bài thơ nhỏ trong những hộp quà, hoặc xòe tay để cả cây bung thành một quả cầu ánh sáng.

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

## Điều khiển

| Muốn làm gì | Chuột, cảm ứng hoặc bàn phím | Camera |
| --- | --- | --- |
| Xoay cây và ngắm mặt phủ tuyết | Kéo ngang để xoay, kéo dọc để đổi góc nhìn. Có thể dùng phím mũi tên. | Nắm tay rồi di chuyển ngang. |
| Bung thành quả cầu | Nhấn **Bung hạt** hoặc tách hai ngón trên màn hình. | Xòe bàn tay. |
| Xoay quả cầu | Kéo ngang, dọc hoặc chéo rồi thả để cầu xoay theo đà. | Di chuyển lòng bàn tay đang xòe. |
| Đọc lời chúc | Chạm trực tiếp vào hộp quà, ông già Noel, gấu bông hoặc một chấm vàng trên quả cầu. | Trỏ ngón tay vào quà rồi chụm ngón cái và ngón trỏ. |
| Tụ lại thành cây | Nhấn **Cây thông** hoặc chụm hai ngón trên màn hình. | Nắm tay. Giữ nắm tay để đóng thiệp đang mở. |

- **Đèn** cho phép chọn Vàng ấm, Đa sắc hoặc Băng tuyết. Bật **Đèn tự nháy** để kéo thanh từ Chậm đến Nhanh. Tắt công tắc để đèn sáng đều.
- **Bật nhạc** phát giai điệu Giáng sinh. Nút phóng to ở góc trên bên phải ẩn các điều khiển để ngắm cây.
- **Cử chỉ tay** có hướng dẫn, nút **Xem lại mở đầu** và chức năng **Chọn video cử chỉ**.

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
| [assets](assets) | Cực quang, quà, ông già Noel, gấu bông và phông chữ |
| [vendor](vendor) | Mô hình, WebAssembly, mã chạy MediaPipe và thông tin giấy phép |
| [build.py](build.py) | Ghép tất cả thành một file HTML duy nhất |

Sau khi sửa, tải lại trang cục bộ, thử **Bung hạt → xoay → chạm một chấm vàng → đóng thiệp → Cây thông** rồi chạy lại `python build.py`. Nếu đã cài Node.js, có thể kiểm tra cấu trúc trang, số lời chúc, dữ liệu nhận diện và hình cầu ở bảy kích thước màn hình.

```sh
node --check src/app.js
node tests/check.mjs
```

Xem [thông tin thư viện và phông chữ](vendor/NOTICES.txt). Giấy phép Great Vibes nằm trong [index.html](index.html).
