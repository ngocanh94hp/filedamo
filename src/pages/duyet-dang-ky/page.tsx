import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDataQuery as useQuery } from "@/lib/data-api";
import { Link2, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/data-api";
import type { Id } from "@/lib/ids";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import PageHeader from "@/components/page-header.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import { fmtDateTime } from "@/lib/scores.ts";
import RegistrationDialog from "./_components/registration-dialog.tsx";

const TYPE_LABEL = { new: "Đăng ký mới", reactivate: "Kích hoạt lại", update: "Cập nhật hồ sơ" } as const;
const STATUS_LABEL = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối" } as const;
type StatusFilter = "all" | keyof typeof STATUS_LABEL;

export default function RegistrationsPage() {
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [q, setQ] = useState("");
  const [sp, setSp] = useSearchParams();
  const openId = (sp.get("id") as Id<"driver_registrations"> | null) ?? null;
  const setOpenId = (id: Id<"driver_registrations"> | null) => setSp(id ? { id } : {}, { replace: true });
  const rows = useQuery(api.registrations.list, status === "all" ? {} : { status });

  const term = q.trim().toLowerCase();
  const filtered = (rows ?? []).filter(
    (r) => !term || [r.fullName, r.zaloName, r.phone, r.plate].some((s) => s.toLowerCase().includes(term)),
  );
  const paged = usePaged(filtered, 10);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/dang-ky-tai-xe`);
      // Link lấy theo địa chỉ đang mở: khi Admin dùng bản đã publish thì là link chính thức
      toast.success("Đã sao chép link đăng ký");
    } catch {
      toast.error("Không sao chép được, vui lòng sao chép thủ công");
    }
  };

  return (
    <>
      <PageHeader
        title="Duyệt đăng ký"
        description="Tài xế tự đăng ký qua link công khai, Admin kiểm tra và cấp mã"
        actions={
          <Button variant="secondary" onClick={copyLink}>
            <Link2 className="size-4" /> Sao chép link đăng ký
          </Button>
        }
      />
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-2 border-b p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Tìm theo tên, Zalo, SĐT, biển số..." value={q} onChange={(e) => { setQ(e.target.value); paged.setPage(0); }} />
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v as StatusFilter); paged.setPage(0); }}>
            <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="pending">Chờ duyệt</SelectItem>
              <SelectItem value="approved">Đã duyệt</SelectItem>
              <SelectItem value="rejected">Từ chối</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {rows === undefined ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><UserPlus /></EmptyMedia>
              <EmptyTitle>Chưa có yêu cầu đăng ký</EmptyTitle>
              <EmptyDescription>Chia sẻ link đăng ký cho tài xế qua Zalo để nhận yêu cầu.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Loại yêu cầu</TableHead>
                  <TableHead>Tài xế</TableHead>
                  <TableHead>SĐT</TableHead>
                  <TableHead>Xe</TableHead>
                  <TableHead>Biển số</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.rows.map((r) => (
                  <TableRow key={r._id} className="cursor-pointer hover:bg-accent/60" onClick={() => setOpenId(r._id)}>
                    <TableCell className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant={r.requestType && r.requestType !== "new" ? "default" : "secondary"}>{TYPE_LABEL[r.requestType ?? "new"]}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          {r.avatarUrl && <AvatarImage src={r.avatarUrl} className="object-cover" />}
                          <AvatarFallback>{r.fullName.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{r.fullName}</p>
                          <p className="text-xs text-muted-foreground">{r.zaloName}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{r.phone}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.vehicleType}</TableCell>
                    <TableCell>{r.plate}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === "pending" ? "default" : r.status === "approved" ? "secondary" : "destructive"}>
                        {STATUS_LABEL[r.status]}
                      </Badge>
                    </TableCell>
                    <TableCell><Button size="sm" variant="ghost">Xem</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager {...paged} />
      </Card>
      <RegistrationDialog id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
