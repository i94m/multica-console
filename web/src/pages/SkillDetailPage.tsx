import { Link, useParams } from "react-router-dom";
import { FileText, RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function SkillDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/skills/${id}`);
  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { skill: s, files, agents } = data;

  return (
    <div>
      <Breadcrumb items={[{ label: "Skill", to: "/skills" }, { label: s.name }]} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{s.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link to={`/workspaces/${s.workspace_id}`} className="hover:text-primary hover:underline">{s.workspace_name}</Link>
            {" · "}创建者 {s.creator_name ?? "-"} · 更新于 {relativeTime(s.updated_at)}
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      {s.description && <p className="mb-5 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">{s.description}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Skill 内容</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">SKILL.md 主内容 · revision {s.revision}</p>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 scrollbar-thin">
{s.content || "（无内容）"}
            </pre>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>基本信息</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">可见性</span><Badge variant="outline">{s.visibility}</Badge></div>
              <div className="flex justify-between"><span className="text-muted-foreground">创建时间</span><span>{formatDate(s.created_at)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">更新时间</span><span>{formatDate(s.updated_at)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">文件数</span><span>{s.file_count}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">绑定 Agent</span><span>{s.agent_count}</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>绑定 Agent</CardTitle></CardHeader>
            <CardContent className="px-2 pb-2">
              <Table>
                <TableBody>
                  {agents?.map((a: any) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <Link to={`/agents/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.name}</Link>
                        {a.archived_at && <span className="ml-1.5 text-[10px] text-muted-foreground">已归档</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={a.enabled ? "success" : "secondary"}>{a.enabled ? "启用" : "禁用"}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!agents?.length && <TableRow><TableCell className="py-6 text-center text-xs text-muted-foreground">未绑定 Agent</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      {files?.length > 0 && (
        <div className="mt-4 space-y-4">
          <h2 className="text-sm font-semibold">附加文件（{files.length}）</h2>
          {files.map((f: any) => (
            <Card key={f.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0 py-3">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-mono">{f.path}</span>
                </div>
                <span className="text-[11px] text-muted-foreground">{formatDate(f.updated_at)}</span>
              </CardHeader>
              <CardContent>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700 scrollbar-thin">
{f.content || "（空文件）"}
                </pre>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
