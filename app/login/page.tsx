import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { Icon } from "@/components/ui";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  if (await isAuthed()) redirect("/who");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
          <Icon name="celebration" fill size={44} />
        </span>
        <h1 className="mt-4 type-display-s text-on-surface">Dinner Party</h1>
        <p className="mt-2 type-body-l text-on-surface-variant">You’re invited. What’s the password?</p>
      </div>
      <LoginForm />
    </main>
  );
}
