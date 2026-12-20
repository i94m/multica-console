import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AgentsPage() {
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [archived, setArchived] = useState("0");
  const [status, setStatus] = useState("");

  const ws = useFetch<any>("/api/workspaces");
  const query = buildQuery({ search, workspace_id: workspaceId, archived, status });
  const { data, loading, error, reload } = useFetch<any>(`/api/agents${query}`);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Agent"
        description="全部 Agent 的运行状态、绑定 Runtime、技能与最近 30 天用量"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input className="w-48 pl-8" placeholder="搜索名称 / 描述" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="w-36">
              <option value="">全部工作区</option>
              {ws.data?.items?.map((w: any) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-28">
              <option value="">全部状态</option>
              <option value="idle">空闲</option>
              <option value="working">工作中</option>
            </Select>
            <Select value={archived} onChange={(e) => setArchived(e.target.value)} className="w-28">
              <option value="0">活跃</option>
              <option value="1">已归档</option>
              <option value="">全部</option>
            </Select>
            <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
          </div>
        }
      />

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <Card>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>工作区</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>Runtime</TableHead>
                  <TableHead>模型</TableHead>
                  <TableHead className="text-right">30 天任务</TableHead>
                  <TableHead className="text-right">成功率</TableHead>
                  <TableHead className="text-right">30 天 Token</TableHead>
                  <TableHead className="text-right">估算成本</TableHead>
                  <TableHead className="text-right">Skill</TableHead>
                  <TableHead>最近任务</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.items?.map((a: any) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Link to={`/agents/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.name}</Link>
                      <div className="max-w-[220px] truncate text-[11px] text-muted-foreground">{a.description || "—"}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.workspace_name}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={a.archived_at ? "archived" : a.status} />
                        {a.visibility === "private" && <Badge variant="outline" className="text-[10px]">私有</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      {a.runtime_name ? (
                        <>
                          <div className="text-xs">{a.runtime_name}</div>
                          <div className="text-[11px] text-muted-foreground">{a.runtime_provider} · {a.runtime_status}</div>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">未绑定</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[180px] truncate font-mono text-xs text-muted-foreground" title={a.model ?? ""}>{a.model ?? "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(a.tasks_30d)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a.completed_30d + a.failed_30d + a.cancelled_30d > 0 ? formatPercent(a.success_rate) : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatTokens(a.tokens_30d)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatUSD(a.cost_usd_30d)}
                      {a.unpriced_tokens_30d > 0 && <span className="ml-1 text-[10px] text-amber-600">含未定价</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{a.skill_count}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.last_task_at ? relativeTime(a.last_task_at) : "-"}</TableCell>
                  </TableRow>
                ))}
                {!data?.items?.length && (
                  <TableRow><TableCell colSpan={11} className="py-10 text-center text-xs text-muted-foreground">没有匹配的 Agent</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
