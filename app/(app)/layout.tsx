import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { inboxCount } from "@/lib/suggest";
import BottomNav from "@/components/BottomNav";
import { Avatar, Icon } from "@/components/ui";

// Every page in here needs the family password and a chosen person.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePerson();
  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 pt-[env(safe-area-inset-top)] pb-32">
      {/* Small top app bar: app name, and who is using this phone (tap to switch). */}
      <header className="flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 type-title-l text-on-surface">
          <Icon name="celebration" fill className="text-primary" />
          Dinner Party
        </Link>
        <Link href="/who" className="state-layer -mr-1 flex h-12 w-12 items-center justify-center rounded-full" title={`${me.name} · switch person`} aria-label={`${me.name}, switch person`}>
          <Avatar person={me} />
        </Link>
      </header>
      {children}
      <BottomNav dinnersBadge={inboxCount()} />
    </div>
  );
}
