"use client";

import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";

/** M3 circular progress indicator in the current text colour: for waits inside buttons and rows. */
export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}

/**
 * M3 Expressive loading indicator: a shape that turns and morphs, for whole-screen waits under ~5 seconds.
 * Pass a label so screen readers hear what is loading.
 */
export function LoadingIndicator({ label = "Loading", size = 48 }: { label?: string; size?: number }) {
  return (
    <span role="progressbar" aria-label={label} className="inline-flex items-center justify-center rounded-full bg-primary-container" style={{ width: size, height: size }}>
      <span className="loading-shape bg-primary" style={{ width: size * 0.6, height: size * 0.6 }} />
    </span>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * Submit button for a server-action form: while the action runs it keeps its size,
 * swaps its label for a spinner and can't be tapped twice.
 */
export function SubmitButton({ children, className = "", disabled, ...rest }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} className={`relative ${className}`} disabled={disabled || pending} aria-busy={pending}>
      {/* Hidden, not removed, so the button keeps its size while the spinner shows. */}
      <span className={pending ? "invisible" : undefined}>{children}</span>
      {pending && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}

/** Put inside a <Link>: spins while that link's page is on its way. */
export function LinkSpinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return pending ? <Spinner className={className} /> : null;
}

const searchBar =
  "flex h-14 items-center gap-1 rounded-full bg-surface-container-high pr-1 pl-4 text-on-surface focus-within:ring-2 focus-within:ring-primary";
const searchInput = "h-full min-w-0 flex-1 bg-transparent px-2 type-body-l outline-none placeholder:text-on-surface-variant";
const searchGo = "state-layer inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-on-surface-variant";

function SearchIcon() {
  return <span aria-hidden className="icon text-on-surface-variant">search</span>;
}
function GoButton({ pending }: { pending: boolean }) {
  return (
    <button className={searchGo} disabled={pending} aria-busy={pending} aria-label="Search">
      {pending ? <Spinner className="h-5 w-5 text-primary" /> : <span aria-hidden className="icon">arrow_forward</span>}
    </button>
  );
}

/** The Walmart search bar on the pick page: the button spins until the new results show. */
export function WalmartSearch({ itemKey, week, name, q }: { itemKey: string; week: string; name: string; q: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useState(q);

  return (
    <form
      className={`mt-5 ${searchBar}`}
      action="/shop/pick"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const params = new URLSearchParams({ key: itemKey, week, name, q: value.trim() });
        start(() => router.push(`/shop/pick?${params.toString()}`));
      }}
    >
      {/* Without JavaScript the form still works as a normal GET. */}
      <input type="hidden" name="key" value={itemKey} />
      <input type="hidden" name="week" value={week} />
      <input type="hidden" name="name" value={name} />
      <SearchIcon />
      <input name="q" type="search" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Search Walmart" placeholder="Search Walmart" className={searchInput} />
      <GoButton pending={pending} />
    </form>
  );
}

/** A GET search bar (e.g. Recipes): the button spins until the new results show. */
export function SearchBox({ path, params, name, value: initial, placeholder }: {
  path: string;
  params: Record<string, string>;
  name: string;
  value: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useState(initial);
  return (
    <form
      className={searchBar}
      action={path}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const qs = new URLSearchParams({ ...params, [name]: value.trim() });
        start(() => router.push(`${path}?${qs.toString()}`));
      }}
    >
      {Object.entries(params).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SearchIcon />
      <input name={name} type="search" value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder ?? "Search"} className={searchInput} />
      <GoButton pending={pending} />
    </form>
  );
}
