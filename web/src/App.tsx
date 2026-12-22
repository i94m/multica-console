import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { AuthContext, type AdminUser, firstPermittedPath, hasPermission, isSuperAdmin, useAuth } from "@/auth";
import { useI18n } from "@/i18n";
import { LoadingBlock, PageHeader } from "@/components/ui/misc";
import LoginPage from "@/pages/LoginPage";
import Layout from "@/components/Layout";
import OverviewPage from "@/pages/OverviewPage";
import UsagePage from "@/pages/UsagePage";
import WorkspacesPage from "@/pages/WorkspacesPage";
import WorkspaceDetailPage from "@/pages/WorkspaceDetailPage";
import UsersPage from "@/pages/UsersPage";
import UserDetailPage from "@/pages/UserDetailPage";
import AgentsPage from "@/pages/AgentsPage";
import AgentDetailPage from "@/pages/AgentDetailPage";
import SkillsPage from "@/pages/SkillsPage";
import SkillDetailPage from "@/pages/SkillDetailPage";
import RuntimesPage from "@/pages/RuntimesPage";
import RankingsPage from "@/pages/RankingsPage";
import AccountsPage from "@/pages/AccountsPage";

function NoAccessPage({ message }: { message?: string }) {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader
        eyebrow="ACCESS DENIED"
        title={t("无权访问")}
        description={t(message ?? "当前账号没有访问该页面的权限，请联系超级管理员分配权限。")}
      />
      <div className="rounded-[14px] border border-dashed border-line bg-paper py-16 text-center text-xs text-ink-muted">
        {t("如需访问，请联系超级管理员在「账号管理」中为你的账号开启对应页面权限。")}
      </div>
    </div>
  );
}

function RequirePerm({ perm, children }: { perm: string; children: ReactNode }) {
  const { user } = useAuth();
  const allowed = perm === "accounts" ? isSuperAdmin(user) && hasPermission(user, "accounts") : hasPermission(user, perm);
  if (!allowed) return <NoAccessPage />;
  return <>{children}</>;
}

function HomeRoute() {
  const { user } = useAuth();
  const { t } = useI18n();
  if (hasPermission(user, "overview")) return <OverviewPage />;
  const target = firstPermittedPath(user);
  if (target && target !== "/") return <Navigate to={target} replace />;
  return <NoAccessPage message={t("当前账号尚未分配任何页面权限，请联系超级管理员在「账号管理」中分配权限。")} />;
}

export default function App() {
  const { t } = useI18n();
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
    apiGet<AdminUser>("/api/auth/me")
      .then((u) => mounted && setUser(u))
      .catch(() => mounted && setUser(null));
    const onUnauthorized = () => setUser(null);
    window.addEventListener("mc:unauthorized", onUnauthorized);
    return () => {
      mounted = false;
      window.removeEventListener("mc:unauthorized", onUnauthorized);
    };
  }, []);

  if (user === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingBlock label={t("正在加载控制台...")} />
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={(u) => setUser(u)} />;
  }

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/rankings" element={<RequirePerm perm="rankings"><RankingsPage /></RequirePerm>} />
          <Route path="/usage" element={<RequirePerm perm="usage"><UsagePage /></RequirePerm>} />
          <Route path="/workspaces" element={<RequirePerm perm="workspaces"><WorkspacesPage /></RequirePerm>} />
          <Route path="/workspaces/:id" element={<RequirePerm perm="workspaces"><WorkspaceDetailPage /></RequirePerm>} />
          <Route path="/users" element={<RequirePerm perm="users"><UsersPage /></RequirePerm>} />
          <Route path="/users/:id" element={<RequirePerm perm="users"><UserDetailPage /></RequirePerm>} />
          <Route path="/agents" element={<RequirePerm perm="agents"><AgentsPage /></RequirePerm>} />
          <Route path="/agents/:id" element={<RequirePerm perm="agents"><AgentDetailPage /></RequirePerm>} />
          <Route path="/skills" element={<RequirePerm perm="skills"><SkillsPage /></RequirePerm>} />
          <Route path="/skills/:id" element={<RequirePerm perm="skills"><SkillDetailPage /></RequirePerm>} />
          <Route path="/runtimes" element={<RequirePerm perm="runtimes"><RuntimesPage /></RequirePerm>} />
          <Route path="/accounts" element={<RequirePerm perm="accounts"><AccountsPage /></RequirePerm>} />
          <Route path="*" element={<HomeRoute />} />
        </Route>
      </Routes>
    </AuthContext.Provider>
  );
}
