"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

function formatNumberId(val: number) {
  return new Intl.NumberFormat("id-ID").format(Math.round(val));
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

async function generateContextualReply(params: {
  prompt: string;
  history: Array<{ role: string; content: string }>;
  financialContext: string;
  fallbackText: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return params.fallbackText;
  }

  const systemInstruction = [
    "Anda adalah Asisten Keuangan Rupia, asisten manajemen keuangan pribadi berbahasa Indonesia yang ramah, ringkas, praktis, dan analitis.",
    "Gunakan data keuangan pengguna di bawah ini sebagai fakta utama. Jangan mengarang angka di luar data.",
    "Jawab langsung pertanyaan terakhir pengguna dengan mempertimbangkan riwayat percakapan sebelumnya agar tidak mengulang jawaban yang sama.",
    "Gunakan format rupiah (Rp) dan poin-poin singkat yang mudah dibaca di layar ponsel.",
    "",
    "=== DATA KEUANGAN PENGGUNA ===",
    params.financialContext,
  ].join("\n");

  const contents = [
    ...params.history.slice(-10).map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    })),
    {
      role: "user",
      parts: [{ text: params.prompt }],
    },
  ];

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 700,
          },
        }),
      },
    );

    if (!res.ok) {
      const errBody = await res.text();
      console.error("[ai-companion] Gemini API error:", res.status, errBody);
      return params.fallbackText;
    }

    const data = (await res.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    return text || params.fallbackText;
  } catch (err) {
    console.error("[ai-companion] Gagal menghubungi Gemini:", err);
    return params.fallbackText;
  }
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

  const { data: prevMessages } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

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

  const [
    { data: accounts },
    { data: txs },
    { data: budgets },
    { data: goals },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("accounts")
      .select("name, type, current_balance, is_archived")
      .eq("user_id", userId),
    supabase
      .from("transactions")
      .select("type, amount, title, transaction_date")
      .eq("user_id", userId)
      .order("transaction_date", { ascending: false })
      .limit(30),
    supabase
      .from("budgets")
      .select("amount, is_active")
      .eq("user_id", userId),
    supabase
      .from("saving_goals")
      .select("name, current_amount, target_amount, status")
      .eq("user_id", userId),
    supabase
      .from("profiles")
      .select("currency, full_name")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  const currency = profile?.currency ?? "IDR";
  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const totalBalance = activeAccounts.reduce(
    (s, a) => s + Number(a.current_balance || 0),
    0,
  );

  const income = (txs ?? [])
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = (txs ?? [])
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const net = income - expense;

  const activeBudgets = (budgets ?? []).filter((b) => b.is_active);
  const activeGoals = (goals ?? []).filter((g) => g.status === "active");

  const accountLines =
    activeAccounts.length > 0
      ? activeAccounts
          .map(
            (a) =>
              `- ${a.name} (${a.type}): Rp ${formatNumberId(Number(a.current_balance || 0))}`,
          )
          .join("\n")
      : "- Belum ada rekening aktif";

  const recentTxLines =
    (txs ?? []).length > 0
      ? (txs ?? [])
          .slice(0, 10)
          .map(
            (t) =>
              `- [${t.transaction_date}] ${t.title || t.type}: ${t.type === "income" ? "+" : "-"}Rp ${formatNumberId(Number(t.amount || 0))}`,
          )
          .join("\n")
      : "- Belum ada transaksi";

  const goalLines =
    activeGoals.length > 0
      ? activeGoals
          .map(
            (g) =>
              `- ${g.name}: terkumpul Rp ${formatNumberId(Number(g.current_amount || 0))} dari target Rp ${formatNumberId(Number(g.target_amount || 0))}`,
          )
          .join("\n")
      : "- Belum ada target tabungan aktif";

  const financialContext = [
    `Nama pengguna: ${profile?.full_name || "Pengguna Rupia"}`,
    `Mata uang: ${currency}`,
    `Total saldo seluruh rekening aktif: Rp ${formatNumberId(totalBalance)}`,
    `Daftar rekening:\n${accountLines}`,
    `Ringkasan 30 transaksi terakhir -> Pemasukan: Rp ${formatNumberId(income)}, Pengeluaran: Rp ${formatNumberId(expense)}, Selisih: Rp ${formatNumberId(net)}`,
    `10 transaksi terbaru:\n${recentTxLines}`,
    `Jumlah anggaran aktif: ${activeBudgets.length} rencana (total alokasi Rp ${formatNumberId(activeBudgets.reduce((s, b) => s + Number(b.amount || 0), 0))})`,
    `Target tabungan aktif:\n${goalLines}`,
  ].join("\n\n");

  const fallbackText = [
    `Berikut kondisi keuangan Anda (${currency}):`,
    `• Total saldo rekening: Rp ${formatNumberId(totalBalance)} | Pemasukan: Rp ${formatNumberId(income)} | Pengeluaran: Rp ${formatNumberId(expense)}.`,
    `• Selisih arus kas: Rp ${formatNumberId(net)} | Anggaran aktif: ${activeBudgets.length} | Target tabungan aktif: ${activeGoals.length}.`,
    "Catatan: Pastikan GEMINI_API_KEY (AIza...) terpasang di environment server untuk jawaban percakapan AI dinamis.",
  ].join("\n");

  const replyText = await generateContextualReply({
    prompt,
    history: prevMessages ?? [],
    financialContext,
    fallbackText,
  });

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