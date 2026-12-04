import { choosePersonAction } from "@/app/actions";
import { currentPerson, requireAuth } from "@/lib/auth";
import { listPeople } from "@/lib/data";
import { Avatar } from "@/components/ui";

export default async function WhoPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await requireAuth();
  const { next } = await searchParams;
  const people = listPeople();
  const me = await currentPerson();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-center type-headline-l text-on-surface">Who’s planning dinner?</h1>
      <p className="mt-2 text-center type-body-l text-on-surface-variant">This phone will remember you. Switch any time from the top of the app.</p>
      <div className="mt-8 grid grid-cols-2 gap-4">
        {people.map((p) => (
          <form key={p.id} action={choosePersonAction}>
            <input type="hidden" name="personId" value={p.id} />
            <input type="hidden" name="next" value={next ?? "/"} />
            <button
              className={`state-layer flex w-full flex-col items-center gap-3 rounded-xl p-5 transition-transform duration-300 ease-spring active:scale-95 ${me?.id === p.id ? "bg-secondary-container text-on-secondary-container ring-2 ring-primary ring-inset" : "bg-surface-container-lowest text-on-surface"}`}
            >
              <Avatar person={p} size="lg" />
              <span className="type-title-l">{p.name}</span>
            </button>
          </form>
        ))}
      </div>
    </main>
  );
}
