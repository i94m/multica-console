import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ChevronDown, KeyRound, LogOut, LayoutDashboard, Trophy, ChartNoAxesCombined, PanelsTopLeft, Users, Bot, Sparkles, Server, UserCog } from "lucide-react";
import { hasPermission, isSuperAdmin, ROLE_LABELS, useAuth } from "@/auth";
import { useI18n } from "@/i18n";
import LanguageMenu from "@/components/LanguageMenu";
import { apiGet, apiPost } from "@/lib/api";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import ThemeMenu from "@/components/ThemeMenu";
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
  { to: "/", label: "概览", icon: LayoutDashboard, end: true, perm: "overview" },
  { to: "/rankings", label: "排行榜", icon: Trophy, perm: "rankings" },
  { to: "/usage", label: "用量", icon: ChartNoAxesCombined, perm: "usage" },
  { to: "/workspaces", label: "工作区", icon: PanelsTopLeft, perm: "workspaces" },
  { to: "/users", label: "用户", icon: Users, perm: "users" },
  { to: "/agents", label: "Agent", icon: Bot, perm: "agents" },
  { to: "/skills", label: "Skill", icon: Sparkles, perm: "skills" },
  { to: "/runtimes", label: "运行时", icon: Server, perm: "runtimes" },
  { to: "/accounts", label: "账号管理", icon: UserCog, perm: "accounts", superAdminOnly: true },
];

function NavLinks() {
  const { user } = useAuth();
  const { t } = useI18n();
  return (
    <>
      {navItems
        .filter((item) => (item.superAdminOnly ? isSuperAdmin(user) && hasPermission(user, item.perm) : hasPermission(user, item.perm)))
        .map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? "active" : "")}>
            <item.icon aria-hidden="true" />
            {t(item.label)}
          </NavLink>
        ))}
    </>
  );
}

export default function Layout() {
  const { user, setUser } = useAuth();
  const { t } = useI18n();
  const [pwdOpen, setPwdOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const form = useForm({ defaultValues: { current_password: "", new_password: "" } });
  const [pwdBusy, setPwdBusy] = useState(false);

  const logout = async () => {
    try {
      await apiPost("/api/auth/logout");
    } catch {
      // ignore
    }
    setUser(null);
  };

  const changePassword = async (values: { current_password: string; new_password: string }) => {
    setPwdBusy(true);
    try {
      await apiPost("/api/auth/change-password", values);
      apiGet("/api/auth/me").catch(() => {});
      toast.success(t("密码已更新"));
      form.reset();
    } catch (err: any) {
      toast.error(err?.message ?? t("修改失败"));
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
            <LanguageMenu />
            <ThemeMenu />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="account h-auto gap-2 rounded-[8px] px-1 py-0.5 font-bold"
                  aria-label={t("账户菜单")}
                >
                  <span className="avatar-sm">{(user?.username ?? "A").slice(0, 1).toUpperCase()}</span>
                  <span className="hidden max-w-[90px] truncate sm:inline">{user?.username}</span>
                  <ChevronDown className="h-3 w-3 text-ink-faint" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={10} className="w-48 min-w-0">
                <DropdownMenuLabel className="px-2.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="avatar-sm h-9 w-9 text-xs">{(user?.username ?? "A").slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-ink">{user?.username}</span>
                      <span className="mt-0.5 block text-[10px] font-medium text-ink-muted">{t(ROLE_LABELS[user?.role ?? ""] ?? user?.role ?? "")}</span>
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-1">
                  <DropdownMenuItem
                    onSelect={() => {
                      setPwdOpen(true);
                    }}
                  >
                    <KeyRound /> {t("修改密码")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      setLogoutOpen(true);
                    }}
                    className="text-danger focus:bg-danger-50 focus:text-danger [&_svg]:text-danger"
                  >
                    <LogOut /> {t("退出登录")}
                  </DropdownMenuItem>
                </div>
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
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm p-5">
          <DialogHeader>
            <DialogTitle>{t("修改密码")}</DialogTitle>
            <DialogDescription>{t("更新控制台管理员登录密码，其他已登录会话会自动失效。")}</DialogDescription>
          </DialogHeader>
          <Form {...form}>
          <form onSubmit={form.handleSubmit(changePassword)} className="space-y-4">
            <FormField control={form.control} name="current_password" rules={{ required: t("请输入当前密码") }} render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("当前密码")}
              </FormLabel>
              <FormControl><Input
                {...field}
                type="password"
                placeholder={t("请输入当前密码")}
                autoComplete="current-password"
                required
              /></FormControl>
              <FormMessage />
            </FormItem>
            )} />
            <FormField control={form.control} name="new_password" rules={{ required: t("请输入新密码"), minLength: { value: 8, message: t("新密码至少 8 位") } }} render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("新密码（至少 8 位）")}
              </FormLabel>
              <FormControl><Input
                {...field}
                type="password"
                placeholder={t("请输入至少 8 位的新密码")}
                autoComplete="new-password"
                required
                minLength={8}
              /></FormControl>
              <FormMessage />
            </FormItem>
            )} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
                {t("取消")}
              </Button>
              <Button type="submit" variant="brand" disabled={pwdBusy}>
                {pwdBusy ? t("保存中...") : t("保存")}
              </Button>
            </DialogFooter>
          </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("确认退出登录？")}</AlertDialogTitle>
            <AlertDialogDescription>{t("退出后需要重新输入账号和密码才能进入控制台。")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("取消")}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => {
                setLogoutOpen(false);
                void logout();
              }}
            >
              {t("退出登录")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
