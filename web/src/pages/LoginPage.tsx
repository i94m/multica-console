import { useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { apiPost } from "@/lib/api";
import type { AdminUser } from "@/auth";
import { Input } from "@/components/ui/input";

function BrandMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <div
      className={
        size === "sm"
          ? "flex h-9 w-9 items-center justify-center rounded-[12px] font-display text-[16px] font-extrabold text-ink shadow-[0_6px_16px_-8px_rgba(91,91,245,0.55)]"
          : "flex h-10 w-10 items-center justify-center rounded-[13px] font-display text-lg font-extrabold text-ink shadow-[0_6px_16px_-8px_rgba(91,91,245,0.55)]"
      }
      style={{ background: "linear-gradient(135deg, #D7F26D 0%, #7DE3C3 48%, #7F86FF 100%)" }}
    >
      M
    </div>
  );
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark size={compact ? "sm" : "md"} />
      <div>
        <div className={compact ? "font-display text-sm font-extrabold tracking-[-0.02em] text-ink" : "font-display text-[15px] font-extrabold tracking-[-0.02em] text-ink"}>
          Multica Console
        </div>
        <div className="mt-[3px] text-[10px] font-bold uppercase tracking-[0.18em] text-ink-faint">multica.i94m.com</div>
      </div>
    </div>
  );
}

export default function LoginPage({ onLogin }: { onLogin: (user: AdminUser) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await apiPost<AdminUser>("/api/auth/login", { username, password });
      onLogin(user);
    } catch (err: any) {
      setError(err?.message ?? "登录失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-canvas">
      {/* Unified light background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(135deg, rgba(91,91,245,0.13) 0%, #F4F4EF 46%, rgba(20,184,166,0.10) 100%)" }}
        />
        <div className="login-dots absolute inset-0 opacity-50" />
        <div className="absolute -left-[90px] top-[18%] h-[320px] w-[320px] rounded-full bg-[rgba(91,91,245,0.16)] blur-[70px] motion-safe:animate-aurora-a" />
        <div className="absolute -right-[70px] bottom-[8%] h-[360px] w-[360px] rounded-full bg-[rgba(20,184,166,0.14)] blur-[80px] motion-safe:animate-aurora-b" />
        <div className="grain absolute inset-0 opacity-50" />
      </div>

      <div className="relative z-10 grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Left brand aside (desktop only) */}
        <aside className="relative hidden flex-col justify-between px-14 pb-10 pt-11 lg:flex">
          <div className="flex items-center gap-3">
            <BrandLockup />
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[rgba(4,120,87,0.18)] bg-[rgba(236,253,245,0.85)] px-3 py-[6px] text-[10px] font-bold tracking-[0.08em] text-[#047857]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] shadow-[0_0_0_3px_rgba(16,185,129,0.16)]" />
              只读控制台
            </span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-[26px] pb-3 pt-[22px] text-center">
            <div>
              <h2 className="font-display text-[34px] font-extrabold leading-[1.16] tracking-[-0.04em] text-ink">
                看清每一次 <span className="text-gradient-brand">Token 流动</span>
                <br />
                与 Agent 运行
              </h2>
              <p className="mx-auto mt-3 max-w-[430px] text-[13.5px] leading-[1.75] text-ink-muted">
                跨工作区汇总用量、任务、成员、Agent、Skill 与运行时状态。只读访问，不干扰 Multica 主站。
              </p>
            </div>

            {/* Light workspace visual card */}
            <div className="relative w-full max-w-[412px]">
              <div
                className="absolute -inset-[22px] rounded-[44px] blur-[26px]"
                style={{
                  background:
                    "radial-gradient(50% 50% at 20% 16%, rgba(91,91,245,0.18), transparent 70%), radial-gradient(45% 45% at 84% 82%, rgba(20,184,166,0.16), transparent 70%)",
                }}
              />
              <div
                className="relative rounded-[26px] p-[1.5px] shadow-soft"
                style={{ background: "linear-gradient(140deg, rgba(91,91,245,0.34), rgba(17,19,24,0.07) 38%, rgba(20,184,166,0.30))" }}
              >
                <div
                  className="relative overflow-hidden rounded-[24.5px] p-5 text-left"
                  style={{ background: "linear-gradient(135deg, #ffffff 0%, #F8F8FF 52%, #F4FBF9 100%)" }}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div>
                      <div className="text-[11px] text-ink-muted">数据概览</div>
                      <div className="mt-[3px] text-[14px] font-bold text-ink">实例运行状态</div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(4,120,87,0.16)] bg-[#ECFDF5] px-[9px] py-1 text-[10px] font-bold text-[#047857]">
                      <span className="h-[5px] w-[5px] rounded-full bg-[#10B981]" />
                      运行正常
                    </span>
                  </div>

                  <div className="relative mt-3.5 overflow-hidden">
                    <svg viewBox="0 0 360 58" preserveAspectRatio="none" className="block h-[58px] w-full">
                      <defs>
                        <linearGradient id="loginLine" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#5B5BF5" />
                          <stop offset="60%" stopColor="#4F8FF7" />
                          <stop offset="100%" stopColor="#14B8A6" />
                        </linearGradient>
                        <linearGradient id="loginArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5B5BF5" stopOpacity="0.22" />
                          <stop offset="65%" stopColor="#14B8A6" stopOpacity="0.06" />
                          <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0 42 C12 41 22 37 34 38 C46 39 54 43 66 40 C78 37 86 28 98 29 C110 30 118 34 130 31 C142 28 150 19 162 21 C174 23 182 27 194 24 C206 21 214 13 226 14 C238 15 246 19 258 16 C270 13 278 7 290 9 C302 11 310 13 322 10 C334 7 348 5 360 4 L360 58 L0 58 Z"
                        fill="url(#loginArea)"
                      />
                      <path
                        d="M0 42 C12 41 22 37 34 38 C46 39 54 43 66 40 C78 37 86 28 98 29 C110 30 118 34 130 31 C142 28 150 19 162 21 C174 23 182 27 194 24 C206 21 214 13 226 14 C238 15 246 19 258 16 C270 13 278 7 290 9 C302 11 310 13 322 10 C334 7 348 5 360 4"
                        fill="none"
                        stroke="url(#loginLine)"
                        strokeWidth="5"
                        strokeOpacity="0.16"
                        strokeLinecap="round"
                      />
                      <path
                        d="M0 42 C12 41 22 37 34 38 C46 39 54 43 66 40 C78 37 86 28 98 29 C110 30 118 34 130 31 C142 28 150 19 162 21 C174 23 182 27 194 24 C206 21 214 13 226 14 C238 15 246 19 258 16 C270 13 278 7 290 9 C302 11 310 13 322 10 C334 7 348 5 360 4"
                        fill="none"
                        stroke="url(#loginLine)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent motion-safe:animate-sheen" />
                    <span className="absolute right-[6px] top-[9px] h-2 w-2 rounded-full bg-brand-500 shadow-[0_0_0_3px_#fff,0_0_0_6px_rgba(91,91,245,0.14)]" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
                    <span>近 30 天 Token 用量</span>
                    <b className="font-semibold tabular-nums text-ink-soft">162.4 亿</b>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] text-ink-muted">活跃 Agent</div>
                      <div className="mt-0.5 bg-gradient-to-br from-brand-600 to-brand-500 bg-clip-text font-display text-[15px] font-extrabold tabular-nums text-transparent">35</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-ink-muted">Runtime 在线</div>
                      <div className="mt-0.5 font-display text-[15px] font-extrabold tabular-nums text-[#B45309]">18 / 42</div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-[9px] border-t border-black/[0.06] pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-muted">工作区</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-brand-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        2 个 · 全部可读
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-muted">近 30 天任务</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E]">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        5,193 次 · 成功率 96.4%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-[18px] -right-4 flex items-center gap-1.5 rounded-xl border border-black/[0.07] bg-white/[0.86] px-[11px] py-[7px] text-[10px] text-ink-muted shadow-soft backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
                访问模式 <b className="font-bold text-ink-soft">只读</b>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-ink-faint">© 2026 Multica Console. 独立管理控制台 · 仅只读访问。</div>
        </aside>

        {/* Right login form */}
        <main className="relative flex items-center justify-center px-6 py-8 sm:px-8">
          <div className="relative w-full max-w-[392px]">
            <div className="rounded-[29px] bg-gradient-to-b from-[rgba(91,91,245,0.42)] via-[rgba(17,19,24,0.07)] to-[rgba(17,19,24,0.04)] p-px shadow-lift">
              <div className="rounded-[28px] bg-white/90 p-8 backdrop-blur-xl">
                <div className="mb-8 flex items-center gap-3 lg:hidden">
                  <BrandLockup compact />
                </div>

                <div className="inline-flex items-center gap-[7px] text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                  Welcome back
                </div>
                <h1 className="mt-2.5 font-display text-[29px] font-extrabold leading-[1.15] tracking-[-0.04em] text-ink">欢迎回来</h1>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-muted">
                  使用独立管理员账号登录 Multica 控制台，与 Multica 用户登录分离。
                </p>

                <form onSubmit={submit} className="mt-6 space-y-4">
                  <div className="space-y-[7px]">
                    <label htmlFor="login-username" className="text-xs font-bold text-ink-soft">
                      用户名
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                      <Input
                        id="login-username"
                        className="h-[46px] rounded-[14px] border-black/10 pl-[42px] pr-4 text-sm focus-visible:border-brand-400 focus-visible:ring-4 focus-visible:ring-brand-500/10"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="请输入用户名"
                        autoComplete="username"
                        autoFocus
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-[7px]">
                    <label htmlFor="login-password" className="text-xs font-bold text-ink-soft">
                      密码
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                      <Input
                        id="login-password"
                        className="h-[46px] rounded-[14px] border-black/10 pl-[42px] pr-11 text-sm focus-visible:border-brand-400 focus-visible:ring-4 focus-visible:ring-brand-500/10"
                        type={showPwd ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="请输入管理员密码"
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint transition hover:bg-black/[0.045] hover:text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
                        aria-label={showPwd ? "隐藏密码" : "显示密码"}
                      >
                        {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[rgba(185,28,28,0.14)] bg-[#FEF2F2] px-3 py-2.5 text-xs leading-relaxed text-[#B91C1C]"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="font-medium">{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="group mt-1 inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] bg-gradient-to-b from-brand-500 to-brand-600 text-[14.5px] font-bold tracking-[-0.01em] text-white shadow-[0_12px_26px_-12px_rgba(91,91,245,0.75),inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.99] disabled:pointer-events-none disabled:opacity-45"
                  >
                    {busy ? "登录中..." : "进入控制台"}
                    {!busy && <ArrowRight className="h-[17px] w-[17px] transition-transform group-hover:translate-x-0.5" />}
                  </button>
                </form>

                <div className="mt-[22px] border-t border-black/[0.06] pt-4 text-center">
                  <div className="text-[11.5px] text-ink-muted">忘记密码或登录遇到问题？请联系系统管理员</div>
                  <div className="mt-[9px] flex items-start justify-center gap-[7px] text-[11px] leading-[1.55] text-ink-faint">
                    <ShieldCheck className="mt-px h-[13px] w-[13px] shrink-0 text-[#059669]" />
                    <span>只读访问：不修改 Multica 任何数据；会话 Cookie 仅通过 HTTPS 发送；登录失败过多会被暂时限流。</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
