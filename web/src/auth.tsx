import { createContext, useContext } from "react";

export interface AdminUser {
  id: string;
  username: string;
  role: string;
  permissions: string[];
}

export interface PagePermission {
  key: string;
  label: string;
  path: string;
}

// Keep in sync with pagePermissions in server/auth.go.
export const PAGE_PERMISSIONS: PagePermission[] = [
  { key: "overview", label: "概览", path: "/" },
  { key: "rankings", label: "排行榜", path: "/rankings" },
  { key: "usage", label: "用量", path: "/usage" },
  { key: "workspaces", label: "工作区", path: "/workspaces" },
  { key: "users", label: "用户", path: "/users" },
  { key: "agents", label: "Agent", path: "/agents" },
  { key: "skills", label: "Skill", path: "/skills" },
  { key: "runtimes", label: "运行时", path: "/runtimes" },
  { key: "accounts", label: "账号管理", path: "/accounts" },
];

// Operation-level permissions that can be granted in addition to page access.
export const ACTION_PERMISSIONS: { key: string; label: string }[] = [
  { key: "agent_delete", label: "删除已归档 Agent" },
];

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "超级管理员",
  user: "普通用户",
};

export function hasPermission(user: AdminUser | null | undefined, perm: string) {
  return !!user?.permissions?.includes(perm);
}

export function isSuperAdmin(user: AdminUser | null | undefined) {
  return user?.role === "super_admin";
}

export function permissionLabel(key: string) {
  return (
    PAGE_PERMISSIONS.find((p) => p.key === key)?.label ??
    ACTION_PERMISSIONS.find((p) => p.key === key)?.label ??
    key
  );
}

export function canDeleteAgent(user: AdminUser | null | undefined) {
  return hasPermission(user, "agents") && hasPermission(user, "agent_delete");
}

export function firstPermittedPath(user: AdminUser | null | undefined) {
  for (const p of PAGE_PERMISSIONS) {
    if (hasPermission(user, p.key) && (p.key !== "accounts" || isSuperAdmin(user))) {
      return p.path;
    }
  }
  return null;
}

export const AuthContext = createContext<{
  user: AdminUser | null;
  setUser: (u: AdminUser | null) => void;
}>({ user: null, setUser: () => {} });

export function useAuth() {
  return useContext(AuthContext);
}
