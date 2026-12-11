export type Driver = {
  id: string;
  code: string;
  avatar?: string; // URL ảnh để hiển thị
  avatarStorageId?: string; // tham chiếu ảnh trong kho lưu trữ
  joinDate: string; // YYYY-MM-DD
  zaloName: string;
  fullName: string;
  birthYear: string;
  phone: string;
  vehicleType: string;
  vehicleColor: string;
  seats: string;
  plate: string;
  address: string;
  memberType: string;
  status: string;
  note: string;
};

export type PassTx = {
  id: string;
  date: string; // YYYY-MM-DD
  passerId: string;
  receiverId: string;
  points: number;
  content: string;
  cancelled: boolean;
};

export type Adjustment = {
  id: string;
  date: string;
  driverId: string;
  direction: "add" | "sub";
  points: number;
  reason: string;
  note: string;
  // Dòng sinh ra từ giao dịch san điểm (liên kết hai phía); cancelled = đã hủy, không tính vào số dư
  transferId?: string;
  cancelled?: boolean;
};

export type Transfer = {
  id: string;
  code: string;
  date: string;
  fromId: string;
  toId: string;
  points: number;
  content: string;
  cancelled: boolean;
  createdAt: string;
  createdByName: string;
  cancelReason?: string;
  cancelledAt?: string;
  cancelledByName?: string;
};

export type Config = {
  groupName: string;
  logo?: string;
  refValue: number;
  buyValue: number;
  quickPoints: number[];
  memberTypes: string[];
  vehicleTypes: string[];
  vehicleColors: string[];
  seatOptions: string[];
  statuses: string[];
  reasons: string[];
  activeStatus: string;
  hiddenMemberTypes?: string[];
};
