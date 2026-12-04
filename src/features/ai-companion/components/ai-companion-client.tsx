"use client";

import { Bot, Send } from "lucide-react";
import { useState, useTransition } from "react";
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
import { askAiCompanionAction } from "@/features/ai-companion/actions";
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const result = await askAiCompanionAction(prompt, conversationId);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        return;
      }
      setPrompt("");
    });
  };

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle className="font-heading">Asisten Keuangan Rupia</CardTitle>
        <CardDescription>
          Tanyakan kondisi arus kas, anggaran, atau strategi tabungan
          berdasarkan data transaksi Anda.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormNotice notice={notice} />

        {initialMessages.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="Belum ada percakapan"
            description="Ajukan pertanyaan pertama Anda, misalnya: bagaimana kondisi arus kas dan target tabungan saya?"
          />
        ) : (
          <div className="space-y-3 rounded-xl border p-4">
            {initialMessages.map((msg) => (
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
          </div>
        )}

        <form onSubmit={handleSend} className="flex gap-2">
          <Input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Tanyakan evaluasi arus kas atau anggaran..."
            disabled={isPending}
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