import type { Adjustment, Config, Driver, PassTx } from "./types.ts";

export const DEFAULT_CONFIG: Config = {
  groupName: "Nhóm Xe Ghép Sài Gòn - Miền Tây",
  refValue: 80000,
  buyValue: 85000,
  quickPoints: [0.5, 1, 1.5, 2],
  memberTypes: ["Chính thức", "Thử việc", "VIP"],
  vehicleTypes: ["Sedan", "SUV", "MPV", "Limousine"],
  vehicleColors: ["Trắng", "Đen", "Bạc", "Xám", "Đỏ", "Xanh"],
  seatOptions: ["4", "7", "9", "16"],
  statuses: ["Đang hoạt động", "Tạm nghỉ", "Ngưng hoạt động"],
  reasons: ["Nạp điểm", "Thưởng", "Phạt", "Điều chỉnh sai sót", "Điểm đầu kỳ", "Khác"],
  activeStatus: "Đang hoạt động",
};

const NAMES = [
  ["Nguyễn Văn Hùng", "Hùng Sedan"],
  ["Trần Minh Tuấn", "Tuấn Limo"],
  ["Lê Quốc Bảo", "Bảo Xe Ghép"],
  ["Phạm Thanh Sơn", "Sơn Miền Tây"],
  ["Hoàng Đức Anh", "Đức Anh 7 chỗ"],
  ["Võ Hoài Nam", "Nam Cần Thơ"],
  ["Đặng Văn Khoa", "Khoa Vios"],
  ["Bùi Tiến Dũng", "Dũng Innova"],
  ["Ngô Thanh Tùng", "Tùng Xpander"],
  ["Dương Hữu Phước", "Phước Sài Gòn"],
  ["Lý Gia Huy", "Huy Carnival"],
  ["Đỗ Văn Lâm", "Lâm Accent"],
  ["Huỳnh Công Danh", "Danh Fortuner"],
  ["Phan Thế Vinh", "Vinh Tiền Giang"],
  ["Trương Minh Khang", "Khang Solati"],
  ["Mai Xuân Trường", "Trường Vĩnh Long"],
  ["Lương Quang Hải", "Hải Sedan"],
  ["Tạ Ngọc Long", "Long Ertiga"],
  ["Châu Thanh Bình", "Bình Bến Tre"],
  ["Vũ Đình Phong", "Phong Xe Nhà"],
];
const PLATE_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const STREETS = ["Q.1", "Q.7", "Q. Bình Tân", "TP. Thủ Đức", "Q. Gò Vấp", "Cần Thơ", "Mỹ Tho", "Bến Tre"];

export const MOCK_DRIVERS: Driver[] = NAMES.map(([fullName, zaloName], i) => ({
  id: `d${i + 1}`,
  code: `TX${String(i + 1).padStart(3, "0")}`,
  joinDate: `202${4 + (i % 3)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
  zaloName,
  fullName,
  birthYear: String(1975 + ((i * 3) % 25)),
  phone: `09${String(10000000 + i * 3719283).slice(0, 8)}`,
  vehicleType: DEFAULT_CONFIG.vehicleTypes[i % 4],
  vehicleColor: DEFAULT_CONFIG.vehicleColors[i % 6],
  seats: DEFAULT_CONFIG.seatOptions[i % 4],
  plate: `${51 + (i % 4)}${PLATE_LETTERS[i % 8]}-${String(100 + i * 37).slice(0, 3)}.${String(10 + i * 3).padStart(2, "0")}`,
  address: STREETS[i % STREETS.length],
  memberType: DEFAULT_CONFIG.memberTypes[i % 3],
  status: i === 6 || i === 15 ? "Tạm nghỉ" : i === 19 ? "Ngưng hoạt động" : "Đang hoạt động",
  note: i % 5 === 0 ? "Chạy tuyến Sài Gòn - Cần Thơ" : "",
}));

const POINTS = [0.5, 1, 1.5, 2, 1, 0.5, 3];
const CONTENTS = [
  "Pass chuyến Sài Gòn - Cần Thơ 7h",
  "Pass khách sân bay",
  "Pass chuyến Mỹ Tho 14h",
  "Pass khách đi Bến Tre",
  "Pass chuyến Vĩnh Long tối",
  "Pass khách ghép 2 người",
];

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export const MOCK_PASSES: PassTx[] = Array.from({ length: 50 }, (_, i) => {
  const passer = (i * 7) % 20;
  let receiver = (i * 11 + 3) % 20;
  if (receiver === passer) receiver = (receiver + 1) % 20;
  return {
    id: `p${i + 1}`,
    date: daysAgo(Math.floor(i * 0.8)),
    passerId: `d${passer + 1}`,
    receiverId: `d${receiver + 1}`,
    points: POINTS[i % POINTS.length],
    content: CONTENTS[i % CONTENTS.length],
    cancelled: i === 13 || i === 37,
  };
});

export const MOCK_ADJUSTMENTS: Adjustment[] = [
  { driverId: "d1", direction: "add", points: 5, reason: "Nạp điểm", note: "Nạp 425.000đ" },
  { driverId: "d2", direction: "add", points: 10, reason: "Điểm đầu kỳ", note: "" },
  { driverId: "d3", direction: "sub", points: 1, reason: "Phạt", note: "Bỏ chuyến không báo" },
  { driverId: "d4", direction: "add", points: 2, reason: "Thưởng", note: "Chạy đủ 20 chuyến" },
  { driverId: "d5", direction: "add", points: 3, reason: "Nạp điểm", note: "Nạp 255.000đ" },
  { driverId: "d8", direction: "sub", points: 0.5, reason: "Điều chỉnh sai sót", note: "Nhập nhầm chuyến" },
  { driverId: "d9", direction: "add", points: 4, reason: "Nạp điểm", note: "Nạp 340.000đ" },
  { driverId: "d12", direction: "sub", points: 2, reason: "Phạt", note: "Khách phản ánh" },
].map((a, i) => ({ ...a, id: `a${i + 1}`, date: daysAgo(i * 2) }) as Adjustment);
