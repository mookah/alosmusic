"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bot,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  actions?: { label: string; href: string }[];
};

const QUICK_PROMPTS = [
  "How do I earn money on ALOSMusic?",
  "What are the upload & artwork requirements?",
  "Guide me as a new artist",
  "How do verified play counts work?",
];

export default function AlosAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I'm ALOS AI — your musical studio guide. Ask me how to upload songs, monetize via Mobile Money & Cards, fix artwork/audio requirements, or grow your streams across Africa.",
      actions: [
        { label: "Monetize Guide", href: "/monetize" },
        { label: "Upload Song", href: "/upload" },
      ],
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking, open]);

  async function ask(question: string) {
    const clean = question.trim();
    if (!clean || thinking) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: clean },
    ]);
    setInput("");
    setThinking(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, pathname }),
      });
      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            data.reply ||
            "I couldn't process that right now. Try asking about uploads, monetization, or your profile.",
          actions: Array.isArray(data.actions) ? data.actions : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: "Connection hiccup—please try asking again in a moment.",
        },
      ]);
    } finally {
      setThinking(false);
    }
  }

  useEffect(() => {
    const onOpen = (event: Event) => {
      setOpen(true);
      const prompt = (event as CustomEvent<{ prompt?: string }>).detail?.prompt;
      if (prompt) void ask(prompt);
    };
    window.addEventListener("alos:assistant-open", onOpen);
    return () => window.removeEventListener("alos:assistant-open", onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (["/auth", "/login", "/signup"].includes(pathname)) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open ALOS AI Music Assistant"
          className="fixed bottom-[152px] right-4 z-[65] inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/40 bg-[#1a101b]/95 px-4 py-2.5 text-xs font-bold text-white shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-xl transition hover:scale-105 hover:border-[#60e1c1] md:bottom-[104px] md:right-6"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#60e1c1] text-[#081b15]">
            <Sparkles size={13} />
          </span>
          <span>Ask ALOS AI</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="ALOS AI Studio Assistant"
          className="fixed bottom-[148px] right-3 z-[85] flex h-[480px] max-h-[70dvh] w-[calc(100vw-24px)] max-w-[385px] flex-col overflow-hidden rounded-[26px] border border-white/15 bg-[#170e18]/98 text-white shadow-[0_28px_90px_rgba(0,0,0,0.8)] backdrop-blur-2xl md:bottom-[102px] md:right-6"
        >
          <header className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#34162c] to-[#190f19] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#60e1c1] text-[#081b15]">
                <Bot size={18} />
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">ALOS AI</div>
                <div className="text-[11px] text-[#60e1c1]">
                  Smart Artist &amp; Listener Guide
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close ALOS AI"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/75 hover:bg-white/15 hover:text-white"
            >
              <X size={16} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs leading-relaxed">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 ${
                    msg.role === "user"
                      ? "bg-[#60e1c1] font-medium text-[#081b15]"
                      : "border border-white/10 bg-white/[0.06] text-white/90"
                  }`}
                >
                  {msg.text}
                </div>
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((action) => (
                      <Link
                        key={action.href + action.label}
                        href={action.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#60e1c1]/30 bg-[#60e1c1]/10 px-2.5 py-1 text-[11px] font-semibold text-[#60e1c1] transition hover:bg-[#60e1c1]/20"
                      >
                        {action.label}
                        <ArrowUpRight size={12} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {thinking && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-white/70">
                <Loader2 size={13} className="animate-spin text-[#60e1c1]" />
                Thinking...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void ask(prompt)}
                className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/75 transition hover:border-[#60e1c1]/40 hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-black/30 p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about uploads, earnings, plays..."
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#60e1c1] text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-40"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
