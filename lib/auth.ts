import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { DATA_DIR } from "./db";
import { getPerson, type Person } from "./data";

// One shared family password, then a "who's browsing?" picker. No per-person logins.

export const AUTH_COOKIE = "fd_auth";
export const PERSON_COOKIE = "fd_person";
const ONE_YEAR = 60 * 60 * 24 * 365;

function familyPassword(): string {
  const pw = process.env.FAMILY_PASSWORD;
  if (!pw) throw new Error("FAMILY_PASSWORD is not set. Add it to .env.local.");
  return pw.trim().toLowerCase();
}

let cachedSecret: string | undefined;
function secret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (cachedSecret) return cachedSecret;
  const file = path.join(DATA_DIR, "auth-secret.txt");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString("hex"));
  cachedSecret = fs.readFileSync(file, "utf8").trim();
  return cachedSecret;
}

// Changing the password changes the token, which signs everyone out.
function sessionToken(): string {
  return crypto.createHmac("sha256", secret()).update("family:" + familyPassword()).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export async function isAuthed(): Promise<boolean> {
  const c = (await cookies()).get(AUTH_COOKIE)?.value;
  return !!c && safeEqual(c, sessionToken());
}

export async function requireAuth() {
  if (!(await isAuthed())) redirect("/login");
}

export async function currentPerson(): Promise<Person | undefined> {
  const id = Number((await cookies()).get(PERSON_COOKIE)?.value);
  return Number.isInteger(id) && id > 0 ? getPerson(id) : undefined;
}

export async function requirePerson(): Promise<Person> {
  await requireAuth();
  const p = await currentPerson();
  if (!p) redirect("/who");
  return p;
}

// ----- Login lockout -----
// 10 wrong tries locks that address for 15 minutes. Because the app can be reached from the
// internet (Tailscale Funnel), there is also a family-wide limit: 30 wrong tries in an hour from
// anywhere locks the password screen for everyone for 15 minutes. Phones already signed in keep working.

const attempts = new Map<string, { fails: number; lockedUntil: number }>();
const MAX_FAILS = 10;
const LOCK_MS = 15 * 60 * 1000;
const GLOBAL_MAX_FAILS = 30;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
let globalFails: number[] = [];
let globalLockedUntil = 0;

export type LoginResult = { ok: true } | { ok: false; error: string };

function lockedMessage(until: number, now: number): LoginResult {
  const mins = Math.ceil((until - now) / 60000);
  return { ok: false, error: `Too many wrong tries. Try again in ${mins} min.` };
}

export async function tryLogin(password: string, ip: string): Promise<LoginResult> {
  const now = Date.now();
  if (globalLockedUntil > now) return lockedMessage(globalLockedUntil, now);
  const a = attempts.get(ip) ?? { fails: 0, lockedUntil: 0 };
  if (a.lockedUntil > now) return lockedMessage(a.lockedUntil, now);
  if (password.trim().toLowerCase() !== familyPassword()) {
    a.fails += 1;
    if (a.fails >= MAX_FAILS) {
      a.fails = 0;
      a.lockedUntil = now + LOCK_MS;
    }
    attempts.set(ip, a);
    globalFails = [...globalFails.filter((t) => t > now - GLOBAL_WINDOW_MS), now];
    if (globalFails.length >= GLOBAL_MAX_FAILS) {
      globalFails = [];
      globalLockedUntil = now + LOCK_MS;
    }
    return { ok: false, error: "That's not the family password." };
  }
  attempts.delete(ip);
  (await cookies()).set(AUTH_COOKIE, sessionToken(), await cookieOptions());
  return { ok: true };
}

/** Cookies are marked Secure when the phone reached us over HTTPS (the Tailscale address). */
async function cookieOptions() {
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  return { httpOnly: true, sameSite: "lax" as const, secure, maxAge: ONE_YEAR, path: "/" };
}

export async function setPersonCookie(id: number) {
  (await cookies()).set(PERSON_COOKIE, String(id), await cookieOptions());
}

export async function signOut() {
  const c = await cookies();
  c.delete(AUTH_COOKIE);
  c.delete(PERSON_COOKIE);
}
