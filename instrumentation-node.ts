import { backupIfDue } from "@/lib/backup";

declare global {
  var __backupTimer: NodeJS.Timeout | undefined;
}

// Check a minute after start (so the app is answering first), then every hour. Once per process.
if (!globalThis.__backupTimer) {
  const check = () => {
    try {
      backupIfDue();
    } catch (e) {
      console.error("[backup]", e);
    }
  };
  setTimeout(check, 60_000).unref();
  globalThis.__backupTimer = setInterval(check, 3600_000).unref();
}
