# Script thuyết trình SpaceMotion — 5 phút

Đội TTST-02-1766 · Chung kết Thử thách Sáng tạo 4.0 · 15/12/2026
Tổng thời lượng nói khoảng 5 phút (gồm khoảng 40 giây demo trực tiếp). Đọc chậm, rõ, dừng 1 nhịp ở mỗi dấu …

---

## [0:00–0:25] Mở đầu — Slide 1

Kính thưa hội đồng, em là Trung, trưởng nhóm TTST-02-1766.

Em xin bắt đầu bằng một câu hỏi: nếu muốn lắp một mô hình 3D, chúng ta có nhất thiết phải cầm chuột không? …

Câu trả lời của đội em là SpaceMotion — nền tảng web thực hành mô hình 3D bằng chính bàn tay của người học. Từ cử chỉ tay, đến lắp ghép 3D tự nhiên.

## [0:25–0:55] Bài toán — Slide 2

Hiện nay, học mô hình 3D chủ yếu vẫn là chọn, giữ và kéo bằng chuột, bàn phím. Thao tác gián tiếp như vậy không tạo được cảm giác cầm và lắp một chi tiết thật — mà đó chính là điều người học kỹ thuật cần nhất.

SpaceMotion đặt bài toán ngược lại: đưa thao tác về đúng hành động ngoài đời — nhìn thấy chi tiết, đưa tay ra, nắm lấy và lắp vào.

## [0:55–1:40] Giải pháp — Slide 3–4 *(demo cử chỉ tại đây nếu điều kiện cho phép)*

Cách dùng rất trực quan. Chỉ ngón trỏ để chọn vật thể. Chụm ngón cái và ngón trỏ để nắm và kéo. Giơ hai ngón để chuyển chế độ. Xòe bàn tay để kích hoạt, nắm đấm để hủy, vuốt để di chuyển.

*(Giơ tay demo: chọn một chi tiết, nắm và kéo sang vị trí khác.)*

Bốn mục tiêu của hệ thống: tương tác tự nhiên bằng cử chỉ; đa thiết bị — camera, găng tay cảm biến, chuột; nhận diện và truyền lệnh theo thời gian thực; và theo dõi được hiệu suất, lỗi nhận diện trong quá trình thử nghiệm.

## [1:40–2:40] Kiến trúc và công nghệ — Slide 5–6

Điểm cốt lõi nằm ở kiến trúc sáu lớp, một luồng lệnh thống nhất.

Đầu vào có thể là webcam, găng tay ESP32 hoặc chuột. OpenCV đọc khung hình, MediaPipe theo dõi 21 điểm mốc trên bàn tay, NumPy tính đặc trưng hình học, Rust phân loại cử chỉ, Python điều phối pipeline. Mọi sự kiện đều được chuẩn hóa thành cùng một định dạng lệnh, truyền qua WebSocket tới Unity để thực thi, còn Web Dashboard giám sát trạng thái và dữ liệu thử nghiệm.

Nhờ chuẩn hóa này, Unity không phụ thuộc vào thiết bị điều khiển. Hôm nay dùng camera, ngày mai thay găng tay — hệ thống vẫn chạy một luồng lệnh duy nhất.

## [2:40–3:30] Vì sao tương tác ổn định — Slide 7–11

Nhận diện tay rất dễ rung và kích hoạt nhầm, nên đội em xử lý kỹ ở tầng ổn định: cử chỉ phải giữ đủ số khung hình mới đổi trạng thái; ngưỡng chụm ngón dùng hysteresis — vào chặt, ra lỏng — để không nắm/thả liên tục; điểm chụm được làm mượt bằng bộ lọc One-Euro, tay đứng yên thì ít rung, tay di chuyển nhanh vẫn ít trễ. Lệnh rời rạc chỉ phát một lần khi chuyển trạng thái, có cooldown chống lặp; sự kiện trùng hoặc quá hạn bị loại; mỗi lệnh gửi đi đều có định danh và chờ Unity xác nhận ACK, mất kết nối thì tự kết nối lại, nguồn đầu vào lỗi thì tự chuyển nguồn dự phòng theo thứ tự ưu tiên.

Nói ngắn gọn: hệ thống được thiết kế để không giật, không nhầm, và luôn quay về trạng thái an toàn khi có sự cố.

## [3:30–4:20] Điều khiển bằng giọng nói — Slide 10A–10C *(demo lệnh thoại tại đây)*

Ngoài cử chỉ tay, SpaceMotion còn điều khiển được bằng giọng nói tiếng Việt, chạy hoàn toàn trên trình duyệt. Hệ thống kết hợp hai tầng nhận dạng: Web Speech API cho tốc độ cao khi có mạng, và PhoWhisper chạy cục bộ khi mất mạng. Lệnh được chốt sớm sau 350 mili-giây thay vì chờ 1 đến 2 giây như thông thường.

Quan trọng hơn, bộ hiểu lệnh xử lý ngay tại máy, không độ trễ mạng: tách được câu ghép nhiều mệnh đề, tự hiểu đại từ, và chuẩn hóa được cách phát âm vùng miền. Ví dụ em nói: "Phóng to đầu rồng rồi xoay nó 180 độ" — hệ thống tự tách thành hai lệnh và hiểu "nó" là đầu rồng.

*(Nói lệnh demo trực tiếp, chờ mô hình thực thi.)*

Phần giọng nói đã qua 63 trên 63 kiểm thử tự động, và có cơ chế trọng tài khóa xung đột khi camera, găng tay và giọng nói cùng hoạt động.

## [4:20–4:50] Hiện trạng và hướng phát triển — Slide 15

Đến nay, nền tảng đã có: nhận diện và điều khiển bằng cử chỉ tay, kiến trúc thống nhất nhiều đầu vào, giao tiếp thời gian thực với Unity, điều khiển giọng nói tiếng Việt, và Dashboard theo dõi, xuất dữ liệu thử nghiệm.

Bước tiếp theo của đội em gồm ba việc: hoàn thiện găng tay cảm biến, mở rộng thêm mô hình và bài thực hành, và thử nghiệm trực tiếp với người học để đo hiệu quả.

## [4:50–5:00] Kết thúc — Slide 16

SpaceMotion hướng tới một điều đơn giản: học mô hình 3D bằng chính đôi tay của mình — tự nhiên như ngoài đời thật.

Em xin cảm ơn hội đồng đã lắng nghe, và kính mời hội đồng trao đổi, đặt câu hỏi. Nếu hội đồng muốn, đội em sẵn sàng mời thầy cô trực tiếp thử điều khiển mô hình bằng tay và giọng nói ngay tại đây.

---

## Mẹo trình bày

- **Nhịp nói:** khoảng 140 chữ/phút. Câu ngắn, dừng 1 nhịp sau mỗi ý chính. Nhìn hội đồng, không đọc slide.
- **Demo:** chuẩn bị sẵn mô hình ở trạng thái đẹp trước khi bắt đầu; demo cử chỉ ở phút 1, demo giọng nói ở phút 4. Mỗi demo chỉ 1 thao tác chắc chắn nhất.
- **Nếu nhận diện trục trặc khi demo:** mỉm cười, nói "Ánh sáng hội trường khác điều kiện phòng lab, em chuyển sang điều khiển bằng chuột để hội đồng thấy rõ luồng thao tác, phần cử chỉ em xin trình bày qua cơ chế ổn định ở slide tiếp theo" — rồi đi tiếp, không thử lại quá 2 lần.
- **Số liệu nên nhấn:** 21 điểm mốc bàn tay · chốt lệnh thoại 350 ms · 63/63 kiểm thử tự động · 6 lớp kiến trúc, 1 luồng lệnh thống nhất.

## Trả lời nhanh câu hỏi dự phòng

- **Khác gì các công cụ 3D hiện có?** Điểm khác là tương tác bằng cử chỉ tay và giọng nói tiếng Việt ngay trên web, kiến trúc chuẩn hóa nhiều đầu vào về một luồng lệnh, kèm Dashboard theo dõi lỗi nhận diện để đánh giá học tập.
- **Độ trễ và độ chính xác thế nào?** Hệ thống theo dõi FPS, độ tin cậy nhận diện, RTT và độ trễ đầu-cuối trên Dashboard; lệnh thoại chốt sớm 350 ms; cơ chế hysteresis, lọc One-Euro và ACK giúp giảm kích hoạt nhầm. Số đo chi tiết theo điều kiện thử nghiệm đội em có xuất log CSV/JSON.
- **Ứng dụng thực tế ở đâu?** Thực hành mô hình kỹ thuật, đào tạo nghề, phòng lab ảo — nơi người học cần thao tác lắp ghép mà không phải lúc nào cũng có mô hình thật.
- **Hướng phát triển tiếp?** Hoàn thiện găng tay cảm biến ESP32, mở rộng thư viện mô hình/bài thực hành, thử nghiệm với người học thật để đo hiệu quả.
