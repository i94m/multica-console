import { useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Clock3, FolderKanban, ListTodo, RefreshCw, Sparkles, Users } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatNumber, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function WorkspacesPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/workspaces");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="工作区"
        description="Multica 实例下的全部工作区及其成员、Agent、Skill 与用量概况"
        actions={
          <Button variant="outline" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        {data?.items?.map((w: any) => (
          <Card key={w.id} className="transition-shadow hover:shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/workspaces/${w.id}`} className="text-base font-semibold hover:text-primary hover:underline">
                    {w.name}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <span className="font-mono">{w.slug}</span>
                    {w.issue_prefix && <span> · 前缀 {w.issue_prefix}</span>}
                  </div>
                </div>
                <Badge variant="secondary">创建于 {relativeTime(w.created_at)}</Badge>
              </div>
              {w.description && <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{w.description}</p>}

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg bg-muted/60 px-2 py-2">
                  <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><Users className="h-3 w-3" />成员</div>
                  <div className="mt-0.5 text-sm font-semibold">{w.member_count}</div>
                </div>
                <div className="rounded-lg bg-muted/60 px-2 py-2">
                  <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><Bot className="h-3 w-3" />Agent</div>
                  <div className="mt-0.5 text-sm font-semibold">{w.agent_count}</div>
                </div>
                <div className="rounded-lg bg-muted/60 px-2 py-2">
                  <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><Sparkles className="h-3 w-3" />Skill</div>
                  <div className="mt-0.5 text-sm font-semibold">{w.skill_count}</div>
                </div>
                <div className="rounded-lg bg-muted/60 px-2 py-2">
                  <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><ListTodo className="h-3 w-3" />Issue</div>
                  <div className="mt-0.5 text-sm font-semibold">{w.issue_count}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <FolderKanban className="h-3.5 w-3.5" />{w.project_count} 个项目
                </span>
                <span>Runtime 在线 {w.runtime_online_count}/{w.runtime_count}</span>
                <span>近 30 天任务 {formatNumber(w.tasks_30d)}</span>
                <span>Token {formatTokens(w.tokens_30d)}</span>
                <span>约 {formatUSD(w.cost_usd_30d)}</span>
                <span className="ml-auto flex items-center gap-1">
                  <Clock3 className="h-3.5 w-3.5" />{w.last_task_at ? `最近任务 ${relativeTime(w.last_task_at)}` : "暂无任务"}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
