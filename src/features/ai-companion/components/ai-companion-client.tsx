"use client";

import { Bot, Send } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import { askAiCompanionAction } from "@/features/ai-companion/actions";
import type { Tables } from "@/types/db";

type MessageRow = Pick<
  Tables<"ai_messages">,
  "id" | "role" | "content" | "created_at"
>;

type Summary = {
  income: number;
  expense: number;
  accountCount: number;
  goalCount: number;
  currency: string;
};

interface AiCompanionClientProps {
  conversationId: string | null;
  initialMessages: MessageRow[];
  summary: Summary;
}

const QUICK_PROMPTS = [
  "Bagaimana kondisi arus kas saya bulan ini?",
  "Di kategori mana saya paling boros?",
  "Berapa yang sebaiknya saya sisihkan untuk tabungan?",
  "Bagaimana cara mencapai target tabungan lebih cepat?",
] as const;

export function AiCompanionClient({
  conversationId,
  initialMessages,
  summary,
}: AiCompanionClientProps) {
  const [prompt, setPrompt] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const recentTopics = initialMessages
    .filter((m) => m.role === "user")
    .slice(-5)
    .reverse();

  const handleSend = (e: FormEvent) => {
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
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <Card className="xl:col-span-8">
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
            <div className="max-h-[55dvh] space-y-3 overflow-y-auto rounded-xl border p-4">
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

      <div className="space-y-6 xl:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Pertanyaan saran</CardTitle>
            <CardDescription>Klik untuk mengisi kolom pesan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {QUICK_PROMPTS.map((q) => (
              <Button
                key={q}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto w-full justify-start py-2 text-left whitespace-normal"
                disabled={isPending}
                onClick={() => setPrompt(q)}
              >
                {q}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Konteks keuangan</CardTitle>
            <CardDescription>
              Data yang menjadi dasar jawaban asisten.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pemasukan</span>
              <CurrencyDisplay
                amount={summary.income}
                currency={summary.currency}
                size="sm"
                tone="income"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pengeluaran</span>
              <CurrencyDisplay
                amount={summary.expense}
                currency={summary.currency}
                size="sm"
                tone="expense"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Rekening</span>
              <span className="font-medium">{summary.accountCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Target aktif</span>
              <span className="font-medium">{summary.goalCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Topik terakhir</CardTitle>
            <CardDescription>Pertanyaan Anda sebelumnya.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentTopics.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada topik.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {recentTopics.map((m) => (
                  <li key={m.id} className="line-clamp-2 text-muted-foreground">
                    {m.content}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
