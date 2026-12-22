import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import type { AdminUser } from "@/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import ThemeMenu from "@/components/ThemeMenu";
import LanguageMenu from "@/components/LanguageMenu";
import { useI18n } from "@/i18n";

function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const LOGIN_CHART = (() => {
  const W = 520;
  const H = 96;
  const padB = 10;
  const padT = 6;
  const max = 28;
  const data = [3.6, 4.2, 4.8, 4.4, 5.2, 5.9, 5.5, 6.6, 7.4, 6.9, 8.1, 8.8, 8.3, 9.4, 8.9, 10.4, 10.0, 11.2, 12.4, 11.8, 13.2, 14.6, 13.5, 15.0, 16.2, 15.5, 17.6, 19.0, 21.6, 24.6];
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, padT + (1 - v / max) * (H - padT - padB)] as [number, number]);
  const line = smoothPath(pts);
  const area = `${line} L ${W} ${H - padB} L 0 ${H - padB} Z`;
  const grid = [0.33, 0.66, 1].map((f) => padT + (H - padT - padB) * f);
  const last = pts[pts.length - 1];
  return { line, area, grid, last, H, padB };
})();

export default function LoginPage({ onLogin }: { onLogin: (user: AdminUser) => void }) {
  const { t, lang } = useI18n();
  const form = useForm({ defaultValues: { username: "", password: "" } });
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async ({ username, password }: { username: string; password: string }) => {
    setBusy(true);
    try {
      const user = await apiPost<AdminUser>("/api/auth/login", { username, password });
      onLogin(user);
    } catch (err: any) {
      toast.error(err?.message ?? t("登录失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <aside className="login-aside">
        <div className="login-ambient" aria-hidden="true" />
        <div className="login-brand">
          <span className="brand-mark">M</span>
          <span className="brand-copy">
            <strong>Multica</strong>
            <span>CONSOLE</span>
          </span>
        </div>

        <div className="login-center">
          <div className="login-copy">
            <div className="eyebrow">
              <span className="idx">00</span>
              <span className="sep">/</span>
              MULTICA CONSOLE
            </div>
            <h1>
              {t("看清每一次")} <em>{t("Token 流动")}</em>
              <br />
              {t("与 Agent 运行")}
            </h1>
            <p>{t("跨工作区汇总用量、任务、成员、Agent、Skill 与运行时状态。")}</p>
          </div>

          <div className="preview" aria-hidden="true">
            <div className="preview-aura" />
            <div className="preview-frame">
              <div className="preview-beam" />
              <div className="preview-panel">
                <div className="preview-top">
                  <div className="preview-dots">
                    <i className="on" />
                    <i />
                    <i />
                  </div>
                  <span className="kicker" style={{ fontSize: 8.5 }}>
                    INSTANCE / {t("近 30 天")}
                  </span>
                  <span className="pill positive" style={{ height: 20, fontSize: 9.5, padding: "0 8px" }}>
                    <span className="dot" />
                    {t("运行正常")}
                  </span>
                </div>
                <div className="preview-body">
                  <div className="kicker">
                    <span className="tick lime" />
                    {t("TOKEN 流量")}
                  </div>
                  <div className="preview-big">
                    <span className="n">{lang === "cn" ? "177.27" : "17.73"}</span>
                    <span className="u">{t("亿")}</span>
                    <span className="meta">
                      {t("输入 2.24 亿 · 输出 2708.2 万")}
                      <br />
                      {t("缓存读取 174.76 亿")}
                    </span>
                  </div>
                  <div className="preview-chart">
                    <svg viewBox="0 0 520 96" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="loginFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--cobalt)" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="var(--teal)" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="loginLine" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="var(--cobalt)" />
                          <stop offset="52%" stopColor="var(--sky)" />
                          <stop offset="100%" stopColor="var(--teal)" />
                        </linearGradient>
                      </defs>
                      {LOGIN_CHART.grid.map((y, i) => (
                        <line key={i} x1="0" y1={y} x2="520" y2={y} stroke="var(--line)" strokeDasharray="2 5" />
                      ))}
                      <line x1="0" y1={LOGIN_CHART.H - LOGIN_CHART.padB} x2="520" y2={LOGIN_CHART.H - LOGIN_CHART.padB} stroke="var(--line-strong)" />
                      <path className="preview-area" d={LOGIN_CHART.area} fill="url(#loginFill)" />
                      <path className="preview-line-glow" d={LOGIN_CHART.line} pathLength={1} fill="none" stroke="var(--cobalt)" strokeOpacity="0.2" strokeWidth="6" strokeLinecap="round" />
                      <path className="preview-line" d={LOGIN_CHART.line} pathLength={1} fill="none" stroke="url(#loginLine)" strokeWidth="2.2" strokeLinecap="round" />
                      <rect className="preview-dot" x={LOGIN_CHART.last[0] - 3.5} y={LOGIN_CHART.last[1] - 3.5} width="7" height="7" rx="1.5" fill="var(--lime)" stroke="var(--on-lime)" strokeWidth="1.2" />
                    </svg>
                    <span className="preview-pulse"><i /></span>
                  </div>
                  <div className="preview-grid">
                    <div className="preview-cell">
                      <div className="k">{t("RUNTIME 在线")}</div>
                      <div className="v">
                        18<small> / 41</small>
                      </div>
                    </div>
                    <div className="preview-cell">
                      <div className="k">{t("活跃 AGENT")}</div>
                      <div className="v">35</div>
                    </div>
                    <div className="preview-cell">
                      <div className="k">{t("工作区")}</div>
                      <div className="v">2</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="preview-chip">
              <i />
              <span>{t("实时聚合")}</span>
              <b>{t("30 天数据")}</b>
            </div>
          </div>
        </div>

        <div className="login-foot">
          <span>© 2026 MULTICA CONSOLE</span>
        </div>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <div className="mobile-brand">
            <span className="brand-mark" style={{ width: 30, height: 30, borderRadius: 8, fontSize: 15 }}>
              M
            </span>
            <span className="brand-copy">
              <strong>Multica</strong>
              <span>CONSOLE</span>
            </span>
          </div>
          <div className="login-card-head">
            <div className="eyebrow">
              <span className="idx">SIGN IN</span>
              <span className="sep">/</span> {t("管理员登录")}
            </div>
            <div className="flex items-center gap-1">
              <LanguageMenu />
              <ThemeMenu />
            </div>
          </div>
          <h2>{t("欢迎回来")}</h2>
          <p className="sub">{t("使用独立管理员账号登录 Multica 控制台，与 Multica 用户登录分离。")}</p>

          <Form {...form}>
          <form className="login-form" onSubmit={form.handleSubmit(submit)}>
            <FormField control={form.control} name="username" rules={{ required: t("请输入用户名") }} render={({ field }) => (
            <FormItem>
              <FormLabel>{t("用户名")}</FormLabel>
              <div className="inp-wrap">
                <User className="lead" strokeWidth={2} />
                <FormControl><Input
                  {...field}
                  className="h-11 pl-10 pr-10"
                  type="text"
                  placeholder={t("请输入用户名")}
                  autoComplete="username"
                  autoFocus
                  required
                /></FormControl>
              </div>
              <FormMessage />
            </FormItem>
            )} />
            <FormField control={form.control} name="password" rules={{ required: t("请输入密码") }} render={({ field }) => (
            <FormItem>
              <FormLabel>{t("密码")}</FormLabel>
              <div className="inp-wrap">
                <Lock className="lead" strokeWidth={2} />
                <FormControl><Input
                  {...field}
                  className="h-11 pl-10 pr-10"
                  type={showPwd ? "text" : "password"}
                  placeholder={t("请输入管理员密码")}
                  autoComplete="current-password"
                  required
                /></FormControl>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="eye"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? t("隐藏密码") : t("显示密码")}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <FormMessage />
            </FormItem>
            )} />

            <Button className="login-submit" type="submit" disabled={busy}>
              {busy ? t("登录中...") : t("进入控制台")}
              {!busy && <ArrowRight strokeWidth={2.2} />}
            </Button>
          </form>
          </Form>

          <div className="login-rule">
            <div className="help">{t("忘记密码或登录遇到问题？请联系系统管理员")}</div>
            <div className="secure">
              <ShieldCheck strokeWidth={2.2} />
              <span>{t("会话 Cookie 仅通过 HTTPS 发送；登录失败过多会被暂时限流。")}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
