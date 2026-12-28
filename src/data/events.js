// Các thời điểm đáng xem. Mốc giờ (UTC) được tính lại bằng astronomy-engine, xem tests/verify.mjs.
// go: thiên thể để bay tới, hoặc 'home'. view: góc nhìn riêng (sunward = đứng về phía Mặt Trời; tail = lùi ra cho thấy cả đuôi sao chổi; span = bán kính cần nhìn thấy, AU).
export const EVENTS = [
  { at: Date.UTC(1995, 9, 24, 4, 14), name: 'Nhật thực toàn phần ở Phan Thiết', text: 'Bóng Mặt Trăng phủ lên Phan Thiết trong gần 2 phút.', go: 'earth', view: { sunward: true } },
  { at: Date.UTC(1997, 3, 1, 12, 0), name: 'Sao chổi Hale–Bopp rực rỡ nhất', text: 'Đuôi bụi trắng và đuôi khí xanh tách hẳn nhau.', go: 'halebopp', view: { tail: true } },
  { at: Date.UTC(2020, 11, 21, 18, 0), name: 'Sao Mộc và Sao Thổ giao hội', text: 'Nhìn từ Trái Đất, hai hành tinh chỉ cách nhau 0,1°.', go: 'home', view: { span: 10.4, pitch: 1.2 } },
  { at: Date.UTC(2027, 1, 19, 15, 44), name: 'Sao Hỏa ở vị trí xung đối', text: 'Trái Đất đi vào giữa Mặt Trời và Sao Hỏa.', go: 'home', view: { span: 1.75, pitch: 1.1 } },
  { at: Date.UTC(2027, 7, 2, 10, 5), name: 'Nhật thực toàn phần ở Ai Cập', text: 'Trời tối hơn 6 phút tại Luxor, rất hiếm gặp.', go: 'earth', view: { sunward: true } },
  { at: Date.UTC(2028, 11, 31, 16, 51), name: 'Trăng máu đêm giao thừa 2028', text: 'Ở Việt Nam là 23:51, Mặt Trăng gần đỉnh đầu.', go: 'moon', view: { sunward: true } },
  { at: Date.UTC(2061, 6, 28, 12, 0), name: 'Sao chổi Halley trở lại', text: 'Lần đầu tiên Halley tới gần Mặt Trời kể từ năm 1986.', go: 'halley', view: { tail: true } },
  { at: Date.UTC(2161, 4, 16, 12, 0), name: 'Tám hành tinh tụ về một phía', text: 'Tất cả nằm gọn trong một góc 69° nhìn từ Mặt Trời.', go: 'home', view: { span: 31, pitch: 1.15 } },
];
