import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  Bot,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Sparkles,
  Users,
  X,
  KeyRound,
} from "lucide-react";
import { useAuth } from "@/auth";
import { apiGet, apiPost } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";

const navItems = [
  { to: "/", label: "数据概览", icon: LayoutDashboard, end: true },
  { to: "/usage", label: "用量分析", icon: Activity },
  { to: "/workspaces", label: "工作区", icon: FolderKanban },
  { to: "/users", label: "用户", icon: Users },
  { to: "/agents", label: "Agent", icon: Bot },
  { to: "/skills", label: "Skill", icon: Sparkles },
  { to: "/runtimes", label: "运行时", icon: Server },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 text-sm font-bold text-white shadow-lg shadow-indigo-900/30">
        M
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-white">Multica Console</div>
        <div className="text-[11px] text-sidebar-muted">只读管理控制台</div>
      </div>
    </div>
  );
}

export default function Layout() {
  const { user, setUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdOk, setPwdOk] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);

  const logout = async () => {
    try {
      await apiPost("/api/auth/logout");
    } catch {
      // ignore
    }
    setUser(null);
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    setPwdOk("");
    setPwdBusy(true);
    try {
      await apiPost("/api/auth/change-password", {
        current_password: currentPwd,
        new_password: newPwd,
      });
      apiGet("/api/auth/me").catch(() => {});
      setPwdOk("密码已更新");
      setCurrentPwd("");
      setNewPwd("");
    } catch (err: any) {
      setPwdError(err?.message ?? "修改失败");
    } finally {
      setPwdBusy(false);
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-3">
        <Brand />
        <button className="text-sidebar-muted md:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-white shadow-sm"
                  : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold text-white">
            {(user?.username ?? "A").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-sidebar-foreground">{user?.username}</div>
            <div className="text-[10px] text-sidebar-muted">只读模式 · 管理员</div>
          </div>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => {
              setPwdOpen(true);
              setPwdError("");
              setPwdOk("");
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <KeyRound className="h-3.5 w-3.5" /> 修改密码
          </button>
          <button
            onClick={logout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <LogOut className="h-3.5 w-3.5" /> 退出
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-screen">
      <aside className="hidden w-60 shrink-0 bg-sidebar md:block">{sidebar}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-60 bg-sidebar">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <span className="text-sm font-semibold">Multica Console</span>
        </header>
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
      <Dialog
        open={pwdOpen}
        onOpenChange={setPwdOpen}
        title="修改密码"
        description="更新控制台管理员登录密码，其他已登录会话会自动失效。"
      >
        <form onSubmit={changePassword} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">当前密码</label>
            <Input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">新密码（至少 8 位）</label>
            <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required minLength={8} />
          </div>
          {pwdError && <p className="text-xs text-destructive">{pwdError}</p>}
          {pwdOk && <p className="text-xs text-emerald-600">{pwdOk}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
              取消
            </Button>
            <Button type="submit" disabled={pwdBusy}>
              {pwdBusy ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
