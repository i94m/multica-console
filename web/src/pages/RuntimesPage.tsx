import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatTokens, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Server, Wifi, WifiOff, Clock3 } from "lucide-react";

export default function RuntimesPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/runtimes");
  const sys = useFetch<any>("/api/system");
  const [statusFilter, setStatusFilter] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const items = (data?.items ?? []).filter((r: any) => !statusFilter || r.status === statusFilter);
  const online = (data?.items ?? []).filter((r: any) => r.status === "online").length;
  const total = data?.items?.length ?? 0;
  const providers = [...new Set((data?.items ?? []).map((r: any) => r.provider))] as string[];

  return (
    <div className="space-y-5">
      <PageHeader
        title="运行时"
        description="Agent 运行节点（Runtime）的在线状态、Provider 与负载概况"
        actions={
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-28">
              <option value="">全部状态</option>
              <option value="online">在线</option>
              <option value="offline">离线</option>
            </Select>
            <Button variant="outline" size="icon" onClick={() => { reload(); sys.reload(); }}><RefreshCw className="h-4 w-4" /></Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Runtime 总数" value={formatNumber(total)} hint={`${providers.length} 种 Provider`} icon={<Server className="h-4 w-4" />} accent="slate" />
        <StatCard title="在线" value={formatNumber(online)} hint={total ? `在线率 ${((online / total) * 100).toFixed(0)}%` : "-"} icon={<Wifi className="h-4 w-4" />} accent="emerald" />
        <StatCard title="离线" value={formatNumber(total - online)} hint="长时间离线可考虑清理" icon={<WifiOff className="h-4 w-4" />} accent="amber" />
        <StatCard
          title="用量汇总状态"
          value={sys.data?.rollup?.watermark_at ? relativeTime(sys.data.rollup.watermark_at) : "-"}
          hint={`数据库 ${((sys.data?.db_size_bytes ?? 0) / 1024 / 1024 / 1024).toFixed(2)} GB · 延迟 ${sys.data?.db_latency_ms ?? "-"} ms`}
          icon={<Clock3 className="h-4 w-4" />}
          accent="blue"
        />
      </div>

      <Card>
        <CardHeader><CardTitle>全部 Runtime</CardTitle></CardHeader>
        <CardContent className="px-2 pb-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>工作区</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>Provider / 模式</TableHead>
                <TableHead>设备信息</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>最后心跳</TableHead>
                <TableHead className="text-right">30 天任务</TableHead>
                <TableHead className="text-right">30 天 Token</TableHead>
                <TableHead>创建时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="font-medium">{r.custom_name || r.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{r.id.slice(0, 8)} · {r.visibility}</div>
                  </TableCell>
                  <TableCell><Link to={`/workspaces/${r.workspace_id}`} className="text-xs hover:text-primary hover:underline">{r.workspace_name}</Link></TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell><span className="text-xs">{r.provider}</span><span className="ml-1 text-[11px] text-muted-foreground">/ {r.runtime_mode}</span></TableCell>
                  <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground" title={r.device_info ?? ""}>{r.device_info || "-"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.owner_name ?? "-"}</TableCell>
                  <TableCell>
                    <div className="text-xs">{r.last_seen_at ? relativeTime(r.last_seen_at) : "-"}</div>
                    {r.last_seen_at && <div className="text-[11px] text-muted-foreground">{formatDate(r.last_seen_at)}</div>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(r.tasks_30d)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatTokens(r.tokens_30d)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                </TableRow>
              ))}
              {!items.length && <TableRow><TableCell colSpan={10} className="py-10 text-center text-xs text-muted-foreground">暂无 Runtime</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
