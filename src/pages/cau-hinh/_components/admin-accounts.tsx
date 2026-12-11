import { useState } from "react";
import { useDataMutation as useMutation, useDataQuery as useQuery } from "@/lib/data-api";
import { format } from "date-fns";
import { Crown, Lock, LockOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/data-api";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import ConfirmDialog, { type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import type { Id } from "@/lib/ids";

const fmt = (iso: string | null) => (iso ? format(new Date(iso), "dd/MM/yyyy HH:mm") : "Chưa đăng nhập");

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Có lỗi xảy ra";
}

type Dlg =
  | { kind: "invite" }
  | { kind: "rename"; id: Id<"admins">; name: string }
  | { kind: "editInvite"; id: Id<"admin_invites">; name: string; login: string; isSuper: boolean }
  | null;


export default function AdminAccounts() {
  const data = useQuery(api.admin.listAdmins, {});
  const invite = useMutation(api.admin.inviteAdmin);
  const revoke = useMutation(api.admin.revokeInvite);
  const setLocked = useMutation(api.admin.setLocked);
  const rename = useMutation(api.admin.renameAdmin);
  const updateInvite = useMutation(api.admin.updateInvite);
  const deleteAdmin = useMutation(api.admin.deleteAdmin);
  const setRole = useMutation(api.admin.setRole);
  const [makeSuper, setMakeSuper] = useState(false);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  // Mọi thay đổi quyền/tài khoản đều qua hộp thoại xác nhận
  const ask = (req: Omit<ConfirmRequest, "onConfirm">, fn: () => Promise<unknown>, ok: string) =>
    setConfirm({
      ...req,
      onConfirm: async () => {
        await run(fn, ok);
        setConfirm(null);
      },
    });

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      setDlg(null);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const openInvite = () => {
    setName("");
    setEmail("");
    setMakeSuper(false);
    setDlg({ kind: "invite" });
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Tài khoản quản trị</CardTitle>
        {data?.iAmSuper && (
          <Button size="sm" onClick={openInvite}>
            <Plus className="size-4" /> Thêm Admin
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {data === undefined && <Skeleton className="h-16 w-full" />}
        {data?.admins.map((a) => (
          <div key={a._id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {a.name || "(chưa đặt tên)"} {a._id === data.meId && <span className="text-muted-foreground">(bạn)</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{a.email}</p>
              <p className="text-xs text-muted-foreground">
                Tạo: {fmt(a.addedAt)} · Đăng nhập gần nhất: {fmt(a.lastLoginAt)}
              </p>
            </div>
            {a.isSuper && <Badge variant="secondary" className="gap-1"><Crown className="size-3" /> Super Admin</Badge>}
            <Badge variant={a.locked ? "secondary" : "default"}>{a.locked ? "Đã khóa" : "Hoạt động"}</Badge>
            {(data.iAmSuper || a._id === data.meId) && (
              <Button size="icon" variant="ghost" title="Sửa thông tin" onClick={() => { setName(a.name); setDlg({ kind: "rename", id: a._id, name: a.name }); }}>
                <Pencil className="size-4" />
              </Button>
            )}
            {data.iAmSuper && !a.locked && (
              <Button
                size="icon"
                variant="ghost"
                title={a.isSuper ? "Hạ xuống Admin thường" : "Cấp quyền Super Admin"}
                onClick={() =>
                  ask(
                    {
                      title: a.isSuper ? "Hạ quyền Super Admin?" : "Cấp quyền Super Admin?",
                      description: `${a.name || a.email}: ${a.isSuper ? "sẽ không còn tạo, khóa Admin khác được nữa." : "sẽ có thể tạo, khóa Admin khác và cấp quyền."}`,
                      destructive: a.isSuper,
                    },
                    () => setRole({ adminId: a._id, isSuper: !a.isSuper }),
                    "Đã đổi quyền",
                  )
                }
              >
                <Crown className="size-4" />
              </Button>
            )}
            {data.iAmSuper && (
            <Button
              size="icon"
              variant="ghost"
              title={a.locked ? "Mở khóa" : "Khóa"}
              onClick={() =>
                ask(
                  {
                    title: a.locked ? "Mở khóa tài khoản Admin?" : "Khóa tài khoản Admin?",
                    description: `${a.name || a.email}: ${a.locked ? "người này sẽ đăng nhập và quản trị lại được." : "người này sẽ không đăng nhập được nữa (dữ liệu vẫn được giữ)."}`,
                    destructive: !a.locked,
                  },
                  () => setLocked({ adminId: a._id, locked: !a.locked }),
                  a.locked ? "Đã mở khóa" : "Đã khóa",
                )
              }
            >
              {a.locked ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
            </Button>
            )}
            {data.iAmSuper && a.locked && a._id !== data.meId && (
              <Button
                size="icon"
                variant="ghost"
                title="Xóa Admin"
                onClick={() =>
                  ask(
                    {
                      title: "Xóa vĩnh viễn Admin này?",
                      description: `${a.name || a.email} sẽ bị xóa khỏi danh sách và không thể khôi phục. Lịch sử thao tác cũ vẫn giữ tên người này. Muốn tạm dừng thì chỉ cần để ở trạng thái khóa.`,
                      destructive: true,
                      confirmLabel: "Xác nhận xóa",
                    },
                    () => deleteAdmin({ adminId: a._id }),
                    "Đã xóa Admin",
                  )
                }
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {data?.invites.map((i) => (
          <div key={i._id} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{i.name}</p>
              <p className="truncate text-xs text-muted-foreground">{i.email}</p>
              <p className="text-xs text-muted-foreground">Mời: {fmt(i.addedAt)}</p>
            </div>
            <Badge variant="secondary">Chờ đăng nhập</Badge>
            {i.isSuper && <Badge variant="secondary" className="gap-1"><Crown className="size-3" /> Super Admin</Badge>}
            {data.iAmSuper && (
              <Button size="icon" variant="ghost" title="Sửa lời mời" onClick={() => {
                const login = i.email;
                setName(i.name);
                setEmail(i.email);
                setMakeSuper(i.isSuper);
                setDlg({ kind: "editInvite", id: i._id, name: i.name, login, isSuper: i.isSuper });
              }}>
                <Pencil className="size-4" />
              </Button>
            )}
            {data.iAmSuper && <Button size="icon" variant="ghost" title="Thu hồi lời mời" onClick={() =>
              ask({ title: "Thu hồi lời mời?", description: `${i.name} (${i.email}) sẽ không thể đăng nhập bằng lời mời này.`, destructive: true, confirmLabel: "Xác nhận thu hồi" }, () => revoke({ inviteId: i._id }), "Đã thu hồi")
            }>
              <Trash2 className="size-4" />
            </Button>}
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Chỉ email đã được thêm ở đây mới vào được hệ thống, không có tự đăng ký. Tài khoản phải được tạo trước tại Supabase Authentication → Users. Sau đó Super Admin thêm email tại đây để cấp quyền.
        </p>
      </CardContent>

      <Dialog open={dlg !== null} onOpenChange={(o) => !o && setDlg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dlg?.kind === "invite" ? "Thêm Admin" : dlg?.kind === "editInvite" ? "Sửa lời mời Admin" : "Sửa thông tin Admin"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Họ tên</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" />
            </div>
            {(dlg?.kind === "invite" || dlg?.kind === "editInvite") && (
              <>
                <div className="space-y-1.5">
                  <Label>Email đăng nhập</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@gmail.com" />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox checked={makeSuper} onCheckedChange={(c) => setMakeSuper(c === true)} /> Cấp quyền Super Admin
                </label>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                if (!dlg) return;
                if (dlg.kind === "invite") {
                  ask({ title: "Thêm Admin mới?", description: `${name} (${email}) sẽ có quyền ${makeSuper ? "Super Admin" : "Admin"} khi đăng nhập bằng email này.` }, () => invite({ name, email, isSuper: makeSuper }), "Đã thêm Admin");
                } else if (dlg.kind === "editInvite") {
                  const login = email.trim();
                  ask(
                    {
                      title: "Bạn có chắc chắn muốn lưu các thay đổi này không?",
                      changes: [
                        { label: "Họ tên", from: dlg.name, to: name },
                        { label: "Email", from: dlg.login, to: login },
                        { label: "Quyền", from: dlg.isSuper ? "Super Admin" : "Admin", to: makeSuper ? "Super Admin" : "Admin" },
                      ].filter((c) => c.from.trim() !== c.to.trim()),
                      cancelLabel: "Quay lại chỉnh sửa",
                      confirmLabel: "Xác nhận lưu",
                    },
                    () => updateInvite({ inviteId: dlg.id, name, email, isSuper: makeSuper }),
                    "Đã cập nhật lời mời",
                  );
                } else if (name.trim() === dlg.name.trim()) {
                  toast.info("Không có thay đổi nào để lưu");
                  setDlg(null);
                } else {
                  ask({ title: "Bạn có chắc chắn muốn lưu các thay đổi này không?", changes: [{ label: "Họ tên", from: dlg.name, to: name }], cancelLabel: "Quay lại chỉnh sửa", confirmLabel: "Xác nhận lưu" }, () => rename({ adminId: dlg.id, name }), "Đã đổi tên");
                }
              }}
            >
              Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </Card>
  );
}
