import { useEffect, useRef, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton({ loading, error, onRefresh }: { loading: boolean; error?: string | null; onRefresh: () => void }) {
  const requested = useRef(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!requested.current || loading) return;
    requested.current = false;
    setStatus(error ? `刷新失败：${error}` : "已刷新");
  }, [loading, error]);
  return (
    <div className="flex items-center gap-2">
      <span role="status" className={`max-w-[240px] text-xs ${error ? "text-danger" : "text-ink-muted"}`}>{status}</span>
      <Button type="button" variant="secondary" size="icon" disabled={loading} aria-busy={loading} aria-label="刷新" title="刷新" onClick={() => {
        requested.current = true;
        setStatus("刷新中…");
        onRefresh();
      }}>
        {status === "已刷新" && !loading ? <Check className="h-4 w-4" /> : <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />}
      </Button>
    </div>
  );
}
