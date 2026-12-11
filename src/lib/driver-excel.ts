import ExcelJS from "exceljs";
import { norm } from "./text.ts";
import type { Config, Driver } from "./types.ts";

export const SHEET_NAME = "Danh sách tài xế";
const GUIDE_SHEET = "Hướng dẫn";

type Col = { header: string; key: keyof Omit<Driver, "id" | "avatar" | "avatarStorageId">; width: number; text?: boolean };

// Thứ tự cột của file mẫu; Import đọc theo tiêu đề cột nên khớp 100%
export const COLUMNS: Col[] = [
  { header: "Mã tài xế", key: "code", width: 14, text: true },
  { header: "Ngày tham gia", key: "joinDate", width: 16 },
  { header: "Loại thành viên", key: "memberType", width: 18 },
  { header: "Tên Zalo", key: "zaloName", width: 22 },
  { header: "Họ tên", key: "fullName", width: 24 },
  { header: "Năm sinh", key: "birthYear", width: 12, text: true },
  { header: "SĐT", key: "phone", width: 16, text: true },
  { header: "Loại xe", key: "vehicleType", width: 16 },
  { header: "Màu xe", key: "vehicleColor", width: 12 },
  { header: "Số chỗ", key: "seats", width: 10, text: true },
  { header: "Biển số xe", key: "plate", width: 16, text: true },
  { header: "Địa chỉ", key: "address", width: 28 },
  { header: "Trạng thái", key: "status", width: 18 },
  { header: "Ghi chú", key: "note", width: 28 },
];

const DATE_FORMAT = "dd/mm/yyyy";
const PRE_FORMATTED_ROWS = 500;

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  row.alignment = { vertical: "middle" };
  row.height = 22;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };
}

async function download(wb: ExcelJS.Workbook, filename: string) {
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const GUIDE: [string, string, string][] = [
  ["Mã tài xế", "Bắt buộc, không được trùng", "TX001"],
  ["Ngày tham gia", "Ngày/tháng/năm. Bỏ trống thì lấy ngày hôm nay", "30/09/2026"],
  ["Loại thành viên", "Có thể dùng giá trị trong Cấu hình hoặc giá trị mới (tự thêm vào Cấu hình)", "Thành viên"],
  ["Tên Zalo", "Tên hiển thị trên Zalo", "Hùng Hào Hoa"],
  ["Họ tên", "Họ tên thật của tài xế", "Trần Mạnh Hùng"],
  ["Năm sinh", "4 chữ số", "1990"],
  ["SĐT", "Giữ nguyên số 0 đầu (cột đã để dạng văn bản)", "0878877333"],
  ["Loại xe", "Ví dụ Limogreen, VF8, Accent. Giá trị mới sẽ tự thêm vào Cấu hình", "Limogreen"],
  ["Màu xe", "Ví dụ Đen, Trắng, Xám", "Đen"],
  ["Số chỗ", "Số nguyên dương", "7"],
  ["Biển số xe", "Nhập dạng văn bản", "35H-154.05"],
  ["Địa chỉ", "Không bắt buộc", "Phủ Lý"],
  ["Trạng thái", "Theo các trạng thái hệ thống đang hỗ trợ (xem bên dưới)", "Đang hoạt động"],
  ["Ghi chú", "Không bắt buộc", ""],
];

export async function downloadTemplate(config: Config) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET_NAME);
  ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(ws);
  // Định dạng sẵn các dòng trống: cột số/biển số là văn bản, ngày là ngày
  COLUMNS.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    for (let r = 2; r <= PRE_FORMATTED_ROWS; r++) {
      const cell = ws.getCell(r, i + 1);
      cell.numFmt = c.text ? "@" : c.key === "joinDate" ? DATE_FORMAT : "General";
    }
    col.alignment = { vertical: "middle" };
  });

  const guide = wb.addWorksheet(GUIDE_SHEET);
  guide.columns = [{ width: 20 }, { width: 62 }, { width: 22 }];
  guide.addRow(["HƯỚNG DẪN IMPORT DANH SÁCH TÀI XẾ"]).font = { bold: true, size: 14 };
  guide.addRow(["Điền dữ liệu vào sheet \"" + SHEET_NAME + "\" (bắt đầu từ dòng 2). Không sửa tên các cột. Không import ảnh; ảnh thêm riêng trong hồ sơ tài xế."]);
  guide.addRow([]);
  const head = guide.addRow(["Cột", "Quy định", "Ví dụ"]);
  head.font = { bold: true };
  GUIDE.forEach((g) => guide.addRow(g));
  guide.addRow([]);
  guide.addRow(["DỮ LIỆU MẪU - KHÔNG COPY NGUYÊN VÀO SHEET CHÍNH"]).font = { bold: true, color: { argb: "FFB91C1C" } };
  const sample = guide.addRow(COLUMNS.map((c) => c.header));
  sample.font = { bold: true };
  guide.addRow(["TX001", "30/09/2026", "Thành viên", "Hùng Hào Hoa", "Trần Mạnh Hùng", "1990", "0878877333", "Limogreen", "Đen", "7", "35H-154.05", "Phủ Lý", config.activeStatus, ""]);
  guide.addRow(["TX002", "01/10/2026", "Thành viên", "Nam Cần Thơ", "Võ Hoài Nam", "1988", "0901234567", "VF8", "Trắng", "5", "65A-123.45", "Cần Thơ", config.activeStatus, ""]);
  guide.addRow([]);
  guide.addRow(["Trạng thái hợp lệ:", config.statuses.join(", ")]);
  guide.eachRow((row) => {
    row.alignment = { wrapText: true, vertical: "top" };
  });
  await download(wb, "mau-import-tai-xe.xlsx");
}

// --- Đọc và kiểm tra file ---

export type ImportRow = {
  line: number; // số dòng trong Excel
  data: Omit<Driver, "id">;
  errors: string[];
};

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("result" in v) return String(v.result ?? "").trim();
    if ("text" in v) return String(v.text).trim();
  }
  return String(v).trim();
}

// Chấp nhận dd/mm/yyyy, yyyy-mm-dd hoặc ô ngày của Excel
function parseDate(cell: ExcelJS.Cell): string | null {
  if (cell.value instanceof Date) return cell.value.toISOString().slice(0, 10);
  const s = cellText(cell);
  if (!s) return "";
  const vn = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parts = vn ? [vn[3], vn[2], vn[1]] : iso ? [iso[1], iso[2], iso[3]] : null;
  if (!parts) return null;
  const [y, m, d] = parts.map((p) => p ?? "");
  const date = new Date(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(d) ? null : date.toISOString().slice(0, 10);
}

export async function parseDriverFile(
  file: File,
  config: Config,
  existingCodes: Set<string>,
  today: string,
): Promise<ImportRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet(SHEET_NAME) ?? wb.worksheets[0];
  if (!ws) throw new Error("empty");
  const headers = new Map<string, number>();
  ws.getRow(1).eachCell((cell, i) => headers.set(norm(cellText(cell)), i));
  // Chấp nhận cả tên cột cũ "Số điện thoại"
  const colOf = (h: string) => headers.get(norm(h)) ?? (h === "SĐT" ? headers.get(norm("Số điện thoại")) : undefined);
  if (!colOf("Mã tài xế")) throw new Error("header");

  const seen = new Map<string, number>();
  const out: ImportRow[] = [];
  const yearNow = Number(today.slice(0, 4));
  ws.eachRow((row, line) => {
    if (line === 1) return;
    const get = (h: string) => {
      const c = colOf(h);
      return c ? cellText(row.getCell(c)) : "";
    };
    const values = COLUMNS.map((c) => get(c.header));
    if (values.every((v) => !v)) return; // dòng trống hoàn toàn
    const errors: string[] = [];
    const code = get("Mã tài xế");
    const dateCol = colOf("Ngày tham gia");
    const joinDate = dateCol ? parseDate(row.getCell(dateCol)) : "";
    const birthYear = get("Năm sinh");
    const seats = get("Số chỗ");
    const statusRaw = get("Trạng thái");
    const status = statusRaw ? config.statuses.find((s) => norm(s) === norm(statusRaw)) : config.activeStatus;

    if (!code) errors.push("Thiếu mã tài xế");
    else if (seen.has(norm(code))) errors.push(`Trùng mã với dòng ${seen.get(norm(code))} trong file`);
    else if (existingCodes.has(norm(code))) errors.push("Mã đã tồn tại trong hệ thống");
    if (code && !seen.has(norm(code))) seen.set(norm(code), line);
    if (joinDate === null) errors.push("Ngày tham gia không hợp lệ (dd/mm/yyyy)");
    if (birthYear && !(/^\d{4}$/.test(birthYear) && +birthYear >= 1900 && +birthYear <= yearNow)) errors.push("Năm sinh không hợp lệ");
    if (seats && !/^[1-9]\d*$/.test(seats)) errors.push("Số chỗ không hợp lệ");
    if (!status) errors.push(`Trạng thái không hợp lệ: ${statusRaw}`);
    if (!get("Tên Zalo") && !get("Họ tên")) errors.push("Thiếu tên Zalo hoặc họ tên");

    out.push({
      line,
      errors,
      data: {
        code,
        joinDate: joinDate || today,
        memberType: get("Loại thành viên") || config.memberTypes[0] || "",
        zaloName: get("Tên Zalo"),
        fullName: get("Họ tên"),
        birthYear,
        phone: get("SĐT"),
        vehicleType: get("Loại xe"),
        vehicleColor: get("Màu xe"),
        seats,
        plate: get("Biển số xe"),
        address: get("Địa chỉ"),
        status: status ?? statusRaw,
        note: get("Ghi chú"),
      },
    });
  });
  return out;
}
