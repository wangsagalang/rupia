"use client";

import { Bot, RotateCcw, Send } from "lucide-react";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  askAiCompanionAction,
  startNewConversationAction,
} from "@/features/ai-companion/actions";
import type { Tables } from "@/types/db";

type MessageRow = Pick<
  Tables<"ai_messages">,
  "id" | "role" | "content" | "created_at"
>;

interface AiCompanionClientProps {
  conversationId: string | null;
  initialMessages: MessageRow[];
}

export function AiCompanionClient({
  conversationId,
  initialMessages,
}: AiCompanionClientProps) {
  const [prompt, setPrompt] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const [optimisticMessages, addOptimisticMessage] = useOptimistic<
    MessageRow[],
    MessageRow
  >(initialMessages, (state, nextMsg) => [...state, nextMsg]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [optimisticMessages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const trimmed = prompt.trim();
    if (!trimmed) {
      setNotice({
        type: "error",
        text: "Tuliskan pertanyaan atau topik finansial terlebih dahulu.",
      });
      return;
    }

    setPrompt("");

    startTransition(async () => {
      addOptimisticMessage({
        id: `optimistic-${Date.now()}`,
        role: "user",
        content: trimmed,
        created_at: new Date().toISOString(),
      });

      const result = await askAiCompanionAction(trimmed, conversationId);
      if (!result.ok) {
        setPrompt(trimmed);
        setNotice({ type: "error", text: result.error });
      }
    });
  };

  const handleNewChat = () => {
    setNotice(null);
    startTransition(async () => {
      const result = await startNewConversationAction();
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        return;
      }
      setPrompt("");
    });
  };

  return (
    <Card className="max-w-3xl">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle className="font-heading">Asisten Keuangan Rupia</CardTitle>
          <CardDescription>
            Tanyakan kondisi arus kas, anggaran, atau strategi tabungan
            berdasarkan data transaksi Anda.
          </CardDescription>
        </div>
        {optimisticMessages.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleNewChat}
            disabled={isPending}
            className="shrink-0"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Percakapan baru
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <FormNotice notice={notice} />

        {optimisticMessages.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="Belum ada percakapan"
            description="Ajukan pertanyaan pertama Anda, misalnya: bagaimana kondisi arus kas dan target tabungan saya?"
          />
        ) : (
          <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl border p-4">
            {optimisticMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-3 text-sm whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-primary/10 text-foreground"
                    : "bg-muted/60 text-foreground"
                }`}
              >
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {msg.role === "user" ? "Anda" : "Asisten Rupia"}
                </p>
                {msg.content}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}

        <form onSubmit={handleSend} className="flex gap-2">
          <Input
            type="text"
            maxLength={500}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Tanyakan evaluasi arus kas atau anggaran..."
            readOnly={isPending}
            aria-busy={isPending}
          />
          <Button type="submit" disabled={isPending} className="shrink-0">
            <Send className="mr-1.5 size-4" />
            {isPending ? "Mengirim..." : "Kirim"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}