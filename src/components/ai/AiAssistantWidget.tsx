"use client";

import { useState } from "react";
import { Bot, LoaderCircle, MessageSquare, Send, Sparkles, X } from "lucide-react";
import { apiFetchJson, getAnyAuthToken } from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";

type ChatMessage = {
  sender: "user" | "assistant";
  message: string;
  isDemo?: boolean;
};

export default function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState("");
  const [modeLabel, setModeLabel] = useState("DEMO MODE (Rule-based assistant)");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "assistant",
      message:
        "Hello! Ask me about SBS franchise plans (₹1L–₹20L), application steps, document requirements, or partner support.",
      isDemo: true,
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", message: text }]);
    setSending(true);

    try {
      const data = await apiFetchJson<{
        success?: boolean;
        sessionKey?: string;
        isDemo?: boolean;
        modeLabel?: string;
        reply?: string;
      }>("/api/ai-assistant.php", {
        method: "POST",
        token: getAnyAuthToken(),
        body: { message: text, sessionKey },
      });
      if (data.sessionKey) setSessionKey(data.sessionKey);
      if (data.modeLabel) setModeLabel(data.modeLabel);
      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          message: data.reply || "No reply returned.",
          isDemo: data.isDemo,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          message: friendlyErrorMessage(
            err,
            "/api/ai-assistant.php",
            "Unable to reach AI Partner Assistant."
          ),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full border border-gold-400/60 bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-card-hover transition hover:bg-navy-800"
          aria-label="Open AI Partner Assistant"
        >
          <Bot className="size-5 text-gold-400" />
          <span className="hidden sm:inline">AI Partner Assistant</span>
        </button>
      ) : (
        <div className="flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-card border border-line bg-white shadow-card-hover">
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-gold-400" />
              <div>
                <p className="text-sm font-bold leading-tight">
                  SBS AI Partner Assistant
                </p>
                <p className="text-[0.65rem] text-gold-300">{modeLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-white/80 hover:bg-white/10"
              aria-label="Close assistant"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex max-h-80 min-h-[220px] flex-col gap-2.5 overflow-y-auto bg-surface p-3.5 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={
                  m.sender === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-royal-600 px-3.5 py-2 text-white"
                    : "mr-auto max-w-[90%] rounded-2xl rounded-bl-sm border border-line bg-white px-3.5 py-2 text-navy-900"
                }
              >
                <p className="whitespace-pre-wrap text-xs leading-relaxed sm:text-sm">
                  {m.message}
                </p>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <LoaderCircle className="size-3.5 animate-spin" />
                Thinking...
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-line bg-white px-3 pt-2">
            {["Investment plans?", "Required documents?", "How to apply?"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-royal-200 bg-royal-50 px-2.5 py-1 text-[0.68rem] font-semibold text-royal-700 hover:bg-royal-100"
              >
                <MessageSquare className="mr-1 inline size-2.5" />
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-line bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about plans, ROI, documents..."
              className="flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-navy-900 outline-none focus:border-royal-600 sm:text-sm"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-royal-600 text-white transition hover:bg-royal-700 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
