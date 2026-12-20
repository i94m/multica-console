import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, ClientTypeBadge } from "@/components/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function UsersPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/users");
  const [search, setSearch] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const items = (data?.items ?? []).filter((u: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return u.name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s);
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="用户"
        description="全部实例用户、所属工作区与活跃情况"
        actions={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input className="w-56 pl-8" placeholder="搜索姓名或邮箱" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
          </div>
        }
      />
      <Card>
        <CardContent className="px-2 pb-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>用户</TableHead>
                <TableHead>工作区</TableHead>
                <TableHead>最近活跃</TableHead>
                <TableHead>客户端</TableHead>
                <TableHead className="text-right">30 天活跃</TableHead>
                <TableHead className="text-right">30 天任务</TableHead>
                <TableHead>注册时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((u: any) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Link to={`/users/${u.id}`} className="font-medium hover:text-primary hover:underline">{u.name}</Link>
                    <div className="text-[11px] text-muted-foreground">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {u.workspaces?.length ? u.workspaces.map((w: any) => (
                        <Link key={w.workspace_id} to={`/workspaces/${w.workspace_id}`}>
                          <Badge variant="outline" className="hover:border-primary/50">
                            {w.workspace_name} · {w.role}
                          </Badge>
                        </Link>
                      )) : <span className="text-xs text-muted-foreground">-</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs">{u.last_active_at ? relativeTime(u.last_active_at) : "-"}</div>
                    <div className="text-[11px] text-muted-foreground">{u.last_active_at ? formatDate(u.last_active_at) : ""}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {u.last_client_type ? <ClientTypeBadge type={u.last_client_type} /> : <span className="text-xs text-muted-foreground">-</span>}
                      {u.last_client_version && <span className="font-mono text-[11px] text-muted-foreground">{u.last_client_version}</span>}
                    </div>
                    {u.last_os && <div className="mt-0.5 text-[11px] text-muted-foreground">{u.last_os}</div>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{u.active_days_30d ?? 0} 天</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(u.tasks_30d)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                </TableRow>
              ))}
              {!items.length && (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">没有匹配的用户</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <p className="text-[11px] text-muted-foreground">只读模式：账号注册、封禁与删除由 Multica 上游流程处理，本控制台不提供用户修改操作。</p>
    </div>
  );
}
