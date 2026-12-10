"use client";

import { useState } from "react";
import { sentToCartAction, undoSentAction } from "@/app/actions";
import { Icon, btnBig, btnGhost, btnText, btnTonalBig } from "@/components/ui";

/** Share a ready-made message (with its links inside) by share sheet, text message or clipboard. */
export default function ShareLink({
  message,
  openUrl,
  openLabel,
  openIsCart = false,
  sent,
}: {
  message: string;
  openUrl: string;
  openLabel: string;
  /** The open link is the add-to-cart link: make it the main button, for ordering from this phone. */
  openIsCart?: boolean;
  /** What's in the cart link: once it's opened or shared, those items come off the Shop list. */
  sent?: { week: string; keys: string[] };
}) {
  const [copied, setCopied] = useState(false);
  const [marked, setMarked] = useState<string | null>(null); // stamp from the server, for undo
  const [undone, setUndone] = useState(false);

  async function markSent() {
    if (!sent || marked) return;
    setUndone(false);
    const res = await sentToCartAction(sent);
    if ("at" in res) setMarked(res.at);
  }

  async function undo() {
    if (!sent || !marked) return;
    await undoSentAction({ ...sent, at: marked });
    setMarked(null);
    setUndone(true);
  }

  async function share() {
    void markSent();
    if (navigator.share) {
      try {
        await navigator.share({ title: "Walmart list", text: message });
        return;
      } catch {
        // cancelled; fall through to copy
      }
    }
    await copy();
  }

  async function copy() {
    void markSent();
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Older browsers / plain-http: select-and-copy fallback
      const ta = document.createElement("textarea");
      ta.value = message;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const open = (
    <a href={openUrl} target="_blank" rel="noreferrer" className={openIsCart ? btnBig : btnGhost} onClick={() => { if (openIsCart) void markSent(); }}>
      <Icon name={openIsCart ? "add_shopping_cart" : "open_in_new"} size={openIsCart ? 24 : 18} />
      {openLabel}
    </a>
  );

  return (
    <div className="mt-4 grid gap-2">
      {openIsCart && open}
      <button onClick={share} className={openIsCart ? btnTonalBig : btnBig}><Icon name="share" /> Share the link</button>
      <div className="grid grid-cols-2 gap-2">
        <a href={`sms:?&body=${encodeURIComponent(message)}`} className={btnGhost} onClick={() => void markSent()}><Icon name="send" size={18} /> Text it</a>
        <button onClick={copy} className={btnGhost}><Icon name={copied ? "check" : "content_paste"} size={18} /> {copied ? "Copied" : "Copy"}</button>
      </div>
      {!openIsCart && open}
      {marked && (
        <div className="mt-2 flex items-center gap-2 rounded-md bg-gf-ok-container py-1 pr-1 pl-3 type-body-m text-on-gf-ok-container" role="status">
          <Icon name="check_circle" size={20} />
          <p className="flex-1">Marked as bought, so {sent!.keys.length === 1 ? "it won’t" : "these won’t"} be on the next shopping list.</p>
          <button type="button" onClick={undo} className={btnText}>Undo</button>
        </div>
      )}
      {undone && <p className="mt-2 px-1 type-body-s text-on-surface-variant">Back on the shopping list.</p>}
    </div>
  );
}
