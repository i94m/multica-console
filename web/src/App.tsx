import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { AuthContext, type AdminUser } from "@/auth";
import { LoadingBlock } from "@/components/ui/misc";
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

export default function App() {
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
        <LoadingBlock label="正在加载控制台..." />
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
          <Route path="/" element={<OverviewPage />} />
          <Route path="/rankings" element={<RankingsPage />} />
          <Route path="/usage" element={<UsagePage />} />
          <Route path="/workspaces" element={<WorkspacesPage />} />
          <Route path="/workspaces/:id" element={<WorkspaceDetailPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/users/:id" element={<UserDetailPage />} />
          <Route path="/agents" element={<AgentsPage />} />
          <Route path="/agents/:id" element={<AgentDetailPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/skills/:id" element={<SkillDetailPage />} />
          <Route path="/runtimes" element={<RuntimesPage />} />
          <Route path="*" element={<OverviewPage />} />
        </Route>
      </Routes>
    </AuthContext.Provider>
  );
}
