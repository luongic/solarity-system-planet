// Danh mục thiên thể. Đơn vị: bán kính km, khối lượng kg, chu kì tự quay giờ (âm = quay ngược), chu kì quỹ đạo ngày.
// radii: [xích đạo hướng kinh tuyến gốc, xích đạo vuông góc, cực].
// spin: 'iau' = mô hình trục quay của IAU · 'sync' = khóa thủy triều · {ra, dec, w0, wd} = số liệu riêng · 'free' = quay quanh pháp tuyến quỹ đạo.

const sphere = (r) => [r, r, r];

export const BODIES = [
  {
    id: 'sun', name: 'Mặt Trời', en: 'Sun', kind: 'Ngôi sao dãy chính, loại G2V', group: 'star',
    radii: sphere(695700), mass: 1.9885e30, gravity: 274, color: '#fff1d6', spin: 'iau', rot: 609.12, tilt: 7.25,
    temp: '5.500 °C ở bề mặt, khoảng 15 triệu °C ở lõi', air: 'Hydro 73%, heli 25% theo khối lượng', moons: null,
    text: 'Chứa 99,86% khối lượng của cả Hệ Mặt Trời. Mỗi giây có khoảng 600 triệu tấn hydro biến thành heli trong lõi. Nhìn từ không gian, Mặt Trời có màu trắng; sắc vàng cam ta thấy từ mặt đất là do bầu khí quyển tán xạ bớt ánh sáng xanh.',
  },
  {
    id: 'mercury', name: 'Sao Thủy', en: 'Mercury', kind: 'Hành tinh đá', group: 'planet', parent: 'sun', eph: 'Mercury',
    radii: [2440.5, 2440.5, 2438.3], mass: 3.3010e23, gravity: 3.7, color: '#a89d92', spin: 'iau', rot: 1407.6, year: 87.969, tilt: 0.03,
    temp: '−173 đến 427 °C', air: 'Gần như không có', moons: 0, solarDay: '176 ngày Trái Đất',
    map: 'mercury', airless: 0.8,
    text: 'Hành tinh nhỏ nhất và nhanh nhất. Sao Thủy tự quay đúng ba vòng trong hai lần đi quanh Mặt Trời, nên một ngày ở đây (từ bình minh tới bình minh) dài bằng hai năm của chính nó. Không có khí quyển giữ nhiệt, ngày và đêm chênh nhau tới 600 độ.',
  },
  {
    id: 'venus', name: 'Sao Kim', en: 'Venus', kind: 'Hành tinh đá', group: 'planet', parent: 'sun', eph: 'Venus',
    radii: sphere(6051.8), mass: 4.8673e24, gravity: 8.87, color: '#f0dfb6', spin: 'iau', rot: -5832.5, year: 224.701, tilt: 177.36,
    temp: '464 °C, nóng nhất trong các hành tinh', air: 'CO₂ 96,5%, nitơ 3,5%, áp suất gấp 92 lần Trái Đất', moons: 0, solarDay: '117 ngày Trái Đất',
    map: 'venus', atmo: 'venus',
    text: 'Quay ngược chiều với hầu hết hành tinh khác: ở Sao Kim, Mặt Trời mọc đằng tây. Một vòng tự quay (243 ngày) còn lâu hơn một năm của nó (225 ngày). Thứ nhìn thấy được là lớp mây axit sulfuric trắng ngà, che kín bề mặt quanh năm.',
  },
  {
    id: 'earth', name: 'Trái Đất', en: 'Earth', kind: 'Hành tinh đá', group: 'planet', parent: 'sun', eph: 'Earth',
    radii: [6378.137, 6378.137, 6356.752], mass: 5.9722e24, gravity: 9.81, color: '#7fb0e6', spin: 'iau', rot: 23.9345, year: 365.256, tilt: 23.44,
    temp: 'Trung bình 15 °C (từ −89 đến 57 °C)', air: 'Nitơ 78%, oxy 21%, argon 0,9%', moons: 1, solarDay: '24 giờ',
    map: 'earth', atmo: 'earth', earth: true,
    text: 'Nơi duy nhất từng biết có sự sống. Trục quay nghiêng 23,4° tạo ra bốn mùa. Phần sáng và phần tối trên mô hình đúng với thời điểm đang chọn: bạn có thể tìm xem Việt Nam đang là ngày hay đêm.',
  },
  {
    id: 'moon', name: 'Mặt Trăng', en: 'Moon', kind: 'Vệ tinh của Trái Đất', group: 'moon', parent: 'earth',
    radii: [1738.1, 1738.1, 1736.0], mass: 7.346e22, gravity: 1.62, color: '#cfc9bf', spin: 'iau', rot: 655.72, year: 27.3217, tilt: 6.68,
    temp: '−173 đến 127 °C', air: 'Không có', solarDay: '29,5 ngày Trái Đất',
    map: 'moon', normal: 'moon_normal', airless: 0.9,
    text: 'Luôn quay một mặt về phía Trái Đất vì chu kì tự quay bằng đúng chu kì quỹ đạo. Mỗi năm Mặt Trăng lùi xa ta thêm 3,8 cm. Khoảng cách trong mô hình là thật: có thể xếp vừa 30 Trái Đất vào giữa hai thiên thể.',
  },
  {
    id: 'mars', name: 'Sao Hỏa', en: 'Mars', kind: 'Hành tinh đá', group: 'planet', parent: 'sun', eph: 'Mars',
    radii: [3396.19, 3396.19, 3376.2], mass: 6.4169e23, gravity: 3.71, color: '#d9885a', spin: 'iau', rot: 24.6229, year: 686.98, tilt: 25.19,
    temp: 'Trung bình −63 °C', air: 'CO₂ 95%, nitơ 2,8%, argon 2%, rất loãng', moons: 2, solarDay: '24 giờ 40 phút',
    map: 'mars', normal: 'mars_normal', atmo: 'mars',
    text: 'Màu gỉ sắt đến từ oxit sắt trong đất. Ở đây có Olympus Mons, ngọn núi lửa cao gần 22 km, và hẻm Valles Marineris dài hơn 4.000 km. Một ngày dài gần bằng ngày của Trái Đất và cũng có bốn mùa.',
  },
  {
    id: 'phobos', name: 'Phobos', en: 'Phobos', kind: 'Vệ tinh của Sao Hỏa', group: 'moon', parent: 'mars',
    radii: [13, 11.4, 9.1], mass: 1.066e16, color: '#8d8178', spin: 'sync', year: 0.31891, map: 'phobos', airless: 0.7, lumpy: 0.06,
    text: 'Bay quanh Sao Hỏa ba vòng mỗi ngày, nhanh hơn cả tốc độ hành tinh tự quay. Mỗi thế kỉ nó hạ thấp gần 2 mét và sẽ vỡ ra hoặc rơi xuống trong khoảng 30 đến 50 triệu năm nữa.',
  },
  {
    id: 'deimos', name: 'Deimos', en: 'Deimos', kind: 'Vệ tinh của Sao Hỏa', group: 'moon', parent: 'mars',
    radii: [8.0, 5.9, 5.1], mass: 1.476e15, color: '#a4988a', spin: 'sync', year: 1.26244, map: 'deimos', airless: 0.7, lumpy: 0.05,
    text: 'Chỉ rộng khoảng 15 km, trọng lực yếu tới mức một cú chạy đà đủ nhanh có thể đưa bạn bay khỏi bề mặt. Lớp bụi dày lấp đầy các hố va chạm nên trông nhẵn hơn Phobos.',
  },
  {
    id: 'jupiter', name: 'Sao Mộc', en: 'Jupiter', kind: 'Hành tinh khí khổng lồ', group: 'planet', parent: 'sun', eph: 'Jupiter',
    radii: [71492, 71492, 66854], mass: 1.89813e27, gravity: 24.79, color: '#e0bf97', spin: 'iau', rot: 9.925, year: 4332.59, tilt: 3.13,
    temp: '−108 °C ở mức áp suất 1 bar', air: 'Hydro 90%, heli 10%', moons: 115, solarDay: '9 giờ 56 phút',
    map: 'jupiter', gas: 0.55, rings: 'jupiter',
    text: 'Nặng gấp 2,5 lần tất cả hành tinh còn lại cộng lại. Quay một vòng chưa tới 10 giờ nên phình ra ở xích đạo, mắt thường cũng nhận thấy. Vết Đỏ Lớn là một cơn bão rộng hơn Trái Đất, đã được theo dõi suốt gần 200 năm.',
  },
  {
    id: 'amalthea', name: 'Amalthea', en: 'Amalthea', kind: 'Vệ tinh của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: [125, 73, 64], mass: 2.08e18, color: '#b5654a', spin: 'sync', year: 0.49818, airless: 0.6, lumpy: 0.12, rock: '#9c5640',
    text: 'Một trong những vật thể đỏ nhất Hệ Mặt Trời, có lẽ do nhuộm lưu huỳnh bay ra từ Io. Hình dạng méo mó, dài gần gấp đôi bề ngang.',
  },
  {
    id: 'io', name: 'Io', en: 'Io', kind: 'Vệ tinh của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: [1829.4, 1819.4, 1815.7], mass: 8.9319e22, gravity: 1.796, color: '#e6cf7a', spin: 'sync', year: 1.76914, temp: 'Trung bình −143 °C, dung nham trên 1.300 °C', air: 'SO₂ rất loãng',
    map: 'io', airless: 0.6,
    text: 'Nơi có hoạt động núi lửa mạnh nhất Hệ Mặt Trời, với hơn 400 núi lửa. Lực hấp dẫn của Sao Mộc bóp nặn Io liên tục, làm nóng chảy bên trong. Màu vàng, cam và trắng là lưu huỳnh cùng sương SO₂.',
  },
  {
    id: 'europa', name: 'Europa', en: 'Europa', kind: 'Vệ tinh của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: sphere(1560.8), mass: 4.7998e22, gravity: 1.314, color: '#ddd2c0', spin: 'sync', year: 3.55118, temp: '−160 °C ở xích đạo', air: 'Oxy cực loãng',
    map: 'europa', airless: 0.6,
    text: 'Dưới lớp vỏ băng nứt nẻ có thể là một đại dương nước mặn, nhiều nước hơn mọi đại dương trên Trái Đất cộng lại. Tàu Europa Clipper đang trên đường tới đây, dự kiến đến nơi năm 2030.',
  },
  {
    id: 'ganymede', name: 'Ganymede', en: 'Ganymede', kind: 'Vệ tinh của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: sphere(2631.2), mass: 1.4819e23, gravity: 1.428, color: '#b3a898', spin: 'sync', year: 7.15455, temp: 'Trung bình −163 °C', air: 'Oxy cực loãng',
    map: 'ganymede', airless: 0.7,
    text: 'Vệ tinh lớn nhất Hệ Mặt Trời, to hơn cả Sao Thủy. Đây là vệ tinh duy nhất tự tạo ra từ trường. Ganymede, Europa và Io quay theo nhịp 1:2:4 rất đều.',
  },
  {
    id: 'callisto', name: 'Callisto', en: 'Callisto', kind: 'Vệ tinh của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: sphere(2410.3), mass: 1.0759e23, gravity: 1.235, color: '#8b7f72', spin: 'sync', year: 16.68902, temp: 'Trung bình −139 °C', air: 'CO₂ cực loãng',
    map: 'callisto', airless: 0.8,
    text: 'Bề mặt phủ kín hố va chạm và hầu như không thay đổi suốt 4 tỉ năm. Vì ở ngoài vành đai bức xạ mạnh của Sao Mộc, Callisto từng được đề xuất làm nơi đặt căn cứ cho con người.',
  },
  {
    id: 'himalia', name: 'Himalia', en: 'Himalia', kind: 'Vệ tinh dị hình của Sao Mộc', group: 'moon', parent: 'jupiter',
    radii: [75, 72, 62], mass: 4.2e18, color: '#8e8980', spin: 'free', rot: 7.78, year: 250.56, airless: 0.7, lumpy: 0.12, rock: '#77716a',
    text: 'Vệ tinh lớn nhất trong nhóm ở xa của Sao Mộc, cách hành tinh tới 11,4 triệu km. Nhiều khả năng là một tiểu hành tinh bị bắt giữ từ thuở xa xưa.',
  },
  {
    id: 'saturn', name: 'Sao Thổ', en: 'Saturn', kind: 'Hành tinh khí khổng lồ', group: 'planet', parent: 'sun', eph: 'Saturn',
    radii: [60268, 60268, 54364], mass: 5.6834e26, gravity: 10.44, color: '#ead3a2', spin: 'iau', rot: 10.561, year: 10759.22, tilt: 26.73,
    temp: '−139 °C ở mức áp suất 1 bar', air: 'Hydro 96%, heli 3%', moons: 293, solarDay: '10 giờ 34 phút',
    map: 'saturn', gas: 0.6, rings: 'saturn',
    text: 'Vành đai rộng 280.000 km nhưng đa phần chỉ dày chừng chục mét, làm từ vô số mảnh băng từ hạt bụi tới tảng to như ngôi nhà. Sao Thổ nhẹ hơn nước: nếu có một đại dương đủ lớn, nó sẽ nổi.',
  },
  {
    id: 'mimas', name: 'Mimas', en: 'Mimas', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [207.8, 196.7, 190.6], mass: 3.75e19, color: '#bdbab5', spin: 'sync', year: 0.94242, temp: '−209 °C', map: 'mimas', airless: 0.6,
    text: 'Hố va chạm Herschel rộng 139 km, bằng một phần ba thiên thể, khiến Mimas giống "Ngôi sao Chết" trong phim. Số liệu của tàu Cassini cho thấy dưới lớp băng có thể ẩn một đại dương trẻ.',
  },
  {
    id: 'enceladus', name: 'Enceladus', en: 'Enceladus', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [256.6, 251.4, 248.3], mass: 1.0802e20, gravity: 0.113, color: '#f2f6f7', spin: 'sync', year: 1.37022, temp: '−198 °C', map: 'enceladus', airless: 0.4,
    text: 'Vật thể phản chiếu ánh sáng mạnh nhất Hệ Mặt Trời. Từ các khe nứt ở cực nam, những cột nước phun vọt ra không gian, tiếp băng cho vành E của Sao Thổ và cho thấy có một đại dương ngầm.',
  },
  {
    id: 'tethys', name: 'Tethys', en: 'Tethys', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [538.4, 528.3, 526.3], mass: 6.175e20, gravity: 0.146, color: '#d8d5cf', spin: 'sync', year: 1.8878, temp: '−187 °C', map: 'tethys', airless: 0.5,
    text: 'Gần như hoàn toàn là băng nước. Hẻm Ithaca Chasma dài hơn 1.000 km chạy gần hết ba phần tư chu vi, còn hố Odysseus rộng bằng hai phần năm đường kính của nó.',
  },
  {
    id: 'dione', name: 'Dione', en: 'Dione', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [563.4, 561.3, 559.6], mass: 1.0955e21, gravity: 0.232, color: '#c9c6c0', spin: 'sync', year: 2.73692, temp: '−186 °C', map: 'dione', airless: 0.5,
    text: 'Những vệt sáng như sợi khói ở mặt sau thật ra là các vách băng cao hàng trăm mét. Dione quay đúng một vòng khi Enceladus quay hai vòng.',
  },
  {
    id: 'rhea', name: 'Rhea', en: 'Rhea', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [765, 763.1, 762.4], mass: 2.3065e21, gravity: 0.264, color: '#c6c0b6', spin: 'sync', year: 4.5175, temp: '−174 đến −220 °C', map: 'rhea', airless: 0.5,
    text: 'Vệ tinh lớn thứ hai của Sao Thổ, một quả cầu băng lẫn đá phủ đầy hố va chạm. Quanh nó có một lớp oxy và CO₂ cực kì loãng.',
  },
  {
    id: 'titan', name: 'Titan', en: 'Titan', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: sphere(2574.7), mass: 1.3452e23, gravity: 1.352, color: '#dba455', spin: 'sync', year: 15.94545, temp: '−179 °C', air: 'Nitơ 95%, metan 5%, áp suất gấp 1,5 lần Trái Đất',
    haze: ['#d9a24e', '#c98d3c'], atmo: 'titan', gas: 0.5,
    text: 'Vệ tinh duy nhất có khí quyển dày. Ngoài Trái Đất, đây là nơi duy nhất có sông, hồ và mưa, nhưng là metan lỏng. Lớp sương cam che kín bề mặt. Trực thăng Dragonfly của NASA dự kiến phóng năm 2028.',
  },
  {
    id: 'hyperion', name: 'Hyperion', en: 'Hyperion', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [180.1, 133, 102.7], mass: 5.551e18, color: '#b39c82', spin: 'free', rot: 312, year: 21.2767, temp: '−180 °C', map: 'hyperion', airless: 0.7, lumpy: 0.1,
    text: 'Xốp như miếng bọt biển, gần một nửa thể tích là khoảng rỗng. Hyperion lộn nhào hỗn loạn: không thể dự đoán trục quay của nó sẽ hướng về đâu sau vài tháng.',
    note: 'Chuyển động quay chỉ là minh họa vì thực tế nó quay hỗn loạn.',
  },
  {
    id: 'iapetus', name: 'Iapetus', en: 'Iapetus', kind: 'Vệ tinh của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [745.7, 745.7, 712.1], mass: 1.8056e21, gravity: 0.223, color: '#a8998a', spin: 'sync', year: 79.331, temp: '−143 đến −173 °C', map: 'iapetus', airless: 0.7,
    text: 'Một nửa đen như than, một nửa trắng như tuyết. Bụi tối từ Phoebe phủ lên mặt trước, làm băng ở đó ấm lên và bay hơi sang mặt sau. Dọc xích đạo là một dãy núi cao tới 20 km.',
  },
  {
    id: 'phoebe', name: 'Phoebe', en: 'Phoebe', kind: 'Vệ tinh dị hình của Sao Thổ', group: 'moon', parent: 'saturn',
    radii: [109.4, 108.5, 101.8], mass: 8.31e18, color: '#7d7873', spin: { ra: 356.9, dec: 77.8, w0: 178.58, wd: 931.639 }, rot: 9.2735, year: 550.3, map: 'phoebe', airless: 0.8, lumpy: 0.06,
    text: 'Bay ngược chiều với các vệ tinh lớn của Sao Thổ, dấu hiệu cho thấy nó đến từ vành đai Kuiper rồi bị bắt giữ. Bụi văng ra từ Phoebe tạo thành một vành đai khổng lồ, gần như vô hình.',
  },
  {
    id: 'uranus', name: 'Sao Thiên Vương', en: 'Uranus', kind: 'Hành tinh băng khổng lồ', group: 'planet', parent: 'sun', eph: 'Uranus',
    radii: [25559, 25559, 24973], mass: 8.6811e25, gravity: 8.87, color: '#b9dfe4', spin: 'iau', rot: -17.248, year: 30685.4, tilt: 97.77,
    temp: '−197 °C ở mức áp suất 1 bar', air: 'Hydro 83%, heli 15%, metan 2,3%', moons: 29, solarDay: '17 giờ 15 phút',
    map: 'uranus', gas: 0.75, rings: 'uranus', atmo: 'uranus',
    text: 'Nằm nghiêng 98°, như đang lăn trên quỹ đạo. Vì thế mỗi cực có 42 năm ngày rồi 42 năm đêm. Metan trong khí quyển hấp thụ ánh sáng đỏ, để lại màu lục lam nhạt.',
  },
  {
    id: 'miranda', name: 'Miranda', en: 'Miranda', kind: 'Vệ tinh của Sao Thiên Vương', group: 'moon', parent: 'uranus',
    radii: [240.4, 234.2, 232.9], mass: 6.4e19, color: '#b7b5b1', spin: 'sync', year: 1.41348, temp: '−187 °C', map: 'miranda', airless: 0.5, half: true,
    text: 'Bề mặt chắp vá như bị đập vỡ rồi ghép lại. Vách Verona Rupes cao chừng 20 km, có lẽ là vách đá cao nhất Hệ Mặt Trời: một vật rơi từ đỉnh phải mất khoảng 12 phút mới chạm đáy.',
  },
  {
    id: 'ariel', name: 'Ariel', en: 'Ariel', kind: 'Vệ tinh của Sao Thiên Vương', group: 'moon', parent: 'uranus',
    radii: [581.1, 577.9, 577.7], mass: 1.25e21, color: '#c2bbb4', spin: 'sync', year: 2.52038, temp: '−213 °C', map: 'ariel', airless: 0.5, half: true,
    text: 'Vệ tinh sáng nhất của Sao Thiên Vương, với những thung lũng nứt dài cho thấy lòng đất từng hoạt động.',
  },
  {
    id: 'umbriel', name: 'Umbriel', en: 'Umbriel', kind: 'Vệ tinh của Sao Thiên Vương', group: 'moon', parent: 'uranus',
    radii: sphere(584.7), mass: 1.28e21, color: '#85817e', spin: 'sync', year: 4.14418, temp: '−198 °C', map: 'umbriel', airless: 0.7, half: true,
    text: 'Tối nhất trong năm vệ tinh lớn của Sao Thiên Vương, chỉ phản xạ khoảng 16% ánh sáng. Nổi bật trên nền tối là một vòng sáng bí ẩn trong hố Wunda.',
  },
  {
    id: 'titania', name: 'Titania', en: 'Titania', kind: 'Vệ tinh của Sao Thiên Vương', group: 'moon', parent: 'uranus',
    radii: sphere(788.9), mass: 3.4e21, color: '#b0a69c', spin: 'sync', year: 8.70587, temp: '−203 °C', map: 'titania', airless: 0.6, half: true,
    text: 'Vệ tinh lớn nhất của Sao Thiên Vương, rộng gần 1.600 km. Hẻm Messina Chasma dài khoảng 1.500 km cắt ngang bề mặt.',
  },
  {
    id: 'oberon', name: 'Oberon', en: 'Oberon', kind: 'Vệ tinh của Sao Thiên Vương', group: 'moon', parent: 'uranus',
    radii: sphere(761.4), mass: 3.08e21, color: '#a5978b', spin: 'sync', year: 13.46324, temp: '−198 °C', map: 'oberon', airless: 0.6, half: true,
    text: 'Xa nhất trong năm vệ tinh lớn. Đáy một số hố va chạm phủ chất tối màu, và có một ngọn núi cao chừng 11 km nhô lên ở rìa ảnh Voyager 2.',
  },
  {
    id: 'neptune', name: 'Sao Hải Vương', en: 'Neptune', kind: 'Hành tinh băng khổng lồ', group: 'planet', parent: 'sun', eph: 'Neptune',
    radii: [24764, 24764, 24341], mass: 1.02409e26, gravity: 11.15, color: '#8fbbe8', spin: 'iau', rot: 16.11, year: 60189, tilt: 28.32,
    temp: '−201 °C ở mức áp suất 1 bar', air: 'Hydro 80%, heli 19%, metan 1,5%', moons: 16, solarDay: '16 giờ 7 phút',
    map: 'neptune', gas: 0.75, rings: 'neptune', atmo: 'neptune',
    text: 'Gió ở đây đạt 2.100 km/h, mạnh nhất Hệ Mặt Trời. Ảnh Voyager 2 năm 1989 được tăng tương phản nên ta quen nghĩ hành tinh này xanh thẫm. Kết quả xử lí lại công bố năm 2024 cho thấy màu thật là xanh nhạt, gần giống Sao Thiên Vương, và mô hình dùng màu đó.',
  },
  {
    id: 'proteus', name: 'Proteus', en: 'Proteus', kind: 'Vệ tinh của Sao Hải Vương', group: 'moon', parent: 'neptune',
    radii: [218, 208, 201], mass: 4.4e19, color: '#817c77', spin: 'sync', year: 1.12232, temp: '−222 °C', airless: 0.7, lumpy: 0.09, rock: '#6d6863',
    text: 'Một trong những vật thể lớn nhất có hình dạng không tròn: chỉ cần nặng thêm chút nữa, lực hấp dẫn sẽ ép nó thành quả cầu.',
  },
  {
    id: 'triton', name: 'Triton', en: 'Triton', kind: 'Vệ tinh của Sao Hải Vương', group: 'moon', parent: 'neptune',
    radii: sphere(1352.6), mass: 2.139e22, gravity: 0.779, color: '#dfcbc0', spin: 'sync', year: 5.87685, temp: '−235 °C', air: 'Nitơ rất loãng', map: 'triton', airless: 0.4, half: true,
    text: 'Vệ tinh lớn duy nhất bay ngược chiều quay của hành tinh mẹ, chứng tỏ nó từng là một thiên thể Kuiper bị bắt giữ. Triton đang rơi dần vào trong và sẽ vỡ tan sau khoảng 3,6 tỉ năm.',
  },
  {
    id: 'nereid', name: 'Nereid', en: 'Nereid', kind: 'Vệ tinh dị hình của Sao Hải Vương', group: 'moon', parent: 'neptune',
    radii: [178, 172, 165], mass: 2.7e19, color: '#9d9a97', spin: 'free', rot: 11.594, year: 360.13, airless: 0.6, lumpy: 0.08, rock: '#8b8884',
    text: 'Có quỹ đạo dẹt bậc nhất trong các vệ tinh: lúc gần cách Sao Hải Vương 1,4 triệu km, lúc xa tới 9,7 triệu km.',
  },
  {
    id: 'pluto', name: 'Sao Diêm Vương', en: 'Pluto', kind: 'Hành tinh lùn', group: 'dwarf', parent: 'sun', eph: 'Pluto',
    radii: sphere(1188.3), mass: 1.3025e22, gravity: 0.62, color: '#dcbb95', spin: 'iau', rot: -153.293, year: 90560, tilt: 122.53,
    temp: '−226 đến −240 °C', air: 'Nitơ, metan, CO rất loãng', moons: 5, solarDay: '6,4 ngày Trái Đất',
    map: 'pluto', atmo: 'pluto', airless: 0.3,
    text: 'Mảng sáng hình trái tim, Tombaugh Regio, rộng khoảng 1.600 km; nửa trái của nó là một cánh đồng băng nitơ. Diêm Vương và Charon quay quanh một điểm chung nằm ngoài cả hai, luôn hướng cùng một mặt vào nhau.',
    note: 'Phần phía nam chìm trong bóng tối khi New Horizons bay qua năm 2015, nên bề mặt ở đó là minh họa.',
  },
  {
    id: 'charon', name: 'Charon', en: 'Charon', kind: 'Vệ tinh của Sao Diêm Vương', group: 'moon', parent: 'pluto',
    radii: sphere(606), mass: 1.5897e21, gravity: 0.288, color: '#a9a29a', spin: 'sync', year: 6.38722, temp: '−220 °C', map: 'charon', airless: 0.5, half: true,
    text: 'Rộng bằng nửa Diêm Vương nên cặp này hay được gọi là hành tinh lùn đôi. Chỏm đỏ ở cực bắc hình thành từ metan thoát ra từ Diêm Vương rồi bị tia cực tím biến đổi.',
  },
  {
    id: 'styx', name: 'Styx', en: 'Styx', kind: 'Vệ tinh của Sao Diêm Vương', group: 'moon', parent: 'pluto',
    radii: [8, 4.5, 4], mass: 7.5e15, color: '#c8c6c3', spin: 'free', rot: 77.8, year: 20.1619, airless: 0.5, lumpy: 0.12, rock: '#b8b5b1',
    text: 'Vệ tinh nhỏ nhất của Diêm Vương, tìm thấy năm 2012 khi chuẩn bị đường bay cho tàu New Horizons.',
  },
  {
    id: 'nix', name: 'Nix', en: 'Nix', kind: 'Vệ tinh của Sao Diêm Vương', group: 'moon', parent: 'pluto',
    radii: [24.9, 16.6, 15.6], mass: 2.6e16, color: '#d2cec9', spin: 'free', rot: 43.9, year: 24.8547, airless: 0.5, lumpy: 0.08, rock: '#c4bfb9',
    text: 'Phủ băng nước gần như tinh khiết, với một vệt đỏ quanh hố va chạm lớn nhất.',
  },
  {
    id: 'kerberos', name: 'Kerberos', en: 'Kerberos', kind: 'Vệ tinh của Sao Diêm Vương', group: 'moon', parent: 'pluto',
    radii: [9.5, 5, 4.5], mass: 1.6e16, color: '#c0bdb9', spin: 'free', rot: 127.4, year: 32.168, airless: 0.5, lumpy: 0.14, rock: '#aeaaa5',
    text: 'Có hai thùy, dường như là hai vật thể nhỏ chạm nhẹ rồi dính lại.',
  },
  {
    id: 'hydra', name: 'Hydra', en: 'Hydra', kind: 'Vệ tinh của Sao Diêm Vương', group: 'moon', parent: 'pluto',
    radii: [25.5, 18, 15.5], mass: 3e16, color: '#d6d3cf', spin: 'free', rot: 10.31, year: 38.202, airless: 0.5, lumpy: 0.1, rock: '#c9c5c0',
    text: 'Vệ tinh xa nhất của Diêm Vương. Hydra quay rất nhanh, gần 89 vòng trong mỗi lần đi hết quỹ đạo.',
  },
  {
    id: 'ceres', name: 'Ceres', en: 'Ceres', kind: 'Hành tinh lùn', group: 'dwarf', parent: 'sun', table: 'ceres',
    radii: [482.2, 482.1, 445.9], mass: 9.3839e20, gravity: 0.284, color: '#a8a29b', spin: { ra: 291.418, dec: 66.764, w0: 170.65, wd: 952.1532 }, rot: 9.0742, year: 1681.6, tilt: 4,
    temp: 'Trung bình −105 °C', air: 'Vết hơi nước', moons: 0, map: 'ceres', airless: 0.8,
    text: 'Vật thể lớn nhất vành đai tiểu hành tinh, chiếm hơn một phần ba khối lượng cả vành đai. Các đốm trắng trong hố Occator là muối natri cacbonat, còn lại sau khi nước mặn trào lên và bay hơi.',
  },
  {
    id: 'haumea', name: 'Haumea', en: 'Haumea', kind: 'Hành tinh lùn', group: 'dwarf', parent: 'sun', table: 'haumea',
    radii: [1161, 852, 513], mass: 4.006e21, color: '#e4e7e8', spin: 'free', rot: 3.9155, year: 103410,
    temp: 'Dưới −223 °C', moons: 2, airless: 0.4, lumpy: 0.015, rock: '#dcdedd', rings: 'haumea',
    text: 'Quay một vòng chỉ mất 3,9 giờ nên bị kéo dài thành hình quả trứng. Haumea có hai vệ tinh và một vành đai, tìm ra năm 2017 khi nó che khuất một ngôi sao.',
    note: 'Chưa có tàu nào ghé thăm; bề mặt là minh họa theo màu và hình dạng đo được.',
  },
  {
    id: 'makemake', name: 'Makemake', en: 'Makemake', kind: 'Hành tinh lùn', group: 'dwarf', parent: 'sun', table: 'makemake',
    radii: [717, 717, 710], mass: 2.7e21, color: '#dba98d', spin: 'free', rot: 22.8266, year: 111845,
    temp: 'Khoảng −233 °C', moons: 1, airless: 0.4, rock: '#cf9f84',
    text: 'Phủ băng metan ngả đỏ, sáng thứ hai trong vành đai Kuiper sau Diêm Vương. Tên gọi lấy từ vị thần tạo hóa của người đảo Phục Sinh.',
    note: 'Chưa có tàu nào ghé thăm; bề mặt là minh họa theo màu đo được.',
  },
  {
    id: 'eris', name: 'Eris', en: 'Eris', kind: 'Hành tinh lùn', group: 'dwarf', parent: 'sun', table: 'eris',
    radii: sphere(1163), mass: 1.638e22, gravity: 0.82, color: '#edeae3', spin: 'free', rot: 378.9, year: 203830,
    temp: '−217 đến −243 °C', moons: 1, airless: 0.3, rock: '#e6e2da',
    text: 'Nhỏ hơn Diêm Vương một chút nhưng nặng hơn 26%. Việc tìm ra Eris năm 2005 buộc giới thiên văn định nghĩa lại từ "hành tinh", và Diêm Vương trở thành hành tinh lùn.',
    note: 'Chưa có tàu nào ghé thăm; bề mặt là minh họa theo màu đo được.',
  },
  {
    id: 'quaoar', name: 'Quaoar', en: 'Quaoar', kind: 'Thiên thể vành đai Kuiper', group: 'far', parent: 'sun', table: 'quaoar',
    radii: [580, 545, 512], mass: 1.2e21, color: '#c69a80', spin: 'free', rot: 17.68, year: 105500, moons: 1, airless: 0.5, rock: '#b98c72', rings: 'quaoar',
    text: 'Có hai vành đai nằm xa hơn hẳn giới hạn mà lí thuyết cho phép vành đai tồn tại. Vì sao chúng chưa tụ lại thành vệ tinh vẫn là câu hỏi mở.',
    note: 'Bề mặt là minh họa theo màu đo được.',
  },
  {
    id: 'gonggong', name: 'Gonggong', en: 'Gonggong', kind: 'Thiên thể đĩa phân tán', group: 'far', parent: 'sun', table: 'gonggong',
    radii: sphere(615), mass: 1.75e21, color: '#b8694e', spin: 'free', rot: 44.8, year: 202000, moons: 1, airless: 0.5, rock: '#a65c44',
    text: 'Đặt theo tên Cộng Công, thủy thần trong thần thoại Trung Hoa. Một trong những vật thể đỏ nhất ở rìa Hệ Mặt Trời.',
    note: 'Bề mặt là minh họa theo màu đo được.',
  },
  {
    id: 'sedna', name: 'Sedna', en: 'Sedna', kind: 'Thiên thể tách rời', group: 'far', parent: 'sun', table: 'sedna',
    radii: sphere(453), mass: 1e21, color: '#c65f3f', spin: 'free', rot: 10.273, year: 4163000, moons: 0, airless: 0.5, rock: '#b4563a',
    text: 'Mất khoảng 11.400 năm để đi hết một vòng. Sedna đang tiến gần Mặt Trời và tới điểm gần nhất, 76 AU, vào năm 2076. Lần trước nó ở gần như vậy, Trái Đất vừa ra khỏi kỉ băng hà.',
    note: 'Bề mặt là minh họa theo màu đo được. Khối lượng chỉ là ước tính.',
  },
  {
    id: 'vesta', name: 'Vesta', en: 'Vesta', kind: 'Tiểu hành tinh', group: 'asteroid', parent: 'sun', table: 'vesta',
    radii: [286.3, 278.6, 223.2], mass: 2.5903e20, color: '#c9beb0', spin: { ra: 309.031, dec: 42.235, w0: 285.39, wd: 1617.3329428 }, rot: 5.3421, year: 1325.8,
    temp: '−188 đến −18 °C', moons: 0, map: 'vesta', airless: 0.6, lumpy: 0.02,
    text: 'Tiểu hành tinh sáng nhất, đôi khi nhìn được bằng mắt thường. Một cú va chạm lớn ở cực nam đã hất văng 1% thể tích Vesta; một số mảnh vỡ đã rơi xuống Trái Đất thành thiên thạch.',
  },
  {
    id: 'pallas', name: 'Pallas', en: 'Pallas', kind: 'Tiểu hành tinh', group: 'asteroid', parent: 'sun', table: 'pallas',
    radii: [284, 266, 224], mass: 2.04e20, color: '#a5a7a8', spin: 'free', rot: 7.8132, year: 1684.9, moons: 0, airless: 0.7, lumpy: 0.05, rock: '#8f9193',
    text: 'Quỹ đạo nghiêng tới 35° nên thường xuyên lao xuyên qua vành đai với tốc độ cao. Vì vậy bề mặt chi chít hố như quả bóng gôn.',
    note: 'Bề mặt là minh họa.',
  },
  {
    id: 'hygiea', name: 'Hygiea', en: 'Hygiea', kind: 'Tiểu hành tinh', group: 'asteroid', parent: 'sun', table: 'hygiea',
    radii: [225, 215, 212], mass: 8.74e19, color: '#8a8783', spin: 'free', rot: 13.8256, year: 2035, moons: 0, airless: 0.8, lumpy: 0.02, rock: '#74716d',
    text: 'Vật thể lớn thứ tư trong vành đai, tối màu và gần như tròn hoàn hảo. Có thể một ngày nào đó nó sẽ được xếp vào nhóm hành tinh lùn.',
    note: 'Bề mặt là minh họa.',
  },
  {
    id: 'eros', name: 'Eros', en: 'Eros', kind: 'Tiểu hành tinh gần Trái Đất', group: 'asteroid', parent: 'sun', table: 'eros',
    radii: [17.2, 5.6, 5.6], mass: 6.687e15, color: '#c39d79', spin: { ra: 11.35, dec: 17.22, w0: 326.07, wd: 1639.38864745 }, rot: 5.27, year: 643.1, moons: 0, airless: 0.7, lumpy: 0.12, rock: '#a98465',
    text: 'Dài 34 km, hình củ lạc. Năm 2001, tàu NEAR Shoemaker hạ cánh xuống đây, lần đầu tiên con người đáp được lên một tiểu hành tinh.',
    note: 'Hình dạng là mô phỏng gần đúng.',
  },
  {
    id: 'bennu', name: 'Bennu', en: 'Bennu', kind: 'Tiểu hành tinh gần Trái Đất', group: 'asteroid', parent: 'sun', table: 'bennu',
    radii: [0.2825, 0.2675, 0.254], mass: 7.329e10, color: '#77777a', spin: 'free', rot: -4.296, year: 436.65, moons: 0, airless: 0.8, lumpy: 0.08, rock: '#5d5d60',
    text: 'Một đống đá vụn rộng chừng 500 m. Tàu OSIRIS-REx đã lấy mẫu và đưa về Trái Đất tháng 9/2023; trong đó có axit amin và khoáng chất từng ngâm trong nước.',
    note: 'Hình dạng là mô phỏng gần đúng.',
  },
  {
    id: 'halley', name: 'Sao chổi Halley', en: '1P/Halley', kind: 'Sao chổi chu kì ngắn', group: 'comet', parent: 'sun', table: 'halley',
    radii: [7.5, 4, 4], mass: 2.2e14, color: '#a9d2dc', spin: 'free', rot: 52.8, year: 27500, airless: 0.8, lumpy: 0.16, rock: '#3a3733',
    comet: { activity: 1 },
    text: 'Ghé thăm vùng trong Hệ Mặt Trời khoảng 76 năm một lần và đi ngược chiều các hành tinh. Halley qua điểm xa nhất tháng 12/2023 và đang quay lại, dự kiến tới gần Mặt Trời ngày 28/7/2061.',
  },
  {
    id: 'encke', name: 'Sao chổi Encke', en: '2P/Encke', kind: 'Sao chổi chu kì ngắn', group: 'comet', parent: 'sun', table: 'encke',
    radii: [3, 2.3, 2.1], mass: 7e13, color: '#a8d6c9', spin: 'free', rot: 11.1, year: 1204, airless: 0.8, lumpy: 0.16, rock: '#3b3834',
    comet: { activity: 0.45, dust: 0.3 },
    text: 'Một vòng quanh Mặt Trời chỉ mất 3,3 năm, ngắn nhất trong các sao chổi sáng. Bụi nó để lại tạo nên mưa sao băng Taurids mỗi mùa thu. Encke qua điểm gần Mặt Trời vào tháng 2/2027.',
  },
  {
    id: 'cg67p', name: 'Sao chổi 67P', en: '67P/Churyumov–Gerasimenko', kind: 'Sao chổi chu kì ngắn', group: 'comet', parent: 'sun', table: 'cg67p',
    radii: [2.4, 1.6, 1.4], mass: 9.982e12, color: '#c3cdd6', spin: 'free', rot: 12.4, year: 2352, airless: 0.8, lumpy: 0.24, rock: '#3e3a36',
    comet: { activity: 0.4 },
    text: 'Tàu Rosetta bay theo sao chổi này hai năm và thả robot Philae xuống bề mặt tháng 11/2014, cú hạ cánh đầu tiên lên một sao chổi. Hạt nhân có hai thùy, trông như con vịt cao su.',
  },
  {
    id: 'halebopp', name: 'Sao chổi Hale–Bopp', en: 'C/1995 O1', kind: 'Sao chổi chu kì dài', group: 'comet', parent: 'sun', table: 'halebopp',
    radii: [32, 29, 28], mass: 1.3e16, color: '#b9d3ea', spin: 'free', rot: 11.35, year: 880000, airless: 0.8, lumpy: 0.12, rock: '#3a3835',
    comet: { activity: 1.7, dust: 1.5 },
    text: 'Nhìn được bằng mắt thường suốt 18 tháng, lâu kỉ lục. Hạt nhân rộng khoảng 60 km, lớn hơn Halley nhiều lần. Chọn ngày 1/4/1997 để thấy nó lúc rực rỡ nhất.',
  },
];

export const REGIONS = [
  {
    id: 'zodiacal', name: 'Mây bụi hoàng đạo', en: 'Zodiacal dust cloud', kind: 'Đám mây bụi', color: '#d9c49a', layer: 'dust', fit: 2.7, pitch: 0.2,
    facts: [['Phạm vi', 'từ sát Mặt Trời tới quỹ đạo Sao Mộc'], ['Kích thước hạt', '1 đến 100 micromet'], ['Mật độ', 'vài hạt trong mỗi km³ gần Trái Đất'], ['Nguồn gốc', 'sao chổi tan rã và tiểu hành tinh va chạm']],
    text: 'Một đám mây hình thấu kính gồm bụi mịn, dày nhất ở mặt phẳng hoàng đạo. Trước bình minh hoặc sau hoàng hôn ở nơi thật tối, ta thấy nó thành cột sáng mờ gọi là ánh sáng hoàng đạo.',
    note: 'Độ sáng đã được tăng lên nhiều lần để nhìn thấy được.',
  },
  {
    id: 'belt', name: 'Vành đai tiểu hành tinh', en: 'Main asteroid belt', kind: 'Vành đai đá', color: '#c4ae8d', layer: 'asteroids', fit: 3.7, pitch: 0.62,
    facts: [['Khoảng cách', '2,1 đến 3,3 AU'], ['Trong mô hình', (n) => `${n(0)} tiểu hành tinh có thật`], ['Tổng khối lượng', 'khoảng 3% Mặt Trăng'], ['Vật thể rộng hơn 1 km', 'khoảng 1 đến 2 triệu']],
    text: 'Mỗi chấm là một tiểu hành tinh có thật, đặt đúng vị trí theo quỹ đạo của JPL. Bấm vào từng chấm để xem tên. Trông dày đặc nhưng khoảng cách trung bình giữa hai vật thể lớn tới gần một triệu km, nên tàu vũ trụ bay xuyên qua rất an toàn.',
  },
  {
    id: 'trojans', name: 'Tiểu hành tinh Troia', en: 'Jupiter trojans', kind: 'Hai đám tiểu hành tinh', color: '#b58d72', layer: 'asteroids', fit: 6.3, pitch: 1.0,
    facts: [['Khoảng cách', 'khoảng 5,2 AU'], ['Trong mô hình', (n) => `${n(2)} vật thể có thật`], ['Vị trí', '60° phía trước và phía sau Sao Mộc'], ['Tàu thăm dò', 'Lucy, đến nơi từ tháng 8/2027']],
    text: 'Hai đám tiểu hành tinh bị giữ tại điểm Lagrange L4 và L5 của Sao Mộc, nơi lực hấp dẫn của Mặt Trời và hành tinh cân bằng. Hãy cho thời gian chạy: chúng luôn đi trước và theo sau Sao Mộc.',
  },
  {
    id: 'kuiper', name: 'Vành đai Kuiper', en: 'Kuiper belt', kind: 'Vành đai băng', color: '#9fb6cc', layer: 'kuiper', fit: 60, pitch: 0.55,
    facts: [['Khoảng cách', '30 đến 55 AU, đĩa phân tán vươn xa hơn 100 AU'], ['Trong mô hình', (n) => `${n(4)} thiên thể có thật`], ['Vật thể rộng hơn 100 km', 'hơn 100.000'], ['Thành phần', 'băng nước, metan, amoniac và đá']],
    text: 'Phần vật liệu băng giá còn sót lại từ thuở Hệ Mặt Trời hình thành, là quê hương của Diêm Vương và nhiều sao chổi. Các khoảng trống trong mô hình là hướng mà kính thiên văn ít khảo sát, không phải do thiếu vật thể.',
  },
  {
    id: 'oort', name: 'Đám mây Oort', en: 'Oort cloud', kind: 'Lớp vỏ sao chổi (giả thuyết)', color: '#a9b9d6', layer: 'oort', fit: 105000, pitch: 0.35,
    facts: [['Khoảng cách', '2.000 đến 100.000 AU'], ['Số lượng', 'có thể hàng nghìn tỉ vật thể'], ['Ánh sáng đi từ Mặt Trời', 'tới rìa ngoài mất hơn 1,5 năm'], ['Voyager 1', 'cần khoảng 300 năm nữa mới tới mép trong']],
    text: 'Lớp vỏ hình cầu gồm các hạt nhân sao chổi, bao quanh toàn bộ Hệ Mặt Trời và vươn xa hơn một phần ba quãng đường tới ngôi sao gần nhất. Chưa ai nhìn thấy trực tiếp; ta suy ra nó từ quỹ đạo của các sao chổi chu kì dài.',
    note: 'Các điểm được tạo ngẫu nhiên theo mô hình phân bố, không phải vật thể đã quan sát.',
  },
];

export const regionById = new Map(REGIONS.map((r) => [r.id, r]));
