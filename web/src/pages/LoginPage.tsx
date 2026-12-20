import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Sparkles, User } from "lucide-react";
import { apiPost } from "@/lib/api";
import type { AdminUser } from "@/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[600px] w-[600px] rounded-full bg-brand-400/25 blur-[140px]" />
        <div className="absolute -right-40 bottom-[-160px] h-[620px] w-[620px] rounded-full bg-teal-300/30 blur-[140px]" />
        <div className="absolute left-1/2 top-1/3 h-[380px] w-[380px] rounded-full bg-amber-200/40 blur-[120px]" />
        <div className="grain absolute inset-0 opacity-60" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1360px] items-center p-4 md:p-8">
        <div className="grid w-full gap-4 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6">
          {/* Showcase panel */}
          <div className="relative hidden min-h-[680px] flex-col justify-between overflow-hidden rounded-[36px] bg-ink p-10 text-white shadow-[0_40px_100px_-40px_rgba(17,19,24,0.8)] lg:flex">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -right-24 -top-24 h-96 w-96 animate-float rounded-full bg-brand-500/40 blur-[90px]" />
              <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-teal-400/25 blur-[100px]" />
              <div className="absolute right-10 top-1/3 h-40 w-40 rounded-full border border-white/10" />
              <div className="absolute right-16 top-[38%] h-64 w-64 rounded-full border border-white/[0.06]" />
              <div className="grain absolute inset-0 opacity-30" />
            </div>

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-acid via-mint to-brand-400 font-display text-lg font-extrabold text-ink">
                  M
                </div>
                <div>
                  <div className="font-display text-sm font-bold">Multica Console</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">multica.i94m.com</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/60 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Read Only
              </span>
            </div>

            <div className="relative z-10">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-acid backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> 独立只读管理控制台
              </div>
              <h1 className="max-w-[560px] font-display text-[46px] font-extrabold leading-[1.08] tracking-[-0.045em]">
                看清每一次
                <br />
                <span className="bg-gradient-to-r from-acid via-mint to-skyx bg-clip-text text-transparent">Token 流动</span>
                <br />与 Agent 运行。
              </h1>
              <p className="mt-5 max-w-[440px] text-sm leading-relaxed text-white/55">
                跨工作区汇总用量、任务、成员、Agent、Skill 与运行时状态，只读访问，不干扰 Multica 主站。
              </p>
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-3">
              {[
                { label: "累计 Token", value: "162 亿+", hint: "近 30 天", tone: "from-brand-500/25" },
                { label: "活跃 Agent", value: "35", hint: "2 个工作区", tone: "from-teal-400/20" },
                { label: "Runtime 在线", value: "18/42", hint: "实时心跳", tone: "from-amber-300/20" },
              ].map((s) => (
                <div
                  key={s.label}
                  className={`rounded-3xl border border-white/10 bg-gradient-to-br ${s.tone} to-white/[0.03] p-4 backdrop-blur`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">{s.label}</div>
                  <div className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em]">{s.value}</div>
                  <div className="mt-0.5 text-[10px] text-white/40">{s.hint}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Login form */}
          <div className="flex min-h-[620px] flex-col justify-center rounded-[36px] border border-white/70 bg-white/85 p-7 shadow-lift backdrop-blur-xl md:p-11">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-acid via-mint to-brand-400 font-display text-lg font-extrabold text-ink">
                M
              </div>
              <div>
                <div className="font-display text-sm font-bold">Multica Console</div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">multica.i94m.com</div>
              </div>
            </div>

            <div className="mb-8">
              <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-brand-600">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Welcome back
              </div>
              <h2 className="font-display text-[34px] font-extrabold leading-tight tracking-[-0.04em]">登录控制台</h2>
              <p className="mt-2 text-sm text-ink-muted">使用独立管理员账号访问，与 Multica 用户登录分离。</p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-ink-soft">用户名</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <Input
                    className="h-12 rounded-2xl pl-11 text-[15px]"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-ink-soft">密码</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <Input
                    className="h-12 rounded-2xl pl-11 pr-11 text-[15px]"
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="输入管理员密码"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint transition hover:bg-black/[0.04] hover:text-ink"
                    aria-label={showPwd ? "隐藏密码" : "显示密码"}
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-2xl border border-red-100 bg-red-50/70 px-4 py-3 text-xs font-medium text-red-600">
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" className="mt-2 h-12 w-full text-[15px]" disabled={busy}>
                {busy ? "登录中..." : "进入控制台"}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="mt-8 flex items-start gap-2.5 rounded-2xl bg-black/[0.03] p-4 text-[11px] leading-relaxed text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>只读访问：不修改 Multica 任何数据；会话 Cookie 仅通过 HTTPS 发送；登录失败过多会被暂时限流。</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
