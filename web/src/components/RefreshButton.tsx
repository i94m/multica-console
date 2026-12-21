import { useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function RefreshButton({ loading, error, onRefresh }: { loading: boolean; error?: string | null; onRefresh: () => void }) {
  const requested = useRef<string | number | null>(null);
  useEffect(() => {
    if (requested.current === null || loading) return;
    const id = requested.current;
    requested.current = null;
    if (error) toast.error(`刷新失败：${error}`, { id });
    else toast.success("已刷新", { id });
  }, [loading, error]);

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      disabled={loading}
      aria-busy={loading}
      aria-label="刷新"
      title="刷新"
      onClick={() => {
        requested.current = toast.loading("刷新中…");
        onRefresh();
      }}
    >
      <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
    </Button>
  );
}
