import { Link, useParams } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatDateTime, formatDuration, formatNumber, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, ClientTypeBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function UserDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/users/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { user: u, workspaces, activity, tasks, task_stats_30d } = data;

  return (
    <div>
      <Breadcrumb items={[{ label: "用户", to: "/users" }, { label: u.name }]} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{u.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{u.email} · 注册于 {formatDate(u.created_at)}</p>
        </div>
        <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="近 30 天任务" value={formatNumber(task_stats_30d.total)} hint={`成功 ${task_stats_30d.completed} · 失败 ${task_stats_30d.failed} · 取消 ${task_stats_30d.cancelled}`} />
        <StatCard title="近 30 天活跃天数" value={`${u.active_days_30d ?? 0} 天`} hint={`最近活跃 ${u.last_active_at ? relativeTime(u.last_active_at) : "-"}`} />
        <StatCard title="客户端" value={u.last_client_version ?? "-"} hint={`${u.last_client_type ?? "-"} · ${u.last_os ?? "-"}`} />
        <StatCard title="所属工作区" value={formatNumber(workspaces.length)} hint={workspaces.map((w: any) => w.workspace_name).join(" / ") || "-"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>用户资料</CardTitle></CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">用户 ID</span><span className="font-mono">{u.id}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">语言 / 时区</span><span>{u.language ?? "-"} / {u.timezone ?? "-"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">完成引导</span><span>{u.onboarded_at ? formatDate(u.onboarded_at) : "未完成"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">最近心跳 Runtime 数</span><span>{u.last_runtime_count ?? "-"}</span></div>
            <div className="border-t pt-2">
              <div className="mb-2 text-muted-foreground">工作区成员关系</div>
              <div className="space-y-2">
                {workspaces.map((w: any) => (
                  <div key={w.workspace_id} className="flex items-center justify-between">
                    <Link to={`/workspaces/${w.workspace_id}`} className="font-medium hover:text-primary hover:underline">{w.workspace_name}</Link>
                    <StatusBadge status={w.role} />
                  </div>
                ))}
                {!workspaces.length && <span className="text-muted-foreground">-</span>}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>最近发起任务</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">最近 20 条</p>
          </CardHeader>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>触发摘要</TableHead>
                  <TableHead>耗时</TableHead>
                  <TableHead>时间</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks?.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link to={`/agents/${t.agent_id}`} className="font-medium hover:text-primary hover:underline">{t.agent_name}</Link>
                      <div className="text-[11px] text-muted-foreground">{t.workspace_name}</div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                      {t.failure_reason && <div className="mt-1 max-w-[160px] truncate text-[10px] text-red-500" title={t.failure_reason}>{t.failure_reason}</div>}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">{t.trigger_summary ?? "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDuration(t.duration_seconds)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{relativeTime(t.created_at)}</TableCell>
                  </TableRow>
                ))}
                {!tasks?.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">暂无任务</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>客户端活跃记录</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">最近 {activity?.length ?? 0} 条（按天、客户端、安装维度聚合）</p>
        </CardHeader>
        <CardContent className="px-2 pb-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>日期</TableHead>
                <TableHead>客户端</TableHead>
                <TableHead>版本</TableHead>
                <TableHead>OS</TableHead>
                <TableHead>工作区</TableHead>
                <TableHead>最后活跃</TableHead>
                <TableHead className="text-right">Runtime</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activity?.map((a: any, i: number) => (
                <TableRow key={i}>
                  <TableCell className="text-xs">{a.activity_date}</TableCell>
                  <TableCell><ClientTypeBadge type={a.client_type} /></TableCell>
                  <TableCell className="font-mono text-xs">{a.client_version}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.os}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.workspace_name ?? "-"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDateTime(a.last_active_at)}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{a.runtime_count ?? "-"}</TableCell>
                </TableRow>
              ))}
              {!activity?.length && <TableRow><TableCell colSpan={7} className="py-8 text-center text-xs text-muted-foreground">暂无活跃记录</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
