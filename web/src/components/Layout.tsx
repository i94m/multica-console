import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/auth";
import { apiGet, apiPost } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";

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
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => cn(isActive && "active")}
        >
          {item.label}
        </NavLink>
      ))}
    </>
  );
}

export default function Layout() {
  const { user, setUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdOk, setPwdOk] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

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
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="account rounded-[8px] px-1 py-0.5 transition hover:bg-black/[0.035]"
                aria-label="账户菜单"
              >
                <span className="avatar-sm">{(user?.username ?? "A").slice(0, 1).toUpperCase()}</span>
                <span className="hidden max-w-[90px] truncate sm:inline">{user?.username}</span>
                <ChevronDown className={cn("h-3 w-3 text-ink-faint transition-transform", menuOpen && "rotate-180")} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-10 z-50 w-56 animate-fade-up rounded-[12px] border border-line bg-surface p-1.5 text-ink shadow-float">
                  <div className="px-2.5 py-2">
                    <div className="text-[13px] font-bold">{user?.username}</div>
                    <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">只读控制台 · 管理员</div>
                  </div>
                  <div className="my-1 h-px bg-line-soft" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setPwdOpen(true);
                      setPwdError("");
                      setPwdOk("");
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-xs font-semibold text-ink-soft transition hover:bg-black/[0.04]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-ink-muted" /> 修改密码
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-xs font-semibold text-danger transition hover:bg-[#FDEDEA]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> 退出登录
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <nav className="mobile-tabs hide-scrollbar">
          <NavLinks />
        </nav>
      </header>

      <main className="wrap">
        <Outlet />
      </main>

      <Dialog
        open={pwdOpen}
        onOpenChange={setPwdOpen}
        title="修改密码"
        description="更新控制台管理员登录密码，其他已登录会话会自动失效。"
      >
        <form onSubmit={changePassword} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink-soft">当前密码</label>
            <Input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink-soft">新密码（至少 8 位）</label>
            <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required minLength={8} />
          </div>
          {pwdError && <p className="rounded-[9px] border border-[rgba(180,35,24,0.14)] bg-[#FDEDEA] px-3 py-2 text-xs text-danger">{pwdError}</p>}
          {pwdOk && <p className="rounded-[9px] border border-[rgba(11,122,83,0.16)] bg-[#EAF7F0] px-3 py-2 text-xs text-positive">{pwdOk}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
              取消
            </Button>
            <Button type="submit" variant="brand" disabled={pwdBusy}>
              {pwdBusy ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
