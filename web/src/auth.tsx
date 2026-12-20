import { createContext, useContext } from "react";

export interface AdminUser {
  id: string;
  username: string;
  role: string;
}

export const AuthContext = createContext<{
  user: AdminUser | null;
  setUser: (u: AdminUser | null) => void;
}>({ user: null, setUser: () => {} });

export function useAuth() {
  return useContext(AuthContext);
}
