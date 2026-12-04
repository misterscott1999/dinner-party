"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";
import { Notice, btnBig, input, label } from "@/components/ui";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-8 space-y-3">
      <label htmlFor="password" className={label}>Family password</label>
      <input id="password" name="password" type="password" required autoFocus autoComplete="current-password"
        autoCapitalize="none" className={input} />
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <button className={`${btnBig} w-full`} disabled={pending}>{pending ? "Checking…" : "Come on in"}</button>
    </form>
  );
}
