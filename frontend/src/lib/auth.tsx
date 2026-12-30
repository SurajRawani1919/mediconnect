import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, token } from "./api";
import type { Role, Session, User } from "./types";

export const ROLE_NAMES: Record<Role, string> = { super_admin: "Super admin", owner: "Pharmacy owner", pharmacist: "Registered pharmacist (demo)", staff: "Pharmacy staff", customer: "Customer" };

/** What the interface offers. The API checks every one of these again. */
const CAN = {
  dashboard: ["super_admin", "owner", "pharmacist", "staff"],
  addPharmacy: ["super_admin"],
  editPharmacy: ["super_admin", "owner"],
  editLicence: ["super_admin"],
  editPharmacists: ["super_admin", "owner"],
  editMedicines: ["super_admin"],
  editStock: ["super_admin", "owner", "pharmacist"],
  audit: ["super_admin", "owner"],
  team: ["super_admin", "owner"],
  messages: ["super_admin"],
} satisfies Record<string, Role[]>;
export type Permission = keyof typeof CAN;
export const can = (user: User | null, what: Permission) => !!user && (CAN[what] as Role[]).includes(user.role);

interface Auth { user: User | null; ready: boolean; start: (s: Session) => void; setUser: (u: User) => void; signOut: () => void }
const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!token.get());
  const signOut = useCallback(() => { token.set(null); setUser(null); }, []);
  const start = useCallback((s: Session) => { token.set(s.access_token); setUser(s.user); }, []);

  useEffect(() => {
    window.addEventListener("mc:signed-out", signOut);
    if (token.get()) api<User>("GET", "/auth/me").then(setUser, () => undefined).finally(() => setReady(true));
    return () => window.removeEventListener("mc:signed-out", signOut);
  }, [signOut]);

  const value = useMemo(() => ({ user, ready, start, setUser, signOut }), [user, ready, start, signOut]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error("useAuth needs AuthProvider");
  return auth;
}
