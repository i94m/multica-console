import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatDate, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function SkillsPage() {
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const ws = useFetch<any>("/api/workspaces");
  const { data, loading, error, reload } = useFetch<any>(`/api/skills${buildQuery({ search, workspace_id: workspaceId })}`);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Skill"
        description="工作区技能库：内容、文件、绑定 Agent 与最近更新"
        actions={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input className="w-52 pl-8" placeholder="搜索名称 / 描述" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="w-36">
              <option value="">全部工作区</option>
              {ws.data?.items?.map((w: any) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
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
                  <TableHead>名称</TableHead>
                  <TableHead>工作区</TableHead>
                  <TableHead>描述</TableHead>
                  <TableHead className="text-right">文件</TableHead>
                  <TableHead className="text-right">绑定 Agent</TableHead>
                  <TableHead>创建者</TableHead>
                  <TableHead>更新时间</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.items?.map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link to={`/skills/${s.id}`} className="font-medium hover:text-primary hover:underline">{s.name}</Link>
                      <div className="text-[11px] text-muted-foreground">rev {s.revision} · {s.visibility}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{s.workspace_name}</TableCell>
                    <TableCell className="max-w-md truncate text-xs text-muted-foreground">{s.description || "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.file_count}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.agent_count}</TableCell>
                    <TableCell className="text-muted-foreground">{s.creator_name ?? "-"}</TableCell>
                    <TableCell>
                      <div className="text-xs">{relativeTime(s.updated_at)}</div>
                      <div className="text-[11px] text-muted-foreground">{formatDate(s.updated_at)}</div>
                    </TableCell>
                  </TableRow>
                ))}
                {!data?.items?.length && <TableRow><TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">没有匹配的 Skill</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
