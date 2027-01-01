"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getToken, useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type ChatRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:5000")
)
  .replace(/\/$/, "")
  .replace(/\/api$/, "");

const GREETING: ChatMessage = {
  id: "greeting",
  role: "assistant",
  text: "Hi! I'm the Smart Waste Assistant. Ask me about waste categories, recycling guides, pickup booking, or tips to reduce waste.",
};

const SUGGESTIONS = [
  "How do I recycle plastic bottles?",
  "What waste is not accepted?",
  "How does pickup booking work?",
];

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ChatWidget() {
  const { data: session, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isSignedIn = Boolean(session?.user);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, error, open]);

  useEffect(() => {
    if (open && !isLoading && isSignedIn) {
      inputRef.current?.focus();
    }
  }, [open, isLoading, isSignedIn]);

  async function sendMessage(textToSend: string) {
    const text = textToSend.trim();
    if (!text || isLoading) return;

    if (!isPending && !isSignedIn) {
      setNeedsAuth(true);
      setError("Please sign in to chat with the AI assistant.");
      return;
    }

    const userMessage: ChatMessage = { id: makeId(), role: "user", text };
    const history = messages
      .filter((m) => m.id !== GREETING.id)
      .slice(-10)
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        content: m.text,
      }));

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setError(null);
    setNeedsAuth(false);
    setIsLoading(true);

    try {
      const token = getToken();
      const response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: text, messages: history }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { reply?: string }; message?: string }
        | null;

      if (!response.ok || !payload?.data?.reply) {
        if (response.status === 401) {
          setNeedsAuth(true);
          throw new Error("Please sign in to chat with the AI assistant.");
        }
        throw new Error(
          payload?.message || "The assistant couldn't respond. Please try again."
        );
      }

      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "assistant", text: payload.data!.reply!.trim() },
      ]);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open ? (
        <section
          role="dialog"
          aria-label="AI waste assistant"
          className="flex h-[min(32rem,calc(100vh-7rem))] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center gap-3 border-b bg-emerald-600 px-4 py-3 text-white">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Waste Assistant</p>
              <p className="truncate text-xs text-emerald-50/90">
                Recycling &amp; pickup guidance
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-white hover:bg-white/15 hover:text-white"
              aria-label="Close AI assistant"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-muted/30 px-3 py-4"
          >
            {messages.map((message) => {
              const isUser = message.role === "user";
              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex items-end gap-2",
                    isUser ? "justify-end" : "justify-start"
                  )}
                >
                  {!isUser ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <Bot className="h-4 w-4" aria-hidden="true" />
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      "max-w-[82%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm",
                      isUser
                        ? "rounded-br-sm bg-emerald-600 text-white"
                        : "rounded-bl-sm border bg-background text-foreground"
                    )}
                  >
                    {message.text}
                  </div>
                </div>
              );
            })}

            {isLoading ? (
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border bg-background px-3.5 py-2.5 text-xs text-muted-foreground shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Thinking…
                </div>
              </div>
            ) : null}

            {messages.length === 1 && !error && !isPending && !isSignedIn ? (
              <div className="rounded-xl border border-dashed bg-background px-3 py-2.5 text-xs text-muted-foreground">
                Please{" "}
                <Link
                  href="/login"
                  className="font-semibold text-emerald-700 underline hover:underline dark:text-emerald-400"
                  onClick={() => setOpen(false)}
                >
                  sign in
                </Link>{" "}
                to chat with the assistant.
              </div>
            ) : null}

            {messages.length === 1 && !isLoading && !error && isSignedIn ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    className="rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1">
                  {error}
                  {needsAuth ? (
                    <>
                      {" "}
                      <Link
                        href="/login"
                        className="font-semibold underline"
                        onClick={() => setOpen(false)}
                      >
                        Sign in
                      </Link>
                    </>
                  ) : null}
                </span>
                {!needsAuth ? (
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => setError(null)}
                  >
                    Dismiss
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Composer */}
          <form
            className="flex items-center gap-2 border-t bg-background p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
          >
            <Input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about recycling…"
              aria-label="Message the AI assistant"
              maxLength={2000}
              disabled={isLoading || (!isPending && !isSignedIn)}
              className="h-10 flex-1"
            />
            <Button
              type="submit"
              size="icon"
              className="h-10 w-10 shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={isLoading || !input.trim() || (!isPending && !isSignedIn)}
              aria-label="Send message"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </form>
        </section>
      ) : (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="h-12 gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700"
          aria-label="Open AI waste assistant"
          aria-expanded={false}
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          <span>AI Assistant</span>
        </Button>
      )}
    </div>
  );
}

export default ChatWidget;
