import { isDemoMode } from '@/lib/supabase';
import { resetDemo, startEmpty } from '@/lib/demo-supabase';

/** Dải nhỏ góc dưới trái, chỉ hiện khi app chạy chế độ demo. */
export function DemoBanner() {
  if (!isDemoMode) return null;
  const confirmThen = (message: string, action: () => void) => () => {
    if (window.confirm(message)) action();
  };
  return (
    <div className="fixed bottom-2 left-2 z-50 flex max-w-[calc(100vw-1rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 shadow">
      <span className="font-medium">CHẾ ĐỘ DEMO · dữ liệu chỉ lưu trong trình duyệt này</span>
      <button
        type="button"
        className="underline"
        onClick={confirmThen('Xóa toàn bộ dữ liệu mẫu để bắt đầu nhập dữ liệu của bạn?', startEmpty)}
      >
        Xóa dữ liệu mẫu
      </button>
      <button
        type="button"
        className="underline"
        onClick={confirmThen('Khôi phục lại dữ liệu mẫu ban đầu? Dữ liệu bạn đã nhập sẽ mất.', resetDemo)}
      >
        Khôi phục mẫu
      </button>
    </div>
  );
}
