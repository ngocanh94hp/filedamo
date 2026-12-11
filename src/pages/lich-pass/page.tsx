import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import PageHeader from "@/components/page-header.tsx";
import PassForm from "./_components/pass-form.tsx";
import PassHistory from "./_components/pass-history.tsx";

export default function PassPage() {
  return (
    <>
      <PageHeader title="Lịch Pass" description="Nhập một giao dịch, hệ thống tự tính điểm cho cả hai phía" />
      <Tabs defaultValue="form">
        <TabsList>
          <TabsTrigger value="form">Nhập Pass</TabsTrigger>
          <TabsTrigger value="history">Lịch sử Pass</TabsTrigger>
        </TabsList>
        <TabsContent value="form" className="mt-4">
          <PassForm />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <PassHistory />
        </TabsContent>
      </Tabs>
    </>
  );
}
