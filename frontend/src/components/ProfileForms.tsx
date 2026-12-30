import { useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Session, User } from "../lib/types";
import { RecordForm, useToast } from "./ui";

export function ProfileForms() {
  const { user, setUser, start } = useAuth(), toast = useToast(), [turn, setTurn] = useState(0);
  if (!user) return null;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="panel p-6"><h3 className="h-panel mb-5">Name</h3>
        <RecordForm columns={false} submit="Save name" values={{ name: user.name, email: user.email }} onSubmit={async (v) => { setUser(await api<User>("PATCH", "/auth/me", { name: v.name })); toast("Name saved"); }}
          fields={[{ name: "name", label: "Your name", autoComplete: "name", maxLength: 120 }, { name: "email", label: "Email", type: "email", disabled: true, hint: "Your email is your sign-in and cannot be changed here" }]} />
      </section>
      <section className="panel p-6"><h3 className="h-panel mb-5">Password</h3>
        <RecordForm key={turn} columns={false} submit="Change password" onSubmit={async (v) => { start(await api<Session>("POST", "/auth/password", v)); setTurn(turn + 1); toast("Password changed. Other sessions are signed out"); }}
          fields={[{ name: "current", label: "Current password", type: "password", autoComplete: "current-password" }, { name: "new", label: "New password", type: "password", autoComplete: "new-password", minLength: 10, maxLength: 128, hint: "At least 10 characters" }]} />
      </section>
    </div>
  );
}
