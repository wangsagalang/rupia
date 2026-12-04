"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

function formatNumberId(val: number) {
  return new Intl.NumberFormat("id-ID").format(Math.round(val));
}

export async function askAiCompanionAction(
  rawPrompt: string,
  existingConversationId?: string | null,
): Promise<ActionResult> {
  const prompt = rawPrompt.trim();
  if (!prompt) {
    return failure("Tuliskan pertanyaan atau topik finansial terlebih dahulu.");
  }
  if (prompt.length > 500) {
    return failure("Pertanyaan maksimal 500 karakter.");
  }

  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;

  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  let conversationId = existingConversationId ?? null;

  if (!conversationId) {
    const title = prompt.slice(0, 60);
    const { data: createdConv, error: convError } = await supabase
      .from("ai_conversations")
      .insert({
        user_id: userId,
        title,
        is_archived: false,
      })
      .select("id")
      .single();

    if (convError || !createdConv) {
      console.error(
        "[ai-companion] gagal membuat percakapan:",
        convError?.code ?? convError?.message,
      );
      return failure("Gagal memulai sesi asisten.");
    }
    conversationId = createdConv.id;
  }

  const { error: userMsgError } = await supabase.from("ai_messages").insert({
    user_id: userId,
    conversation_id: conversationId,
    role: "user",
    content: prompt,
  });

  if (userMsgError) {
    console.error(
      "[ai-companion] gagal menyimpan pesan pengguna:",
      userMsgError.code ?? userMsgError.message,
    );
    return failure("Gagal mengirim pesan.");
  }

  const [{ data: txs }, { data: budgets }, { data: goals }, { data: profile }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("type, amount")
        .eq("user_id", userId),
      supabase
        .from("budgets")
        .select("amount, is_active")
        .eq("user_id", userId),
      supabase
        .from("saving_goals")
        .select("name, target_amount, status")
        .eq("user_id", userId),
      supabase
        .from("profiles")
        .select("currency")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  const currency = profile?.currency ?? "IDR";
  const income = (txs ?? [])
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = (txs ?? [])
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const net = income - expense;
  const activeBudgets = (budgets ?? []).filter((b) => b.is_active).length;
  const activeGoals = (goals ?? []).filter((g) => g.status === "active");

  const goalSummary =
    activeGoals.length > 0
      ? activeGoals
          .slice(0, 3)
          .map(
            (g) =>
              `${g.name} (target ${formatNumberId(Number(g.target_amount || 0))})`,
          )
          .join(", ")
      : "belum ada target aktif";

  const replyText = [
    `Ringkasan kondisi keuangan Anda (${currency}) untuk pertanyaan "${prompt}":`,
    `• Pemasukan tercatat: ${formatNumberId(income)} | Pengeluaran tercatat: ${formatNumberId(expense)} | Selisih arus kas: ${formatNumberId(net)}.`,
    `• Anggaran aktif: ${activeBudgets} rencana | Target tabungan aktif: ${activeGoals.length} (${goalSummary}).`,
    net < 0
      ? "Saran: Pengeluaran saat ini melampaui pemasukan. Tinjau pos pengeluaran terbesar di menu Analitik dan batasi anggaran prioritas."
      : "Saran: Arus kas Anda positif. Pertimbangkan mengalokasikan sebagian selisih ke target tabungan aktif secara konsisten.",
  ].join("\n");

  const { error: assistantMsgError } = await supabase
    .from("ai_messages")
    .insert({
      user_id: userId,
      conversation_id: conversationId,
      role: "assistant",
      content: replyText,
    });

  if (assistantMsgError) {
    console.error(
      "[ai-companion] gagal menyimpan balasan asisten:",
      assistantMsgError.code ?? assistantMsgError.message,
    );
    return failure("Gagal menghasilkan balasan asisten.");
  }

  revalidatePath("/ai-companion");
  return success("Balasan tersimpan.");
}