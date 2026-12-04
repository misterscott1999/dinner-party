"use client";

import { useState } from "react";
import { Icon, btnBig, btnGhost, btnTonalBig } from "@/components/ui";

/** Share a ready-made message (with its links inside) by share sheet, text message or clipboard. */
export default function ShareLink({
  message,
  openUrl,
  openLabel,
  openIsCart = false,
}: {
  message: string;
  openUrl: string;
  openLabel: string;
  /** The open link is the add-to-cart link: make it the main button, for ordering from this phone. */
  openIsCart?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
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
    <a href={openUrl} target="_blank" rel="noreferrer" className={openIsCart ? btnBig : btnGhost}>
      <Icon name={openIsCart ? "add_shopping_cart" : "open_in_new"} size={openIsCart ? 24 : 18} />
      {openLabel}
    </a>
  );

  return (
    <div className="mt-4 grid gap-2">
      {openIsCart && open}
      <button onClick={share} className={openIsCart ? btnTonalBig : btnBig}><Icon name="share" /> Share the link</button>
      <div className="grid grid-cols-2 gap-2">
        <a href={`sms:?&body=${encodeURIComponent(message)}`} className={btnGhost}><Icon name="send" size={18} /> Text it</a>
        <button onClick={copy} className={btnGhost}><Icon name={copied ? "check" : "content_paste"} size={18} /> {copied ? "Copied" : "Copy"}</button>
      </div>
      {!openIsCart && open}
    </div>
  );
}
