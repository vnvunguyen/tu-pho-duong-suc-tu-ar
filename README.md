# Từ phổ và đường sức từ 3D (AR)

Thí nghiệm thực tế ảo tăng cường về từ trường, chạy ngay trên trình duyệt, không cần cài ứng dụng. Đường sức từ được tính từ công thức vật lí rồi vẽ trong không gian ba chiều, khép kín qua cả bên trong nguồn.

**Mở chương trình:** https://vnvunguyen.github.io/tu-pho-duong-suc-tu-ar/

**In thẻ AR và nam châm giấy:** https://vnvunguyen.github.io/tu-pho-duong-suc-tu-ar/the-ar.html

## Sáu nguồn từ trường

Khi vừa mở, chương trình chỉ hiện nam châm hoặc dây dẫn. Bấm *Đường sức*, *Từ phổ* hoặc *Kim nam châm* để hiện từng phần.

| Nguồn | Xem được gì |
|---|---|
| Nam châm thẳng, nam châm chữ U | Đường sức ra N vào S ở ngoài, nét đứt từ S về N trong thân; từ phổ mạt sắt; đảo cực |
| Hai nam châm thẳng đặt gần nhau | Chọn cùng cực (đẩy nhau) hoặc trái cực (hút nhau), chỉnh khoảng cách; *Đảo cực* đổi N–N thành S–S |
| Dây dẫn thẳng | Đường sức tròn đồng tâm, đảo chiều I, giá trị B theo khoảng cách |
| Vòng dây tròn, ống dây | Đường sức uốn quanh dây, chiều B trong lòng, đổi I và số vòng dây |

Nút *Từ phổ* rắc mạt sắt lên tấm nhựa rồi gõ nhẹ để mạt sắt xếp theo đường sức. Đường sức xem được trong không gian 3D hoặc trong một mặt phẳng.

## Kim nam châm

Bật *Kim nam châm* rồi kéo kim tới bất kì chỗ nào trong từ trường. Kim dao động rồi nằm yên dọc theo đường sức, đầu đỏ (cực N) chỉ chiều đường sức tại đó. Dùng được với cả sáu nguồn, khi xem AR và với nam châm thật trên camera (từ trường của mọi nam châm cộng lại). Ở mô hình 3D, thanh *Độ cao của kim* đưa kim lên trên hoặc xuống dưới nguồn.

Gợi ý: chỉ bật *Kim nam châm*, cho học sinh dời kim để đoán chiều đường sức, rồi bật *Đường sức* để đối chiếu.

## Nam châm thật

Bấm **Dùng nam châm thật**, hướng camera vào nam châm đặt trên bàn. Máy nhận nam châm thẳng và chữ U sơn hai màu (N đỏ, S xanh), rồi vẽ đường sức, từ phổ ngay lên hình nam châm thật khi bật các nút tương ứng. Nhận được tối đa 8 nam châm cùng lúc; từ trường của chúng được cộng lại nên thấy được hút, đẩy và chỗ từ trường triệt tiêu.

- **Nam châm màu khác:** mở *Tuỳ chỉnh*, bấm *Lấy màu cực N*, *Lấy màu cực S* rồi chạm vào cực tương ứng.
- **Nam châm không sơn màu:** bấm *Thêm nam châm*, kéo các chấm N, S vào hai cực trên hình.
- **Cực sơn ngược:** bấm *Đổi cực*.
- **Góc nhìn:** điện thoại tự dùng cảm biến nghiêng. Máy tính dùng thanh *Góc nghiêng camera*.
- **Chưa có nam châm:** in nam châm giấy, hoặc bấm *Ảnh mẫu*.

Nên đặt nam châm trên nền sáng, ít màu đỏ và xanh, các nam châm cách nhau một khoảng.

## Bàn tay thật và quy tắc nắm tay phải

Chọn dây thẳng, vòng dây hoặc ống dây rồi bấm **Dùng bàn tay thật**.

- **Dây theo tay:** nắm tay phải trước camera, dây dẫn hiện ra trong lòng bàn tay, ngón cái và bốn ngón khum được gắn mũi tên I và B.
- **Thử thách:** máy cho trước chiều dòng điện, học sinh đặt tay phải cho đúng thì chiều B (và đường sức từ, nếu đang bật *Đường sức*) mới hiện.
- Máy phân biệt tay trái và tay phải, và nhắc khi dùng nhầm tay.
- Không dùng camera được thì chọn ảnh chụp bàn tay có sẵn.

Lần đầu cần tải bộ nhận bàn tay khoảng 22 MB. Hình camera chỉ xử lí trên máy, không gửi đi đâu.

## Xem AR

1. **Đặt lên mặt bàn** (Android có ARCore, trình duyệt Chrome): quét mặt bàn, chạm để đặt mô hình.
2. **Camera và thẻ AR** (cả iPhone): hướng camera vào thẻ đã in. Thẻ số 1 của các bài AR khác cũng dùng được.

## Quy ước của mô hình

- Nam châm được coi là từ hoá đều dọc thân. Mọi nam châm thật được coi là mạnh như nhau, vì camera không đo được độ mạnh.
- Với nhiều nam châm, một đường sức thật có thể đi rất xa hoặc không trùng hẳn về điểm đầu; chương trình nối sai lệch nhỏ khi đường quay lại nam châm ban đầu. Đường chạy ra ngoài khung thì khép kín ở xa.
- Số đường sức vẽ ra chỉ để so sánh mạnh yếu, không phải số đường có thật.
- Không tính từ trường Trái Đất.

## Chạy trên máy tính

Chạy `node serve.js` rồi mở http://localhost:8080. `node kiem-tra.js` kiểm tra phần vật lí và phần nhận nam châm.

Thư viện đi kèm trong `lib/`: [three.js](https://threejs.org) (MIT), [js-aruco2](https://github.com/damianofalcioni/js-aruco2), [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (Apache 2.0). Giấy phép nằm cùng thư mục.
