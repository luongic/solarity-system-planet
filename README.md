# Hệ Mặt Trời

Mô hình 3D Hệ Mặt Trời chạy trong trình duyệt, dựng bằng three.js. Kích thước, khoảng cách, vị trí theo ngày, trục nghiêng và chiều quay đều lấy theo số liệu thật.

**Trang demo:** https://luongic.github.io/solarity-system-planet/

## Chạy

Cần Node.js 20.19+ hoặc 22.12+.

```bash
npm install
npm run dev      # rồi mở http://localhost:5173
npm run build    # xuất trang tĩnh vào dist/
npm run preview  # xem thử bản trong dist/
npm test         # đối chiếu mô hình với số liệu của JPL
```

Thư mục `dist/` đặt lên máy chủ tĩnh nào cũng chạy, kể cả trong thư mục con. Trang phải được mở qua máy chủ web; bấm đúp vào `index.html` sẽ không chạy vì trình duyệt chặn tải dữ liệu từ `file://`.

### Đăng lên GitHub Pages

Đẩy mã nguồn lên một repo GitHub, rồi vào **Settings → Pages** và chọn **Source** là **GitHub Actions**. Từ đó mỗi lần đẩy mã lên nhánh chính, `.github/workflows/deploy.yml` tự dựng trang và chỉ đăng phần bên trong `dist/`. Không cần đẩy `dist/` hay `node_modules/`.

## Sử dụng

| Việc | Cách làm |
| --- | --- |
| Xoay | kéo chuột trái, hoặc kéo một ngón tay |
| Phóng to, thu nhỏ | lăn chuột, hoặc chụm hai ngón tay |
| Dời khung nhìn | kéo chuột phải, hoặc giữ Shift rồi kéo |
| Xem thông tin | bấm vào thiên thể, tên của nó, hoặc một chấm tiểu hành tinh |
| Chọn ngày giờ | bấm vào ngày ở cuối màn hình, hoặc kéo thước thời gian (1800–2200) |
| Về hiện tại | nút **Bây giờ** |

Phím tắt: `Space` chạy hoặc dừng, `[` `]` chậm hơn hoặc nhanh hơn, `0`–`8` Mặt Trời và tám hành tinh, `H` toàn cảnh, `B` ẩn hoặc hiện thanh bên, `F` toàn màn hình, `/` tìm kiếm, `Esc` đóng bảng.

Trang mở ra ở thời điểm hiện tại và chạy với tốc độ một ngày mỗi giây. Chọn một ngày thì thời gian dừng lại ở ngày đó. Khi bay tới gần một thiên thể quay nhanh, tốc độ tự giảm để kịp nhìn.

Có thể gửi đường dẫn tới từng thiên thể, chẳng hạn `#saturn`, `#moon`, `#halley` hoặc `#oort`.

## Trong mô hình có gì

- Mặt Trời, tám hành tinh, năm hành tinh lùn và 31 vệ tinh
- 37.757 tiểu hành tinh và thiên thể băng có thật, bay theo quỹ đạo thật; gõ tên để tìm
- Vành đai tiểu hành tinh, nhóm Troia, vành đai Kuiper, đám mây Oort, mây bụi hoàng đạo
- Vành của Sao Mộc, Sao Thổ, Sao Thiên Vương, Sao Hải Vương
- Sao chổi với đuôi bụi và đuôi khí, chỉ hiện khi tới gần Mặt Trời
- Nhật thực và nguyệt thực đúng ngày giờ

Ở tỉ lệ thật, hành tinh nhìn từ xa nhỏ hơn một điểm ảnh nên được đánh dấu bằng chấm. Nút **Phóng to** làm hành tinh to gấp 1.500 lần để dễ thấy; khoảng cách giữa các hành tinh vẫn giữ nguyên.

## Độ chính xác

`npm test` so mô hình với số liệu JPL Horizons lưu trong `tests/jpl.json`.

| | Sai số lớn nhất |
| --- | --- |
| Vị trí tám hành tinh, 1900–2100 | 0,006° |
| Vị trí Mặt Trăng, 1905–2095 | 0,001° |
| Phần lớn vệ tinh, 1905–2095 | 0,2° |
| Mimas và Hyperion ở những năm xa hiện tại | 3° và 5° |
| Hướng tự quay của các hành tinh, 1950–2026 | 0,1° |

Những phần chỉ là mô phỏng: hình khối của thiên thể nhỏ chưa được chụp ảnh, phần bề mặt mà tàu vũ trụ chưa chụp tới, vị trí từng đám mây và vết đen, các hạt trong đám mây Oort. Độ sáng của mây bụi và các vành mờ được tăng lên để mắt thấy được.

## Mã nguồn

| Thư mục | Nội dung |
| --- | --- |
| `src/data/` | thông số và lời giới thiệu từng thiên thể, phần tử quỹ đạo, các sự kiện |
| `src/sim/` | đồng hồ và phép tính vị trí, hướng quay (không phụ thuộc three.js) |
| `src/scene/` | khung 3D: camera, bề mặt, khí quyển, vành, sao chổi, tiểu hành tinh, nền trời |
| `src/ui/` | danh mục, bảng thông tin, thanh thời gian, các nút |
| `public/` | ảnh bề mặt và dữ liệu tiểu hành tinh, sao |

Đơn vị trong cảnh là km. Vị trí được tính bằng số thực 64-bit so với thiên thể đang xem, nhờ vậy có thể phóng từ rìa đám mây Oort tới sát mặt một tiểu hành tinh rộng vài trăm mét mà không bị rung hình.

## Nguồn và giấy phép

| Nguồn | Dùng cho | Giấy phép |
| --- | --- | --- |
| [Solar System Scope](https://www.solarsystemscope.com/textures/) | ảnh Trái Đất, Mặt Trăng, Sao Hỏa, Sao Thủy, Sao Kim, Sao Mộc, Sao Thổ và vành, Sao Thiên Vương, Sao Hải Vương (đã chỉnh màu) | CC BY 4.0 |
| Askaniy, Wikimedia Commons | bản đồ Callisto và Ganymede (đã chỉnh màu, đổi cỡ) | CC BY-SA 3.0 |
| Wikimedia Commons | bản đồ màu Europa | CC0 |
| USGS Astrogeology, NASA/JPL, NASA 3D Resources | các vệ tinh khác, Sao Diêm Vương, Ceres, Vesta | công hữu |
| NASA SVS: Deep Star Maps 2020, CGI Moon Kit; MGS MOLA | Dải Ngân Hà, địa hình Mặt Trăng và Sao Hỏa | công hữu |
| JPL Horizons, JPL Small-Body Database | quỹ đạo vệ tinh, tiểu hành tinh, sao chổi | công hữu |
| [d3-celestial](https://github.com/ofrohn/d3-celestial) | danh mục sao | BSD-3-Clause |
| [three.js](https://threejs.org), [astronomy-engine](https://github.com/cosinekitty/astronomy) | dựng hình, tính vị trí | MIT |
| Chakra Petch, Exo 2 (qua Fontsource) | phông chữ | OFL 1.1 |

Hai ảnh `callisto` và `ganymede` trong `public/textures/` được phân phối lại theo CC BY-SA 3.0.
