import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { formatDate, relativeTime } from "@/lib/format";
import { permissionLabel, ROLE_LABELS, useAuth } from "@/auth";
import { useI18n } from "@/i18n";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RefreshButton } from "@/components/RefreshButton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/SortableHeader";
import { useSort, useSorted } from "@/lib/sort";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";

interface Account {
  id: string;
  username: string;
  role: string;
  permissions: string[];
  effective_permissions: string[];
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

interface PermDef {
  key: string;
  label: string;
}

type Role = "super_admin" | "user";

const ACCOUNT_SORT_GETTERS: Record<string, (a: Account) => string | number | null | undefined> = {
  username: (a) => a.username ?? "",
  role: (a) => a.role ?? "",
  permission_count: (a) => (a.role === "super_admin" ? 999 : (a.permissions?.length ?? 0)),
  last_login_at: (a) => a.last_login_at ?? "",
  created_at: (a) => a.created_at ?? "",
};

function RoleBadge({ role }: { role: string }) {
  const { t } = useI18n();
  return role === "super_admin" ? (
    <Badge variant="violet">{t(ROLE_LABELS.super_admin)}</Badge>
  ) : (
    <Badge variant="secondary">{t(ROLE_LABELS[role] ?? role)}</Badge>
  );
}

function PermissionChips({ account }: { account: Account }) {
  const { t } = useI18n();
  if (account.role === "super_admin") {
    return <span className="text-[11px] font-medium text-violet">{t("全部页面权限 + 账号管理")}</span>;
  }
  if (!account.permissions.length) {
    return <span className="text-[11px] text-ink-faint">{t("未分配页面权限")}</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {account.permissions.map((p) => (
        <span key={p} className="tag" style={{ height: 20 }}>
          {t(permissionLabel(p))}
        </span>
      ))}
    </div>
  );
}

function PermissionPicker({
  defs,
  value,
  onChange,
  disabled,
}: {
  defs: PermDef[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  if (disabled) {
    return (
      <div className="rounded-[10px] border border-dashed border-line bg-paper px-3 py-3 text-[11px] leading-relaxed text-ink-muted">
        {t("超级管理员默认拥有全部页面权限和「账号管理」权限，无需单独勾选。")}
      </div>
    );
  }
  const toggle = (key: string) => {
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      {defs.map((p) => {
        const checked = value.includes(p.key);
        return (
          <label
            key={p.key}
            className={`flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-2 text-xs font-semibold transition-colors ${
              checked ? "border-cobalt bg-cobalt-50 text-cobalt-700" : "border-line bg-surface text-ink-soft hover:bg-hover"
            }`}
          >
            <input
              type="checkbox"
              className="h-3.5 w-3.5"
              style={{ accentColor: "var(--cobalt)" }}
              checked={checked}
              onChange={() => toggle(p.key)}
            />
            {t(p.label)}
          </label>
        );
      })}
    </div>
  );
}

function AccountDialog({
  open,
  account,
  defs,
  currentUserId,
  onClose,
  onSaved,
}: {
  open: boolean;
  account: Account | null;
  defs: PermDef[];
  currentUserId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const editing = !!account;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const selfEdit = editing && account?.id === currentUserId;

  useEffect(() => {
    if (!open) return;
    if (account) {
      setUsername(account.username);
      setPassword("");
      setRole(account.role === "super_admin" ? "super_admin" : "user");
      setPermissions(account.permissions ?? []);
    } else {
      setUsername("");
      setPassword("");
      setRole("user");
      setPermissions([]);
    }
  }, [open, account]);

  const submit = async () => {
    if (editing) {
      setBusy(true);
      try {
        await apiPut(`/api/accounts/${account!.id}`, { role, permissions: role === "super_admin" ? [] : permissions });
        toast.success(t("账号已更新"));
        onSaved();
        onClose();
      } catch (err: any) {
        toast.error(err?.message ?? t("更新失败"));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!username.trim()) {
      toast.error(t("请输入用户名"));
      return;
    }
    if (password.length < 8) {
      toast.error(t("密码至少 8 位"));
      return;
    }
    setBusy(true);
    try {
      await apiPost("/api/accounts", {
        username: username.trim(),
        password,
        role,
        permissions: role === "super_admin" ? [] : permissions,
      });
      toast.success(t("账号已创建"));
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message ?? t("创建失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto p-5">
        <DialogHeader>
          <DialogTitle>{editing ? t("编辑账号 · {username}", { username: account?.username ?? "" }) : t("新建账号")}</DialogTitle>
          <DialogDescription>
            {editing ? t("调整该账号的角色与可访问的页面权限，保存后立即生效。") : t("创建一个控制台登录账号，并分配角色与页面权限。")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!editing && (
            <>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-ink-soft">{t("用户名")}</div>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("例如 zhangsan")} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-ink-soft">{t("初始密码（至少 8 位）")}</div>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("请输入至少 8 位密码")}
                  autoComplete="new-password"
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-ink-soft">{t("角色")}</div>
            <Select value={role} onValueChange={(v) => setRole(v as Role)} disabled={selfEdit}>
              <SelectTrigger aria-label={t("角色")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">{t("普通用户")}</SelectItem>
                <SelectItem value="super_admin">{t("超级管理员")}</SelectItem>
              </SelectContent>
            </Select>
            {selfEdit && <div className="text-[11px] text-ink-muted">{t("不能修改当前登录账号的角色。")}</div>}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-ink-soft">{t("页面与操作权限")}</div>
            <PermissionPicker defs={defs} value={permissions} onChange={setPermissions} disabled={role === "super_admin"} />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("取消")}
          </Button>
          <Button type="button" variant="brand" disabled={busy} onClick={submit}>
            {busy ? t("保存中...") : editing ? t("保存") : t("创建")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({
  target,
  onClose,
}: {
  target: Account | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (target) setPassword("");
  }, [target]);

  const submit = async () => {
    if (!target) return;
    if (password.length < 8) {
      toast.error(t("密码至少 8 位"));
      return;
    }
    setBusy(true);
    try {
      await apiPost(`/api/accounts/${target.id}/password`, { password });
      toast.success(t("已重置 {username} 的密码，该账号需重新登录", { username: target.username }));
      onClose();
    } catch (err: any) {
      toast.error(err?.message ?? t("重置密码失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!target} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm p-5">
        <DialogHeader>
          <DialogTitle>{t("重置密码")}</DialogTitle>
          <DialogDescription>{t("为账号 {username} 设置新密码，重置后该账号的所有登录会话会立即失效。", { username: target?.username ?? "" })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-ink-soft">{t("新密码（至少 8 位）")}</div>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("请输入至少 8 位的新密码")}
            autoComplete="new-password"
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("取消")}
          </Button>
          <Button type="button" variant="brand" disabled={busy} onClick={submit}>
            {busy ? t("保存中...") : t("重置密码")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AccountsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<any>("/api/accounts");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Account | null>(null);
  const [pwdTarget, setPwdTarget] = useState<Account | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState(false);

  const items: Account[] = data?.items ?? [];
  const { sort, toggleSort } = useSort("created_at", "desc");
  const sortedItems = useSorted(items, sort, ACCOUNT_SORT_GETTERS);
  const defs: PermDef[] = useMemo(() => {
    const fromServer = data?.available_permissions;
    if (Array.isArray(fromServer) && fromServer.length) return fromServer;
    return [
      { key: "overview", label: "概览" },
      { key: "rankings", label: "排行榜" },
      { key: "usage", label: "用量" },
      { key: "workspaces", label: "工作区" },
      { key: "users", label: "用户" },
      { key: "agents", label: "Agent" },
      { key: "skills", label: "Skill" },
      { key: "runtimes", label: "运行时" },
      { key: "agent_delete", label: "删除已归档 Agent" },
    ];
  }, [data]);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const superCount = items.filter((a) => a.role === "super_admin").length;
  const userCount = items.length - superCount;

  const openCreate = () => {
    setEditTarget(null);
    setDialogOpen(true);
  };
  const openEdit = (a: Account) => {
    setEditTarget(a);
    setDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/api/accounts/${deleteTarget.id}`);
      toast.success(t("已删除账号 {username}", { username: deleteTarget.username }));
      setDeleteTarget(null);
      reload();
    } catch (err: any) {
      toast.error(err?.message ?? t("删除失败"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        index="09"
        eyebrow="ACCOUNTS"
        suffix={t("{count} 个账号", { count: items.length })}
        title={t("账号管理")}
        description={t("管理控制台登录账号、角色与每个页面的访问权限。")}
        actions={
          <>
            <RefreshButton loading={loading} error={error} onRefresh={reload} />
            <Button type="button" variant="brand" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> {t("新建账号")}
            </Button>
          </>
        }
      />

      <Ribbon>
        <RibbonCell label={t("控制台账号")} tone="cobalt" value={items.length} sub={t("包含超级管理员与普通用户")} />
        <RibbonCell label={t("超级管理员")} tone="violet" value={superCount} sub={t("拥有全部页面权限及账号管理能力")} />
        <RibbonCell label={t("普通用户")} tone="teal" value={userCount} sub={t("仅可访问被授权的页面")} />
        <RibbonCell label={t("可分配页面")} tone="amber" value={defs.length} sub={t("按页面粒度控制访问")} />
      </Ribbon>

      <section className="panel" style={{ marginTop: 20, overflow: "hidden" }}>
        <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
          <div>
            <div className="panel-title">{t("控制台账号")}</div>
            <div className="panel-sub">{t("超级管理员可创建、编辑、重置密码或删除账号，普通账号的页面权限立即生效。")}</div>
          </div>
        </div>
        <div style={{ padding: "0 12px 12px" }}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead><SortableHeader label={t("账号")} sortKey="username" sort={sort} onToggle={toggleSort} defaultDir="asc" /></TableHead>
              <TableHead><SortableHeader label={t("角色")} sortKey="role" sort={sort} onToggle={toggleSort} defaultDir="asc" /></TableHead>
              <TableHead><SortableHeader label={t("页面权限")} sortKey="permission_count" sort={sort} onToggle={toggleSort} defaultDir="desc" /></TableHead>
              <TableHead><SortableHeader label={t("最近登录")} sortKey="last_login_at" sort={sort} onToggle={toggleSort} defaultDir="desc" /></TableHead>
              <TableHead><SortableHeader label={t("创建时间")} sortKey="created_at" sort={sort} onToggle={toggleSort} defaultDir="desc" /></TableHead>
              <TableHead className="text-right">{t("操作")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedItems.map((a) => {
              const self = a.id === user?.id;
              return (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="avatar-sm h-8 w-8 text-xs">{(a.username ?? "A").slice(0, 1).toUpperCase()}</span>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-bold text-ink">
                          {a.username}
                          {self && <span className="ml-1.5 text-[10px] font-semibold text-ink-faint">{t("（当前账号）")}</span>}
                        </div>
                        <div className="mt-0.5 font-mono text-[9px] text-ink-faint">ID {a.id.slice(0, 8)}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={a.role} />
                  </TableCell>
                  <TableCell>
                    <PermissionChips account={a} />
                  </TableCell>
                  <TableCell>
                    <div className="text-[11.5px] font-semibold text-ink-soft">
                      {a.last_login_at ? relativeTime(a.last_login_at) : t("从未登录")}
                    </div>
                    <div className="mt-1 font-mono text-[9px] text-ink-faint">{a.last_login_at ? formatDate(a.last_login_at) : "—"}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-[10px] text-ink-muted">{formatDate(a.created_at)}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button type="button" variant="secondary" size="sm" onClick={() => openEdit(a)}>
                        <Pencil className="h-3.5 w-3.5" /> {t("编辑")}
                      </Button>
                      <Button type="button" variant="secondary" size="sm" onClick={() => setPwdTarget(a)}>
                        <KeyRound className="h-3.5 w-3.5" /> {t("重置密码")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger-50 hover:text-danger"
                        disabled={self || (a.role === "super_admin" && superCount <= 1)}
                        title={self ? t("不能删除当前登录账号") : undefined}
                        onClick={() => setDeleteTarget(a)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t("删除")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!sortedItems.length && (
              <TableRow>
                <TableCell colSpan={6}>
                  <div className="py-10 text-center text-xs text-ink-muted">{t("暂无账号")}</div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
      </section>

      <NoteStrip
        lead={t("说明")}
        items={[
          t("超级管理员拥有全部页面权限，并且是唯一可以进入「账号管理」、管理其他账号的角色。"),
          t("普通用户只能看到并访问被勾选的页面，前端导航和后端接口都会按权限拦截。"),
          t("系统至少保留一个超级管理员，且不能删除或降级当前登录账号，避免将自己锁在门外。"),
        ]}
      />
      <PageFoot left={t("ATLAS / ACCESS · 账号管理")} />

      <AccountDialog
        open={dialogOpen}
        account={editTarget}
        defs={defs}
        currentUserId={user?.id ?? ""}
        onClose={() => setDialogOpen(false)}
        onSaved={reload}
      />
      <ResetPasswordDialog target={pwdTarget} onClose={() => setPwdTarget(null)} />

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("确认删除账号 {username}？", { username: deleteTarget?.username ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("删除后该账号将无法登录控制台，其所有登录会话会立即失效，此操作不可恢复。")}
              {deleteTarget?.role === "super_admin" && t(" 该账号是超级管理员，请确认仍有其他超级管理员。")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("取消")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-white hover:bg-danger/90"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? t("删除中...") : t("删除账号")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
