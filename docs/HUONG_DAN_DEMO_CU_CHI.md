# Kịch bản demo cử chỉ tay — SpaceMotion Web Edition (Phase 11, cập nhật Phase 15)

Dành cho người thuyết trình trước khán giả. Thời lượng demo cử chỉ: **khoảng 5–6 phút** (thêm ~1 phút cho bước kích hoạt dwell + vuốt xoay so với trước).
Mở sẵn app tại `http://localhost:4173`, vào **Không gian 3D**, mở mô hình **Tàu cao tốc**.

## 1. Chuẩn bị trước khi lên sân khấu (2 phút)

1. Vào **Cài đặt** (menu ☰ → Cài đặt, mở dạng overlay) → bật **“Bật điều khiển bằng cử chỉ tay”** (MediaPipe chạy hoàn
   toàn trên máy, không ghi hình, không gửi video đi đâu).
2. Quay lại **Không gian 3D** → bấm **“Cử chỉ”** trên thanh lõi dưới khung 3D
   (drawer mở ở panel cử chỉ) → bấm **“Bật camera”** và cho phép trình duyệt dùng camera khi nó hỏi. Dùng
   **camera tích hợp của laptop** (đã bật lại lúc ~09:50 ngày 08/12); camera
   Astra Pro vẫn lỗi đọc khung RGB nên đừng dùng nó để demo.
3. Kiểm tra khung preview: thấy rõ bàn tay + khung xương (đường xanh nối các
   khớp) và khung nét đứt **“VÙNG HIỆU CHỈNH”**. **Mới (Phase 14) — phải kích hoạt
   trước khi dùng cử chỉ:** khung nét đứt có màu theo trạng thái — **hổ phách =
   chưa kích hoạt**, **cyan = đang đếm**, **xanh lá = đã kích hoạt**. Giơ tay vào
   giữa khung và **giữ yên 2 giây** (vòng tiến độ quanh tâm tay đầy dần + đếm
   ngược 2,0 → 0 giây) cho tới khi khung chuyển xanh lá và hiện **“Đã kích hoạt
   — cử chỉ sẵn sàng”**; khung tương tự cũng hiện trong khung 3D. Tay rời khung
   trước 2 giây → đếm lại từ đầu; đã kích hoạt rồi mà tay rời khung quá ~1 giây
   → khóa lại, phải giữ lại đủ 2 giây. **Trong lúc chưa kích hoạt, mọi cử chỉ
   đều bị bỏ qua** — đây là cách app chặn nhận nhầm tay. **Điểm trỏ tay:**
   khi camera thấy tay, khung 3D hiện vòng phát sáng + chấm tròn theo vị trí
   tay — khán giả luôn biết tay đang trỏ đâu; trỏ trúng linh kiện thì linh kiện
   đó highlight lên.
4. Ánh sáng: đứng nơi đủ sáng, nền sau tay càng trơn càng tốt; tránh ngược sáng
   (cửa sổ sau lưng). Tay cách camera 30–60 cm. Xem chỉ báo tín hiệu tay trong panel (và góc khung 3D): phải hiện "Tay rõ" (3 vạch) trước khi giữ 2 giây; "Không thấy tay" thì đưa tay vào giữa khung, đủ sáng; "Tay mờ" thì lại gần hơn, đủ sáng hơn, giữ cả bàn tay trong khung.
5. Dự phòng: nếu camera không lên, bấm **“Tay giả lập (demo)”** trong cùng panel
   để demo bằng tay giả lập (có nhãn vàng “TAY GIẢ LẬP (DEMO)”). **Mới (Phase 14):**
   tay giả lập cũng phải giữ đủ 2 giây trong khung mới kích hoạt (nó luôn ở giữa
   khung nên sau ~2 giây tự kích hoạt, demo chạy bình thường sau đó — không có
   đường bypass ẩn).
6. Mở sẵn **“Hướng dẫn cử chỉ”** (nút **? Cử chỉ tay** trên khung 3D hoặc trong
   Cài đặt) để khán giả thấy danh sách 9 cử chỉ; mục nào đang nhận được sẽ
   sáng lên kèm nhãn **“Đang nhận”**.

## 2. Kịch bản demo — làm theo đúng thứ tự (mỗi bước nói câu mẫu rồi làm)

| # | Cử chỉ | Nói với khán giả | Làm gì (tay trước camera) |
|---|--------|------------------|---------------------------|
| 0 | **Giữ tay 2 giây để kích hoạt** | “Trước hết, giơ tay vào khung và giữ yên 2 giây — khung chuyển xanh lá là cử chỉ đã sẵn sàng. Chưa đủ 2 giây thì app không nhận bất cứ cử chỉ nào, để tránh nhận nhầm.” | Giơ bàn tay mở vào giữa khung nét đứt, giữ yên: vòng tiến độ quanh tâm tay đầy dần, đếm ngược 2,0 → 0 giây; khung chuyển xanh lá + hiện “Đã kích hoạt — cử chỉ sẵn sàng”. |
| 1 | **Bàn tay mở** | “Giơ bàn tay mở — đây là công tắc, tay đã bật chế độ điều khiển.” | Xòe 5 ngón, lòng bàn tay hướng về camera. Sau đó di chuyển tay sang ngang: mô hình xoay theo tay. |
| 2 | **Chỉ 1 ngón** | “Chỉ ngón trỏ vào toa giữa — mô hình chọn đúng linh kiện đó.” | Chỉ duỗi ngón trỏ, các ngón khác gập; đầu ngón trỏ hướng vào toa giữa. Bảng thông tin cập nhật thành “Toa giữa”. |
| 3 | **Chụm ngón cái–trỏ** | “Chụm ngón vào cần lấy điện, kéo ra khỏi vị trí — mở tay là thả, khớp snap hút vào.” | Chạm đầu ngón cái vào đầu ngón trỏ ngay trên linh kiện, giữ chụm và di chuyển tay để kéo; mở tay để thả. |
| 4 | **Nắm tay** | “Chọn sẵn toa giữa rồi nắm tay lại — kéo đi đâu, linh kiện theo tới đó.” | Chọn trước một linh kiện (bằng chuột/chỉ tay/chụm ngón), rồi nắm chặt bàn tay và di chuyển để kéo linh kiện đó. |
| 5 | **Hai tay** | “Hai tay mở rộng ra — mô hình phóng to; thu lại — mô hình thu nhỏ.” | Giơ cả hai bàn tay mở, mở rộng khoảng cách hai tay để phóng to, thu hẹp để thu nhỏ. |
| 6 | **Xoay cổ tay** | “Giữ tay yên một chỗ, xoay cổ tay — mô hình quay theo đúng góc tay.” | Tay mở, giữ yên vị trí (không di chuyển tay), chỉ xoay cổ tay. |
| 7 | **Hai ngón tay** | “Giơ hai ngón — chế độ công cụ đổi từ Chọn sang Di chuyển.” | Duỗi ngón trỏ + ngón giữa thành hình chữ V; mỗi lần giơ đổi một nấc: Chọn → Di chuyển → Xoay → Tỷ lệ. |
| 8 | **Nắm tay rồi xòe 5 ngón** | “Nắm tay lại… rồi xòe 5 ngón — cả mô hình tách lớp ra trước mắt khán giả.” | Nắm chặt bàn tay trước camera, rồi xòe cả 5 ngón ra (giữ tay mở). Chỉ tách 1 lần khi vừa chuyển đổi; giữ tay mở không tách thêm. Mô hình phải đang lắp xong mới tách được. |
| 9 | **Shaka (cái + út)** | “Nắm tay, chỉ thò ngón cái và ngón út ra — mô hình lắp ráp lại toàn bộ.” | Nắm tay lại, chỉ thò ngón cái và ngón út ra ngoài; 3 ngón giữa gập lại. Chỉ lắp lại khi mô hình đang tách lớp. |
| 10 | **Vuốt ngang (bàn tay mở)** | “Vuốt nhanh tay sang phải — mô hình xoay sang phải; vuốt càng nhanh xoay càng nhanh; dừng tay, mô hình trớn chậm dần rồi dừng hẳn.” | Bàn tay mở, vuốt nhanh sang phải/trái trong khung nét đứt (đã kích hoạt). Màn hình hiện mũi tên cong + tốc độ °/s. Vuốt chậm thì chỉ xoay camera như trước — phải vuốt nhanh mới thành vuốt xoay. |

Kết thúc: mở tay, bấm **“Tắt camera”** và nói: “Cử chỉ chỉ là một cách điều
khiển — mọi thao tác đều làm được bằng chuột và giọng nói như đã demo.”

## 3. Nếu có sự cố giữa chừng

- **Không thấy tay / cử chỉ không nhận:** tay đã ra khỏi khung nét đứt — đưa
  tay vào giữa khung preview; kiểm tra đèn phòng đủ sáng; lau camera.
  **Mới (Phase 14):** kiểm tra màu khung — hổ phách = chưa kích hoạt: giơ tay
  vào khung và **giữ yên đủ 2 giây** (đừng vẫy); tay rời khung quá ~1 giây là
  khóa lại, phải giữ lại đủ 2 giây. Tay có < 70% khớp trong khung hình cũng bị
  bỏ qua — đưa cả bàn tay vào giữa khung, đừng để tay chạm mép khung. **Mới (Phase 15):** xem chỉ báo tín hiệu tay — "Không thấy tay" thì camera chưa phát hiện được tay (đưa tay vào giữa khung, đủ sáng); "Tay mờ" thì lại gần hơn/đủ sáng hơn/giữ cả bàn tay trong khung; "Tay rõ" rồi mà cử chỉ không chạy thì kiểm tra dwell (khung phải xanh lá).
- **Vuốt xoay không xoay mô hình:** vuốt phải **nhanh** (vuốt chậm chỉ xoay
  camera); kiểm tra đã kích hoạt chưa (khung xanh lá); đang chụm ngón kéo linh
  kiện thì vuốt không có tác dụng — mở tay ra rồi vuốt lại.
- **Kéo nhầm linh kiện:** mở tay ra là thả ngay; bấm **“Lắp ráp”** trên thanh lõi
  (hoặc làm cử chỉ Shaka) để đưa mọi linh kiện về đúng vị trí, hoặc **Reset**
  trong drawer để về góc nhìn gốc.
- **Camera bị chặn quyền:** bấm biểu tượng camera trên thanh địa chỉ Chrome →
  cho phép lại, rồi bấm **“Bật camera”** lần nữa.
- **Muốn thử lại một cử chỉ:** xem mục tương ứng trong modal **“Hướng dẫn cử
  chỉ”** — dòng trạng thái trong modal hiển thị trực tiếp cử chỉ đang nhận
  được (“Đang nhận: … · N tay — …”).

## 4. Ghi chú

- 9 cử chỉ trên là **toàn bộ** cử chỉ app nhận diện được — không có cử chỉ ẩn.
  (Bước 0 giữ tay 2 giây là bước kích hoạt, không phải cử chỉ thứ 10.)
- Tay giả lập (demo) chỉ dùng khi camera thật không sẵn sàng; luôn ưu tiên
  camera thật trước khán giả. Tay giả lập chạy chu kỳ 11 giây, có cả bước
  Shaka (lắp ráp lại sau khi tách). **Mới (Phase 14):** tay giả lập cũng giữ
  đủ 2 giây trong khung mới kích hoạt — bấm “Tay giả lập” xong đợi ~2 giây
  rồi mới demo cử chỉ.
- **Mới (Phase 15):** ngưỡng tin cậy mặc định 0,60 (MediaPipe detection/
  presence/tracking 0,5) — Phase 14 tăng lên 0,65/0,7/0,6 đã chặn cả tay thật
  trong ánh sáng phòng bình thường (owner test thật: "nhận diện tay quá yếu");
  chống nhận nhầm dồn về vùng dwell 2 giây. Tay chính dính theo handedness
  frame trước — tay thứ hai không cướp tay chính. Có chỉ báo tín hiệu tay
  trực tiếp trong panel + góc khung 3D để chẩn đoán ánh sáng/khoảng cách.
- **Mới (Phase 12):** trỏ/chọn bằng tay **không còn tự mở drawer** che khung 3D —
  khán giả chỉ thấy linh kiện highlight; muốn xem thuộc tính thì bấm nút
  **"Chi tiết"** ở topbar hoặc nhấn đúp chuột. Pill chế độ ở topbar luôn hiện
  **"Cử chỉ tay"** (màu hồng) trong lúc demo cử chỉ, kèm tiến độ "Đã lắp x/13".
- Demo giọng nói đi kèm: “Có những linh kiện nào trong này?”, “Xoay 360 chậm”,
  “Hoàn thiện mô hình” (xem `HUONG_DAN_CHAY_DEMO.md`). **Mới (Phase 13):** mic
  luôn mở — bấm nút **Mic** trên topbar (cạnh pill chế độ, có chấm đỏ + chữ
  "Đang nghe"/"Mic tắt") một lần trước khi demo giọng nói; mic nghe liên tục,
  cứ nói lệnh bất cứ lúc nào, không cần bấm lại trước mỗi câu; bấm lại để tắt.
