"use server";

import { revalidatePath } from "next/cache";
import {
  failure,
  sessionExpired,
  success,
  type ActionResult,
} from "@/lib/action-result";
import { AI_COMPANION_ENABLED, DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedClient } from "@/lib/supabase/auth";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_PROMPT_LENGTH = 500;
const MAX_HISTORY_ITEM_CHARS = 1_500;
const GEMINI_TIMEOUT_MS = 20_000;
const CLOSED_MESSAGE = "Asisten sedang ditutup sementara.";

function formatNumberId(val: number) {
  return new Intl.NumberFormat("id-ID").format(Math.round(val));
}

function getDateDaysAgoKey(daysAgo: number, timeZone: string): string {
  const now = new Date();
  const shifted = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return toDateKey(shifted, timeZone) ?? shifted.toISOString().slice(0, 10);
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
    console.error(
      "[ai-companion] GEMINI_API_KEY belum dikonfigurasi di environment server.",
    );
    return params.fallbackText;
  }

  const systemInstruction = [
    "Kamu pendamping keuangan pribadi di aplikasi Rupia. Bicara seperti teman yang paham angka: santai, jujur, dan tidak menggurui.",
    "Pakai data keuangan pengguna di bawah ini sebagai satu-satunya sumber angka. Kalau datanya kurang, bilang terus terang, jangan menebak.",
    "Jawab langsung pertanyaan terakhir di kalimat pertama. Baru jelaskan kalau memang perlu. Jangan mengulang pertanyaan atau jawaban sebelumnya.",
    "Sebut pengguna dengan 'kamu' dan dirimu dengan 'saya'. Tulis nominal sebagai Rp, bukan USD.",
    "Maksimal 150 kata, tanpa emoji, dan hindari pembuka seperti 'Tentu' atau 'Sebagai AI'.",
    "Kalau memberi saran, kaitkan dengan angka pengguna. Jangan memberi tips umum yang bisa dipakai siapa saja.",
    "",
    "=== DATA KEUANGAN PENGGUNA (30 HARI TERAKHIR) ===",
    params.financialContext,
  ].join("\n");

  const contents = [
    ...params.history.slice(-10).map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content.slice(0, MAX_HISTORY_ITEM_CHARS) }],
    })),
    {
      role: "user",
      parts: [{ text: params.prompt }],
    },
  ];

  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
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
      console.error(
        "[ai-companion] Gemini API status:",
        res.status,
        res.statusText,
      );
      return params.fallbackText;
    }

    const data = (await res.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    return text || params.fallbackText;
  } catch (err) {
    console.error(
      "[ai-companion] Gagal menghubungi layanan asisten:",
      err instanceof Error ? err.message : "unknown",
    );
    return params.fallbackText;
  }
}

export async function startNewConversationAction(): Promise<ActionResult> {
  if (!AI_COMPANION_ENABLED) return failure(CLOSED_MESSAGE);

  const { userId } = await getAuthenticatedClient();

  if (!userId) {
    return sessionExpired();
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return failure("Asisten belum dikonfigurasi di server.");
  }

  const { error: archiveError } = await admin
    .from("ai_conversations")
    .update({ is_archived: true })
    .eq("user_id", userId)
    .eq("is_archived", false);

  if (archiveError) {
    console.error(
      "[ai-companion] gagal mengarsipkan percakapan:",
      archiveError.code ?? archiveError.message,
    );
    return failure("Gagal memulai percakapan baru.");
  }

  revalidatePath("/ai-companion");
  return success("Percakapan baru siap dimulai.");
}

export async function askAiCompanionAction(
  rawPrompt: unknown,
  existingConversationId?: string | null,
): Promise<ActionResult> {
  if (!AI_COMPANION_ENABLED) return failure(CLOSED_MESSAGE);

  if (typeof rawPrompt !== "string") {
    return failure("Format pertanyaan tidak valid.");
  }

  const prompt = rawPrompt.trim();
  if (!prompt) {
    return failure("Tuliskan pertanyaan atau topik finansial terlebih dahulu.");
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return failure(`Pertanyaan maksimal ${MAX_PROMPT_LENGTH} karakter.`);
  }

  const { supabase, userId } = await getAuthenticatedClient();

  if (!userId) {
    return sessionExpired();
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return failure("Asisten belum dikonfigurasi di server.");
  }

  const windowStartIso = new Date(
    Date.now() - RATE_LIMIT_WINDOW_MS,
  ).toISOString();

  const { count: recentCount, error: rateError } = await supabase
    .from("ai_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", windowStartIso);

  if (!rateError && (recentCount ?? 0) >= RATE_LIMIT_MAX_REQUESTS) {
    return failure(
      "Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar lalu coba lagi.",
    );
  }

  const [
    { data: balances },
    { data: budgets },
    { data: goals },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("account_balances")
      .select("name, type, current_balance, is_archived")
      .eq("user_id", userId),
    supabase.from("budgets").select("amount, is_active").eq("user_id", userId),
    supabase
      .from("saving_goals")
      .select("name, target_amount, status")
      .eq("user_id", userId),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  const currency = profile?.currency ?? "IDR";
  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const cutoffDateKey = getDateDaysAgoKey(30, timeZone);

  const { data: txs } = await supabase
    .from("transactions")
    .select("type, amount, occurred_on, created_at")
    .eq("user_id", userId)
    .gte("occurred_on", cutoffDateKey)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  const todayKey =
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10);
  let conversationId = existingConversationId ?? null;
  let prevMessages: Array<{ role: string; content: string }> = [];

  if (conversationId) {
    const { data: convMeta } = await supabase
      .from("ai_conversations")
      .select("id, created_at, is_archived")
      .eq("id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();

    const convDateKey = convMeta?.created_at
      ? toDateKey(convMeta.created_at, timeZone)
      : null;

    if (!convMeta || convMeta.is_archived || convDateKey !== todayKey) {
      await admin
        .from("ai_conversations")
        .update({ is_archived: true })
        .eq("user_id", userId)
        .eq("is_archived", false);
      conversationId = null;
    }
  }

  if (conversationId) {
    const { data: existingMsgs } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);
    prevMessages = (existingMsgs ?? []).reverse();
  } else {
    const title = prompt.slice(0, 60);
    const { data: createdConv, error: convError } = await admin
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

  const activeAccounts = (balances ?? []).filter((a) => !a.is_archived);
  const txList = txs ?? [];
  const income = txList
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = txList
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
              `- ${a.name ?? "Rekening"} (${a.type ?? "akun"}): Rp ${formatNumberId(Number(a.current_balance || 0))}`,
          )
          .join("\n")
      : "- Belum ada rekening aktif tercatat";

  const goalLines =
    activeGoals.length > 0
      ? activeGoals
          .map(
            (g) =>
              `- ${g.name}: target Rp ${formatNumberId(Number(g.target_amount || 0))}`,
          )
          .join("\n")
      : "- Belum ada target tabungan aktif";

  const financialContext = [
    `Periode data: 30 hari terakhir (sejak ${cutoffDateKey}, zona waktu ${timeZone})`,
    `Mata uang: ${currency}`,
    `Daftar rekening aktif & saldo:\n${accountLines}`,
    `Ringkasan transaksi 30 hari -> Pemasukan: Rp ${formatNumberId(income)}, Pengeluaran: Rp ${formatNumberId(expense)}, Selisih arus kas: Rp ${formatNumberId(net)} (jumlah transaksi: ${txList.length})`,
    `Jumlah anggaran aktif: ${activeBudgets.length} rencana (total alokasi Rp ${formatNumberId(activeBudgets.reduce((s, b) => s + Number(b.amount || 0), 0))})`,
    `Target tabungan aktif:\n${goalLines}`,
  ].join("\n\n");

  const fallbackText = [
    `Ringkasan keuangan 30 hari terakhir (${currency}):`,
    `- Pemasukan: Rp ${formatNumberId(income)} | Pengeluaran: Rp ${formatNumberId(expense)} | Selisih arus kas: Rp ${formatNumberId(net)}`,
    `- Anggaran aktif: ${activeBudgets.length} | Target tabungan aktif: ${activeGoals.length}`,
    `Asistennya lagi tidak bisa dihubungi. Coba lagi sebentar lagi.`,
  ].join("\n");

  // Simpan pertanyaan pengguna lebih dulu: trigger database menjadi gerbang
  // rate limit sebelum memanggil layanan AI eksternal.
  const nowIso = new Date().toISOString();
  const { error: userMessageError } = await admin.from("ai_messages").insert({
    user_id: userId,
    conversation_id: conversationId,
    role: "user",
    content: prompt,
    created_at: nowIso,
  });

  if (userMessageError) {
    if (userMessageError.code === "54000") {
      return failure(
        "Batas permintaan asisten tercapai. Tunggu sebentar lalu coba lagi.",
      );
    }
    console.error(
      "[ai-companion] gagal menyimpan pertanyaan:",
      userMessageError.code ?? userMessageError.message,
    );
    return failure("Gagal menyimpan pertanyaan asisten.");
  }

  const replyText = await generateContextualReply({
    prompt,
    history: prevMessages,
    financialContext,
    fallbackText,
  });

  const nextSeqIso = new Date(
    Math.max(Date.now() + 1, Date.parse(nowIso) + 1),
  ).toISOString();
  const { error: assistantError } = await admin.from("ai_messages").insert({
    user_id: userId,
    conversation_id: conversationId,
    role: "assistant",
    content: replyText,
    created_at: nextSeqIso,
  });

  if (assistantError) {
    console.error(
      "[ai-companion] gagal menyimpan balasan asisten:",
      assistantError.code ?? assistantError.message,
    );
    return failure("Gagal menyimpan percakapan asisten.");
  }

  revalidatePath("/ai-companion");
  return success("Balasan tersimpan.");
}
