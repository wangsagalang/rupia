import "server-only";

import { formatCurrency, formatMonthYear, toDateKey } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashLinkCode } from "./codes";
import {
  isTransferMessage,
  matchAccountId,
  matchCategoryId,
  normalizePhone,
  parseTransactionMessage,
} from "./parse";

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://rupia-galer1.vercel.app";
const MAX_MESSAGE_LENGTH = 1_000;
const RATE_LIMIT_PER_MINUTE = 20;

export type IncomingWhatsAppMessage = {
  from: string;
  text: string;
  messageId: string;
  profileName?: string;
};

type AdminClient = ReturnType<typeof createAdminClient>;

function helpText(): string {
  return [
    "*Rupia di WhatsApp*",
    "",
    "Catat transaksi langsung dari chat:",
    "• `makan siang 25rb`",
    "• `gaji 2jt`",
    "• `/keluar 50rb bensin`",
    "• `/masuk 500rb freelance`",
    "",
    "Perintah:",
    "• `/saldo` — saldo rekening aktif",
    "• `/laporan` — ringkasan bulan ini",
    "• `/akun` — daftar rekening",
    "• `/link KODE` — tautkan nomor",
    "• `/unlink` — putuskan tautan",
    "• `/help` — bantuan ini",
    "",
    "Nominal yang didukung: 25rb, 2jt, 1,5jt, Rp 250.000.",
    `Kelola tautan di ${APP_URL}/settings`,
  ].join("\n");
}

function notLinkedText(): string {
  return [
    "Nomor ini belum terhubung ke Rupia.",
    "",
    "Buka Rupia → Pengaturan → WhatsApp, buat kode tautan, lalu kirim:",
    "`/link KODE`",
    "",
    `Web: ${APP_URL}/settings`,
  ].join("\n");
}

async function getProfile(admin: AdminClient, userId: string) {
  const { data } = await admin
    .from("profiles")
    .select("display_name, currency, timezone")
    .eq("id", userId)
    .maybeSingle();

  return {
    displayName: data?.display_name ?? null,
    currency: data?.currency ?? "IDR",
    timezone: data?.timezone ?? "Asia/Jakarta",
  };
}

async function handleLink(
  admin: AdminClient,
  phone: string,
  text: string,
): Promise<string> {
  const code = text.trim().split(/\s+/)[1] ?? "";
  if (!code) return "Format perintahnya: /link KODE";

  const hash = hashLinkCode(code);
  const { data: codeRow, error } = await admin
    .from("whatsapp_link_codes")
    .select("id, user_id, expires_at, used_at")
    .eq("code_hash", hash)
    .maybeSingle();

  if (error) {
    console.error("[whatsapp] gagal membaca kode tautan:", error.code);
    return "Kode tautan tidak bisa dibaca. Coba buat kode baru di web.";
  }

  if (
    !codeRow ||
    codeRow.used_at ||
    new Date(codeRow.expires_at).getTime() < Date.now()
  ) {
    return "Kode tidak valid atau sudah kedaluwarsa. Buat kode baru di Pengaturan → WhatsApp.";
  }

  const { data: existingPhone } = await admin
    .from("whatsapp_links")
    .select("user_id")
    .eq("phone_e164", phone)
    .maybeSingle();

  if (existingPhone && existingPhone.user_id !== codeRow.user_id) {
    return "Nomor ini sudah terhubung ke akun Rupia lain. Putuskan dulu dari akun tersebut.";
  }

  // Klaim kode secara atomik agar dua nomor tidak bisa memakai kode yang sama.
  const nowIso = new Date().toISOString();
  const { data: claimed, error: claimError } = await admin
    .from("whatsapp_link_codes")
    .update({ used_at: nowIso })
    .eq("id", codeRow.id)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .select("id")
    .maybeSingle();

  if (claimError) {
    console.error("[whatsapp] gagal mengklaim kode tautan:", claimError.code);
    return "Kode tautan tidak bisa dipakai. Coba buat kode baru di web.";
  }

  if (!claimed) {
    return "Kode tidak valid atau sudah kedaluwarsa. Buat kode baru di Pengaturan → WhatsApp.";
  }

  const { error: linkError } = await admin.from("whatsapp_links").upsert(
    {
      user_id: codeRow.user_id,
      phone_e164: phone,
      last_seen_at: nowIso,
    },
    { onConflict: "user_id" },
  );

  if (linkError) {
    console.error("[whatsapp] gagal menautkan nomor:", linkError.code);
    await admin
      .from("whatsapp_link_codes")
      .update({ used_at: null })
      .eq("id", codeRow.id);
    return "Gagal menautkan nomor. Coba lagi sebentar.";
  }

  const profile = await getProfile(admin, codeRow.user_id);

  return [
    "✅ Nomor WhatsApp ini sudah terhubung ke Rupia.",
    profile.displayName ? `Akun: ${profile.displayName}` : null,
    "",
    "Coba kirim `makan siang 25rb` atau `/saldo`.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function handleUnlink(
  admin: AdminClient,
  phone: string,
): Promise<string> {
  const { data: link } = await admin
    .from("whatsapp_links")
    .select("user_id")
    .eq("phone_e164", phone)
    .maybeSingle();

  if (!link) return "Nomor ini memang belum terhubung ke Rupia.";

  const { error } = await admin
    .from("whatsapp_links")
    .delete()
    .eq("phone_e164", phone);

  if (error) {
    console.error("[whatsapp] gagal memutus tautan:", error.code);
    return "Gagal memutus tautan. Coba lagi.";
  }

  return "Tautan diputus. Nomor ini tidak bisa mencatat transaksi lagi sampai dihubungkan ulang.";
}

async function balanceSummary(
  admin: AdminClient,
  userId: string,
): Promise<string> {
  const profile = await getProfile(admin, userId);
  const { data: balances, error } = await admin
    .from("account_balances")
    .select("name, current_balance, currency, is_archived")
    .eq("user_id", userId);

  if (error) {
    console.error("[whatsapp] gagal membaca saldo:", error.code);
    return "Saldo belum bisa dibaca. Coba lagi.";
  }

  const active = (balances ?? []).filter((item) => !item.is_archived);
  if (active.length === 0) {
    return "Belum ada rekening aktif. Tambahkan rekening dulu di web.";
  }

  const total = active.reduce(
    (sum, item) => sum + (Number(item.current_balance) || 0),
    0,
  );

  const lines = active
    .slice(0, 8)
    .map(
      (item) =>
        `• ${item.name ?? "Rekening"}: ${formatCurrency(
          Number(item.current_balance) || 0,
          { currency: item.currency ?? profile.currency },
        )}`,
    );

  return [
    `💰 *Saldo aktif*: ${formatCurrency(total, { currency: profile.currency })}`,
    "",
    ...lines,
  ].join("\n");
}

async function monthlyReport(
  admin: AdminClient,
  userId: string,
): Promise<string> {
  const profile = await getProfile(admin, userId);
  const today =
    toDateKey(new Date(), profile.timezone) ??
    new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const monthLabel = formatMonthYear(
    new Date(`${month}-01T12:00:00Z`),
    profile.timezone,
  );

  const { data: transactions, error } = await admin
    .from("transactions")
    .select("type, amount, occurred_on")
    .eq("user_id", userId)
    .gte("occurred_on", `${month}-01`)
    .lte("occurred_on", today);

  if (error) {
    console.error("[whatsapp] gagal membaca laporan:", error.code);
    return "Laporan belum bisa dibaca. Coba lagi.";
  }

  let income = 0;
  let expense = 0;
  for (const transaction of transactions ?? []) {
    const amount = Number(transaction.amount) || 0;
    if (transaction.type === "income") income += amount;
    if (transaction.type === "expense") expense += amount;
  }

  return [
    `📊 *Ringkasan ${monthLabel}*`,
    "",
    `Masuk: ${formatCurrency(income, { currency: profile.currency })}`,
    `Keluar: ${formatCurrency(expense, { currency: profile.currency })}`,
    `Bersih: ${formatCurrency(income - expense, { currency: profile.currency, signed: true })}`,
  ].join("\n");
}

async function accountList(
  admin: AdminClient,
  userId: string,
): Promise<string> {
  const profile = await getProfile(admin, userId);
  const { data: balances, error } = await admin
    .from("account_balances")
    .select("name, type, current_balance, currency, is_archived")
    .eq("user_id", userId);

  if (error) {
    console.error("[whatsapp] gagal membaca rekening:", error.code);
    return "Daftar rekening belum bisa dibaca. Coba lagi.";
  }

  const active = (balances ?? []).filter((item) => !item.is_archived);
  if (active.length === 0) {
    return "Belum ada rekening aktif. Tambahkan rekening dulu di web.";
  }

  return [
    "*Rekening aktif*",
    "",
    ...active.map(
      (item) =>
        `• ${item.name ?? "Rekening"} (${item.type ?? "lainnya"}) — ${formatCurrency(
          Number(item.current_balance) || 0,
          { currency: item.currency ?? profile.currency },
        )}`,
    ),
  ].join("\n");
}

async function recordTransaction(
  admin: AdminClient,
  userId: string,
  text: string,
  messageId: string,
): Promise<string> {
  const parsed = parseTransactionMessage(text);
  if (!parsed) {
    return [
      "Aku belum menemukan nominal di pesan itu.",
      "",
      "Contoh: `makan siang 25rb`, `gaji 2jt`, `/keluar 50rb bensin`.",
      "Ketik `/help` untuk daftar perintah.",
    ].join("\n");
  }

  const profile = await getProfile(admin, userId);
  const today =
    toDateKey(new Date(), profile.timezone) ??
    new Date().toISOString().slice(0, 10);

  const [categoriesResult, accountsResult] = await Promise.all([
    admin
      .from("categories")
      .select("id, name, kind, user_id")
      .eq("kind", parsed.type)
      .eq("is_archived", false)
      .or(`user_id.is.null,user_id.eq.${userId}`),
    admin
      .from("accounts")
      .select("id, name")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
  ]);

  if (categoriesResult.error || accountsResult.error) {
    console.error(
      "[whatsapp] gagal menyiapkan transaksi:",
      categoriesResult.error?.code ?? accountsResult.error?.code,
    );
    return "Data rekening/kategori belum bisa dibaca. Coba lagi.";
  }

  const accounts = accountsResult.data ?? [];
  if (accounts.length === 0) {
    return "Belum ada rekening aktif. Tambahkan rekening dulu di web.";
  }

  const accountId = matchAccountId(text, accounts);
  if (!accountId) {
    const names = accounts
      .slice(0, 5)
      .map((account) => account.name)
      .join(", ");
    return [
      "Rekeningnya belum jelas.",
      `Sebutkan salah satu: ${names}.`,
      "Contoh: `makan 25rb BCA`.",
    ].join("\n");
  }

  const categories = (categoriesResult.data ?? [])
    .filter(
      (category) => category.user_id === null || category.user_id === userId,
    )
    .map((category) => ({
      id: category.id,
      name: category.name,
      kind: category.kind as "income" | "expense",
    }));

  const categoryId = matchCategoryId(text, categories);
  const categoryName =
    categories.find((category) => category.id === categoryId)?.name ?? null;
  const accountName = accounts.find(
    (account) => account.id === accountId,
  )?.name;

  const { error: insertError } = await admin.from("transactions").insert({
    user_id: userId,
    type: parsed.type,
    account_id: accountId,
    transfer_account_id: null,
    category_id: categoryId,
    amount: parsed.amount,
    occurred_on: today,
    note: parsed.note,
    wa_message_id: messageId,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return "Pesan ini sudah pernah dicatat.";
    }
    console.error("[whatsapp] gagal menyimpan transaksi:", insertError.code);
    return "Transaksi gagal disimpan. Coba lagi sebentar.";
  }

  const { data: balance } = await admin
    .from("account_balances")
    .select("current_balance, currency")
    .eq("user_id", userId)
    .eq("account_id", accountId)
    .maybeSingle();

  const typeLabel = parsed.type === "income" ? "Pemasukan" : "Pengeluaran";

  return [
    `✅ *${typeLabel} tercatat*`,
    `${formatCurrency(parsed.amount, { currency: profile.currency })} — ${parsed.note}`,
    categoryName ? `Kategori: ${categoryName}` : null,
    `Rekening: ${accountName ?? "Rekening"}`,
    balance
      ? `Saldo ${accountName ?? "rekening"}: ${formatCurrency(
          Number(balance.current_balance) || 0,
          { currency: balance.currency ?? profile.currency },
        )}`
      : null,
    "",
    "Ketik `/saldo` untuk cek saldo atau `/laporan` untuk ringkasan bulan ini.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Proses satu pesan masuk; mengembalikan teks balasan atau null. */
export async function handleWhatsAppMessage(
  message: IncomingWhatsAppMessage,
): Promise<string | null> {
  const phone = normalizePhone(message.from);
  const text = message.text.trim();

  if (!phone || !text) return null;
  if (text.length > MAX_MESSAGE_LENGTH) {
    return "Pesannya terlalu panjang. Coba lebih singkat, ya.";
  }

  const admin = createAdminClient();

  const { error: logError } = await admin.from("whatsapp_messages").insert({
    wa_message_id: message.messageId,
    phone_e164: phone,
    direction: "in",
    body: text.slice(0, 2_000),
  });

  if (logError) {
    if (logError.code === "23505") return null; // pesan yang sama dikirim ulang
    console.error("[whatsapp] gagal mencatat pesan masuk:", logError.code);
  }

  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await admin
    .from("whatsapp_messages")
    .select("id", { count: "exact", head: true })
    .eq("phone_e164", phone)
    .eq("direction", "in")
    .gte("created_at", since);

  if ((count ?? 0) > RATE_LIMIT_PER_MINUTE) {
    return null;
  }

  const lower = text.toLowerCase();

  if (/^\/(link|tautkan)\b/.test(lower)) {
    return handleLink(admin, phone, text);
  }

  if (/^\/unlink\b/.test(lower)) {
    return handleUnlink(admin, phone);
  }

  const { data: link } = await admin
    .from("whatsapp_links")
    .select("user_id")
    .eq("phone_e164", phone)
    .maybeSingle();

  if (!link) return notLinkedText();

  const userId = link.user_id;

  await admin
    .from("whatsapp_links")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("user_id", userId);

  if (/^\/?(help|bantuan|menu)\b/.test(lower)) return helpText();
  if (/^\/?(saldo)\b/.test(lower)) return balanceSummary(admin, userId);
  if (/^\/?(laporan|ringkasan)\b/.test(lower))
    return monthlyReport(admin, userId);
  if (/^\/?(akun|rekening)\b/.test(lower)) return accountList(admin, userId);

  if (isTransferMessage(lower)) {
    return "Transfer antar rekening, top up, dan tarik tunai belum didukung lewat WhatsApp. Catat di web, ya.";
  }

  return recordTransaction(admin, userId, text, message.messageId);
}
