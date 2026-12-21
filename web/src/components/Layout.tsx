import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  Bot,
  ChevronDown,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Server,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { useAuth } from "@/auth";
import { apiGet, apiPost } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";

const navItems = [
  { to: "/", label: "概览", icon: LayoutDashboard, end: true },
  { to: "/rankings", label: "排行榜", icon: Trophy },
  { to: "/usage", label: "用量", icon: Activity },
  { to: "/workspaces", label: "工作区", icon: FolderKanban },
  { to: "/users", label: "用户", icon: Users },
  { to: "/agents", label: "Agent", icon: Bot },
  { to: "/skills", label: "Skill", icon: Sparkles },
  { to: "/runtimes", label: "运行时", icon: Server },
];

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  return (
    <>
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200",
              mobile
                ? isActive
                  ? "bg-white text-ink shadow-sm ring-1 ring-black/[0.04]"
                  : "text-ink-muted hover:bg-black/[0.04] hover:text-ink"
                : isActive
                  ? "bg-white text-ink shadow-sm"
                  : "text-ink-muted hover:bg-black/[0.04] hover:text-ink",
            )
          }
        >
          <item.icon className="h-3.5 w-3.5" />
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
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 -top-48 h-[560px] w-[560px] rounded-full bg-brand-400/20 blur-[130px]" />
        <div className="absolute -right-32 top-10 h-[520px] w-[520px] rounded-full bg-teal-300/25 blur-[130px]" />
        <div className="absolute bottom-[-240px] left-1/3 h-[560px] w-[560px] rounded-full bg-amber-200/30 blur-[140px]" />
        <div className="grain absolute inset-0 opacity-60" />
      </div>

      <header className="sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-5">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 rounded-full border border-white/85 bg-white/[0.86] px-3 text-ink shadow-nav backdrop-blur-xl md:px-4">
          <NavLink to="/" className="flex items-center gap-2.5 pl-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-gradient-to-br from-acid via-mint to-brand-400 font-display text-sm font-extrabold text-ink shadow-inner">
              M
            </div>
            <div className="leading-none">
              <div className="font-display text-[13px] font-bold tracking-[-0.02em] text-ink">Multica</div>
              <div className="mt-1 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
                Console <span className="h-1 w-1 rounded-full bg-brand-500" />
              </div>
            </div>
          </NavLink>

          <nav className="hidden items-center gap-0.5 rounded-full bg-black/[0.045] p-1 md:flex">
            <NavLinks />
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-[rgba(4,120,87,0.16)] bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-semibold text-[#047857] lg:inline-flex">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              只读模式
            </span>
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-full bg-black/[0.04] py-1 pl-1 pr-2.5 text-xs font-semibold text-ink-soft transition hover:bg-black/[0.07]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-mint text-[11px] font-bold text-ink">
                  {(user?.username ?? "A").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[90px] truncate sm:inline">{user?.username}</span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-ink-faint transition-transform", menuOpen && "rotate-180")} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-60 animate-fade-up rounded-[24px] border border-black/5 bg-white p-2 text-ink shadow-lift">
                  <div className="px-3 py-2.5">
                    <div className="text-sm font-bold">{user?.username}</div>
                    <div className="mt-0.5 text-[11px] text-ink-muted">只读控制台 · 管理员</div>
                  </div>
                  <div className="my-1 h-px bg-black/[0.06]" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setPwdOpen(true);
                      setPwdError("");
                      setPwdOk("");
                    }}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-ink-soft transition hover:bg-black/[0.04]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-ink-muted" /> 修改密码
                  </button>
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> 退出登录
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile nav */}
        <nav className="hide-scrollbar mx-auto mt-2.5 flex max-w-[1440px] items-center gap-1 overflow-x-auto rounded-full border border-black/[0.06] bg-white/80 p-1 shadow-soft backdrop-blur-xl md:hidden">
          <NavLinks mobile />
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-7 md:px-6 md:pt-9 lg:px-8">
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
            <label className="text-xs font-semibold text-ink-soft">当前密码</label>
            <Input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-soft">新密码（至少 8 位）</label>
            <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required minLength={8} />
          </div>
          {pwdError && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{pwdError}</p>}
          {pwdOk && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{pwdOk}</p>}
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
