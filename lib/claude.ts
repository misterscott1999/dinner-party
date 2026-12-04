// Ask Claude (via Claude Code on this PC, signed in to the owner's Claude account) for structured answers. Server-only.
//
// Safety: what we send can include text from the internet (video captions, pasted recipes), so Claude runs
// with NO tools (can't run commands, read files or browse), no MCP servers, no plugins/hooks/CLAUDE.md
// (--safe-mode), from an empty folder, and must answer in a JSON shape we check again on our side.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DATA_DIR } from "./db";

/** Fast and cheap for suggestions and text; images go to the same model unless it proves sloppy. */
export const CLAUDE_MODEL = { text: "haiku", image: "haiku" } as const;

const WORK_DIR = path.join(DATA_DIR, "claude-work");
const MAX_AT_ONCE = 2;
const MAX_PER_HOUR = 60; // a family won't come close; stops a runaway loop or a stranger with the password

let bin: string | null | undefined;

/** Find Claude Code: CLAUDE_BIN, a standalone install, PATH, then the newest copy bundled with the desktop app. */
export function claudeBin(): string | null {
  if (bin && fs.existsSync(bin)) return bin;
  const candidates: string[] = [];
  if (process.env.CLAUDE_BIN) candidates.push(process.env.CLAUDE_BIN);
  candidates.push(path.join(os.homedir(), ".local", "bin", "claude.exe"), path.join(os.homedir(), ".local", "bin", "claude"));
  try {
    const found = execFileSync(process.platform === "win32" ? "where" : "which", ["claude"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    candidates.push(...found.split(/\r?\n/).map((s) => s.trim()).filter((s) => /\.exe$|\/claude$/i.test(s)));
  } catch {
    // not on PATH
  }
  // The desktop app keeps its copy in a versioned folder: Claude-Data/<profile>/claude-code/<version>/<hash>/claude.exe
  const local = process.env.LOCALAPPDATA;
  if (local) {
    const bundled: { file: string; mtime: number }[] = [];
    const base = path.join(local, "Claude-Data");
    for (const profile of safeList(base)) {
      const cc = path.join(base, profile, "claude-code");
      for (const ver of safeList(cc)) for (const hash of safeList(path.join(cc, ver))) {
        const file = path.join(cc, ver, hash, "claude.exe");
        try {
          bundled.push({ file, mtime: fs.statSync(file).mtimeMs });
        } catch {
          // not there
        }
      }
    }
    candidates.push(...bundled.sort((a, b) => b.mtime - a.mtime).map((b) => b.file));
  }
  bin = candidates.find((c) => fs.existsSync(c)) ?? null;
  return bin;
}

function safeList(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

export const claudeReady = () => claudeBin() !== null;

// ---------- Limits ----------

let running = 0;
const waiting: (() => void)[] = [];
const recent: number[] = [];

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  while (recent.length && recent[0] < now - 3600_000) recent.shift();
  if (recent.length >= MAX_PER_HOUR) throw new ClaudeError("Claude has been asked a lot this hour. Try again a bit later.");
  recent.push(now);
  if (running >= MAX_AT_ONCE) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

export class ClaudeError extends Error {}

// ---------- Asking ----------

export type ClaudeImage = { mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; base64: string };

/**
 * Ask Claude for an answer shaped like `schema`. Resolves to the parsed object (still check it).
 * Throws ClaudeError with a family-friendly message when Claude isn't available or doesn't answer.
 */
export async function askClaude<T>(opts: {
  system: string;
  prompt: string;
  schema: object;
  images?: ClaudeImage[];
  timeoutMs?: number;
}): Promise<T> {
  const exe = claudeBin();
  if (!exe) throw new ClaudeError("Claude isn't set up on the home computer.");
  fs.mkdirSync(WORK_DIR, { recursive: true });

  const model = opts.images?.length ? CLAUDE_MODEL.image : CLAUDE_MODEL.text;
  const args = [
    "-p",
    "--model", model,
    "--tools", "",
    "--strict-mcp-config",
    "--safe-mode",
    "--no-session-persistence",
    "--permission-prompts", "none",
    "--input-format", "stream-json",
    "--output-format", "stream-json",
    "--verbose",
    "--system-prompt", opts.system,
    "--json-schema", JSON.stringify(opts.schema),
  ];
  const content = [
    ...(opts.images ?? []).map((img) => ({ type: "image", source: { type: "base64", media_type: img.mediaType, data: img.base64 } })),
    { type: "text", text: opts.prompt },
  ];
  const message = JSON.stringify({ type: "user", message: { role: "user", content } }) + "\n";

  return slot(
    () =>
      new Promise<T>((resolve, reject) => {
        const child = spawn(exe, args, { cwd: WORK_DIR, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
        let out = "";
        let err = "";
        const timer = setTimeout(() => {
          child.kill();
          reject(new ClaudeError("Claude took too long. Try again."));
        }, opts.timeoutMs ?? 90_000);
        child.stdout.on("data", (d) => (out += d));
        child.stderr.on("data", (d) => (err += d));
        child.on("error", (e) => {
          clearTimeout(timer);
          console.error(`[claude] couldn't start: ${e.message}`);
          reject(new ClaudeError("Couldn't start Claude on the home computer."));
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          const result = out
            .split("\n")
            .map((l) => {
              try {
                return JSON.parse(l) as { type?: string; is_error?: boolean; structured_output?: T; result?: string };
              } catch {
                return null;
              }
            })
            .find((j) => j?.type === "result");
          if (result && !result.is_error && result.structured_output) return resolve(result.structured_output);
          console.error(`[claude] exit ${code}: ${(result?.result ?? err ?? "").toString().slice(0, 400)}`);
          const limit = /limit|quota|usage/i.test(String(result?.result ?? err));
          reject(new ClaudeError(limit ? "Claude's usage limit is reached for now. Try again later." : "Claude didn't answer properly. Try again."));
        });
        child.stdin.end(message);
      }),
  );
}

// ---------- Small helpers for checking answers ----------

export const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export const textList = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v) ? v.map((x) => text(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];
export const wholeNumber = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;
