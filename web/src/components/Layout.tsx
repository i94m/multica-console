import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/auth";
import { apiGet, apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const navItems = [
  { to: "/", label: "概览", end: true },
  { to: "/rankings", label: "排行榜" },
  { to: "/usage", label: "用量" },
  { to: "/workspaces", label: "工作区" },
  { to: "/users", label: "用户" },
  { to: "/agents", label: "Agent" },
  { to: "/skills", label: "Skill" },
  { to: "/runtimes", label: "运行时" },
];

function NavLinks() {
  return (
    <>
      {navItems.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? "active" : "")}>
          {item.label}
        </NavLink>
      ))}
    </>
  );
}

export default function Layout() {
  const { user, setUser } = useAuth();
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

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">M</span>
            <span className="brand-copy">
              <strong>Multica</strong>
              <span>CONSOLE</span>
            </span>
          </NavLink>

          <nav className="tabs hide-scrollbar">
            <NavLinks />
          </nav>

          <div className="top-right">
            <span className="readonly">
              <i />
              <span className="ronly-text">只读模式</span>
            </span>
            <span className="vr" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="account h-auto gap-2 rounded-[8px] px-1 py-0.5 font-bold hover:bg-black/[0.035]"
                  aria-label="账户菜单"
                >
                  <span className="avatar-sm">{(user?.username ?? "A").slice(0, 1).toUpperCase()}</span>
                  <span className="hidden max-w-[90px] truncate sm:inline">{user?.username}</span>
                  <ChevronDown className="h-3 w-3 text-ink-faint" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="px-2.5 py-2">
                  <div className="text-[13px] font-bold">{user?.username}</div>
                  <div className="mt-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                    只读控制台 · 管理员
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setPwdOpen(true);
                    setPwdError("");
                    setPwdOk("");
                  }}
                >
                  <KeyRound /> 修改密码
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    void logout();
                  }}
                  className="text-danger focus:bg-[#FDEDEA] focus:text-danger [&_svg]:text-danger"
                >
                  <LogOut /> 退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <nav className="mobile-tabs hide-scrollbar">
          <NavLinks />
        </nav>
      </header>

      <main className="wrap">
        <Outlet />
      </main>

      <Dialog open={pwdOpen} onOpenChange={setPwdOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改密码</DialogTitle>
            <DialogDescription>更新控制台管理员登录密码，其他已登录会话会自动失效。</DialogDescription>
          </DialogHeader>
          <form onSubmit={changePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pwd-current" className="text-xs font-bold text-ink-soft">
                当前密码
              </Label>
              <Input
                id="pwd-current"
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pwd-new" className="text-xs font-bold text-ink-soft">
                新密码（至少 8 位）
              </Label>
              <Input
                id="pwd-new"
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </div>
            {pwdError && (
              <Alert variant="destructive">
                <AlertDescription>{pwdError}</AlertDescription>
              </Alert>
            )}
            {pwdOk && (
              <Alert variant="success">
                <AlertDescription>{pwdOk}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
                取消
              </Button>
              <Button type="submit" variant="brand" disabled={pwdBusy}>
                {pwdBusy ? "保存中..." : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
