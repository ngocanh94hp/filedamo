import { useRef, useState } from "react";
import { useDataMutation as useMutation, useDataQuery as useQuery } from "@/lib/data-api";
import { CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { api } from "@/lib/data-api";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar.tsx";

const OTHER = "__other__";
const MAX_IMAGE = 5 * 1024 * 1024;
const PHONE_RE = /^(\+?84|0)[35789]\d{8}$/;
const PLATE_RE = /^\d{2}[A-Z]{1,2}\d?\d{4,5}$/;

type Choice = { sel: string; custom: string };
type Errors = Partial<
  Record<
    | "fullName"
    | "zaloName"
    | "birthYear"
    | "address"
    | "phone"
    | "vehicleType"
    | "vehicleColor"
    | "seats"
    | "plate"
    | "consent"
    | "avatar",
    string
  >
>;

const choiceValue = (c: Choice) => (c.sel === OTHER ? c.custom.trim() : c.sel);

function ChoiceField({
  label,
  options,
  value,
  onChange,
  error,
  placeholder,
  numeric,
}: {
  label: string;
  options: string[];
  value: Choice;
  onChange: (c: Choice) => void;
  error?: string;
  placeholder: string;
  numeric?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label} <span className="text-destructive">*</span>
      </Label>
      <Select
        value={value.sel || undefined}
        onValueChange={(v) =>
          onChange({ sel: v, custom: v === OTHER ? value.custom : "" })
        }
      >
        <SelectTrigger className="w-full" aria-invalid={!!error}>
          <SelectValue placeholder="Chọn..." />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
          <SelectSeparator />
          <SelectItem value={OTHER}>+ Khác</SelectItem>
        </SelectContent>
      </Select>
      {value.sel === OTHER && (
        <Input
          autoFocus
          type={numeric ? "number" : "text"}
          min={numeric ? 1 : undefined}
          placeholder={placeholder}
          value={value.custom}
          onChange={(e) => onChange({ ...value, custom: e.target.value })}
        />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function DriverRegisterPage() {
  const opts = useQuery(api.publicRegistration.options, {});
  const submit = useMutation(api.publicRegistration.submit);

  const [fullName, setFullName] = useState("");
  const [zaloName, setZaloName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [address, setAddress] = useState("");
  const [plate, setPlate] = useState("");
  const [type, setType] = useState<Choice>({ sel: "", custom: "" });
  const [color, setColor] = useState<Choice>({ sel: "", custom: "" });
  const [seats, setSeats] = useState<Choice>({ sel: "", custom: "" });
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // ô bẫy bot
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false);
  const lock = useRef(false); // chặn bấm liên tục

  const pickFile = (f?: File) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > MAX_IMAGE) {
      setErrors((e) => ({
        ...e,
        avatar: "Ảnh phải là JPG, PNG hoặc WebP và không quá 5MB",
      }));
      return;
    }
    setErrors((e) => ({ ...e, avatar: undefined }));
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!fullName.trim()) e.fullName = "Vui lòng nhập họ và tên";
    if (!zaloName.trim()) e.zaloName = "Vui lòng nhập tên Zalo";
    const year = new Date().getFullYear();
    const by = Number(birthYear);
    if (!/^\d{4}$/.test(birthYear) || by > year - 18 || by < year - 80)
      e.birthYear = `Năm sinh không hợp lệ (từ ${year - 80} đến ${year - 18}), ví dụ 1995`;
    if (!address.trim()) e.address = "Vui lòng nhập địa chỉ";
    if (!PHONE_RE.test(phone.replace(/[\s.-]/g, "")))
      e.phone = "Số điện thoại không hợp lệ (ví dụ 0901234567)";
    if (!choiceValue(type)) e.vehicleType = "Vui lòng chọn hoặc nhập loại xe";
    if (!choiceValue(color)) e.vehicleColor = "Vui lòng chọn hoặc nhập màu xe";
    const s = choiceValue(seats);
    if (!/^[1-9][0-9]{0,2}$/.test(s))
      e.seats = "Vui lòng chọn hoặc nhập số chỗ (số nguyên)";
    if (!PLATE_RE.test(plate.toUpperCase().replace(/[^A-Z0-9]/g, "")))
      e.plate = "Biển số không hợp lệ (ví dụ 51A-123.45)";
    if (!consent) e.consent = "Vui lòng đồng ý để tiếp tục";
    return e;
  };

  const send = async () => {
    if (lock.current) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    lock.current = true;
    setSending(true);
    setServerError("");
    try {
      let avatarPath: string | undefined;
      if (file) {
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        avatarPath = `requests/${crypto.randomUUID()}.${ext}`;
        const uploaded = await supabase.storage.from('registration-avatars').upload(avatarPath, file, {upsert:false, contentType:file.type});
        if (uploaded.error) throw uploaded.error;
      }
      const r = await submit({
        fullName,
        zaloName,
        phone,
        plate,
        birthYear,
        address,
        vehicleType: choiceValue(type),
        vehicleColor: choiceValue(color),
        seats: choiceValue(seats),
        avatarPath,
        consent,
        website,
      });
      // Mọi đăng ký (SĐT mới hay cũ) có cùng phản hồi, không tiết lộ hồ sơ cũ
      if (r.result === "created") setDone(true);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Không gửi được đăng ký, vui lòng thử lại",
      );
      lock.current = false;
    } finally {
      setSending(false);
    }
  };

  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    key: keyof Errors,
    ph: string,
    type = "text",
  ) => (
    <div className="space-y-1.5">
      <Label>
        {label} <span className="text-destructive">*</span>
      </Label>
      <Input
        type={type}
        placeholder={ph}
        value={value}
        aria-invalid={!!errors[key]}
        onChange={(e) => set(e.target.value)}
      />
      {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="bg-primary px-4 pb-8 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15">
            <UserPlus className="size-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight">
              ĐĂNG KÝ THÀNH VIÊN – NHÓM PASS TÀI XẾ
            </h1>
            <p className="truncate text-sm opacity-80">{opts?.groupName}</p>
          </div>
        </div>
      </header>
      <main className="mx-auto -mt-4 max-w-xl space-y-4 px-4 pb-10">
        {done ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <CheckCircle2 className="size-14 text-emerald-600" />
              <h2 className="text-xl font-bold">Đã gửi đăng ký</h2>
              <p className="text-muted-foreground">
                Thông tin của bạn đã được gửi đến Ban quản trị. Vui lòng chờ xét
                duyệt.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Thông tin cá nhân</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Ảnh đại diện</Label>
                  <div className="flex items-center gap-3">
                    <Avatar className="size-16">
                      {preview && (
                        <AvatarImage src={preview} className="object-cover" />
                      )}
                      <AvatarFallback>
                        <UserPlus className="size-6 text-muted-foreground" />
                      </AvatarFallback>
                    </Avatar>
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => pickFile(e.target.files?.[0])}
                    />
                  </div>
                  {errors.avatar && (
                    <p className="text-xs text-destructive">{errors.avatar}</p>
                  )}
                </div>
                {field(
                  "Họ và tên",
                  fullName,
                  setFullName,
                  "fullName",
                  "Nguyễn Văn A",
                )}
                {field(
                  "Tên hiển thị Zalo",
                  zaloName,
                  setZaloName,
                  "zaloName",
                  "Hùng Sedan",
                )}
                {field(
                  "Năm sinh",
                  birthYear,
                  setBirthYear,
                  "birthYear",
                  "1995",
                  "number",
                )}
                {field(
                  "Địa chỉ",
                  address,
                  setAddress,
                  "address",
                  "Phường Cầu Giấy, Hà Nội",
                )}
                {field(
                  "Số điện thoại",
                  phone,
                  setPhone,
                  "phone",
                  "0901234567",
                  "tel",
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Thông tin phương tiện
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <ChoiceField
                  label="Loại xe"
                  options={opts?.vehicleTypes ?? []}
                  value={type}
                  onChange={setType}
                  error={errors.vehicleType}
                  placeholder="Nhập loại xe, ví dụ Limousine"
                />
                <ChoiceField
                  label="Màu xe"
                  options={opts?.vehicleColors ?? []}
                  value={color}
                  onChange={setColor}
                  error={errors.vehicleColor}
                  placeholder="Nhập màu xe, ví dụ Xanh rêu"
                />
                <ChoiceField
                  label="Số chỗ"
                  options={opts?.seatOptions ?? []}
                  value={seats}
                  onChange={setSeats}
                  error={errors.seats}
                  placeholder="Nhập số chỗ, ví dụ 9"
                  numeric
                />
                {field(
                  "Biển kiểm soát",
                  plate,
                  (v) => setPlate(v.toUpperCase()),
                  "plate",
                  "51A-123.45",
                )}
              </CardContent>
            </Card>
            {/* Ô bẫy bot: ẩn với người dùng */}
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
            <Card>
              <CardContent className="space-y-3">
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <Checkbox
                    checked={consent}
                    onCheckedChange={(c) => setConsent(c === true)}
                    className="mt-0.5"
                  />
                  <span>
                    Tôi đồng ý cung cấp thông tin trên để Ban quản trị quản lý
                    thành viên.
                  </span>
                </label>
                {errors.consent && (
                  <p className="text-xs text-destructive">{errors.consent}</p>
                )}
                {serverError && (
                  <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
                    {serverError}
                  </p>
                )}
                <Button
                  className="w-full"
                  size="lg"
                  disabled={sending || !opts}
                  onClick={send}
                >
                  {sending && <Loader2 className="size-4 animate-spin" />}
                  GỬI ĐĂNG KÝ
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
