// Runs once when the server starts. The nightly backup lives in Node-only code, so load it only there.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./instrumentation-node");
}
