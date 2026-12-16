export type TransactionKind = "income" | "expense";

export type ParsedTransaction = {
  type: TransactionKind;
  amount: number;
  note: string;
};

const INCOME_WORDS =
  /\b(gaji|bonus|thr|uang saku|dapat|terima|masuk|jual|freelance|honor|refund|cashback|dividen|bunga|pendapatan|income)\b/i;

const EXPENSE_WORDS =
  /\b(makan|minum|jajan|kopi|beli|bayar|bensin|transport|parkir|listrik|air|internet|pulsa|kuota|kos|sewa|obat|dokter|nonton|langganan|belanja|keluar|habis|pengeluaran|expense)\b/i;

const QUANTITY_WORDS = new Set([
  "buku",
  "buah",
  "porsi",
  "orang",
  "lembar",
  "botol",
  "bungkus",
  "kg",
  "liter",
  "jam",
  "hari",
  "kali",
  "paket",
  "box",
  "pcs",
]);

const CATEGORY_HINTS: { names: string[]; keywords: string[] }[] = [
  {
    names: ["makanan & minuman", "makanan", "minuman"],
    keywords: [
      "makan",
      "minum",
      "jajan",
      "kopi",
      "kafe",
      "resto",
      "warung",
      "bakso",
      "nasi",
      "martabak",
      "gofood",
      "grabfood",
    ],
  },
  {
    names: ["transportasi"],
    keywords: [
      "bensin",
      "transport",
      "ojek",
      "grab",
      "gojek",
      "parkir",
      "tol",
      "bus",
      "kereta",
      "tiket",
      "bbm",
    ],
  },
  {
    names: ["belanja"],
    keywords: [
      "belanja",
      "shopee",
      "tokopedia",
      "baju",
      "sepatu",
      "celana",
      "marketplace",
      "beli",
    ],
  },
  {
    names: ["tagihan & utilitas", "tagihan", "utilitas"],
    keywords: [
      "listrik",
      "air",
      "internet",
      "pulsa",
      "kuota",
      "token",
      "tagihan",
      "wifi",
      "bpjs",
    ],
  },
  {
    names: ["pendidikan"],
    keywords: ["buku", "kursus", "sekolah", "kuliah", "kelas", "seminar"],
  },
  {
    names: ["kesehatan"],
    keywords: ["obat", "dokter", "klinik", "rumah sakit", "vitamin", "masker"],
  },
  {
    names: ["hiburan"],
    keywords: [
      "nonton",
      "bioskop",
      "game",
      "langganan",
      "spotify",
      "netflix",
      "youtube",
      "liburan",
    ],
  },
  {
    names: ["tempat tinggal", "sewa", "kos"],
    keywords: ["kos", "kost", "sewa", "kontrakan", "apartemen"],
  },
  {
    names: ["keluarga & sosial", "keluarga", "sosial"],
    keywords: ["keluarga", "teman", "hadiah", "kado", "sosial"],
  },
  {
    names: ["gaji"],
    keywords: ["gaji", "payroll"],
  },
  {
    names: ["uang saku"],
    keywords: ["uang saku", "saku"],
  },
  {
    names: ["penghasilan sampingan"],
    keywords: ["freelance", "sampingan", "honor", "jual"],
  },
  {
    names: ["hadiah"],
    keywords: ["hadiah", "kado", "bonus"],
  },
  {
    names: ["investasi"],
    keywords: ["investasi", "dividen", "bunga", "reksadana", "saham"],
  },
];

/** Ubah nomor WhatsApp menjadi format E.164 sederhana (+628...). */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits || digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

/** Parse nominal seperti 25rb, 2jt, Rp 250.000, 1,5 juta. */
export function parseAmountToken(rawToken: string): number | null {
  if (!/\d/.test(rawToken)) return null;

  let token = rawToken
    .toLowerCase()
    .replace(/^rp\.?/, "")
    .replace(/^idr/, "")
    .replace(/[^0-9a-z.,]/g, "");

  const suffixMatch = token.match(/(ribu|rb|juta|jt|k)$/);
  const suffix = suffixMatch?.[1] ?? "";
  if (suffix) token = token.slice(0, -suffix.length);

  token = token.replace(/[^0-9.,]/g, "");
  if (!token) return null;

  if (token.includes(",") && token.includes(".")) {
    token = token.replace(/\./g, "").replace(",", ".");
  } else if (token.includes(",")) {
    token =
      (token.match(/,/g)?.length ?? 0) > 1
        ? token.replace(/,/g, "")
        : token.replace(",", ".");
  } else if (token.includes(".") && /^\d{1,3}(\.\d{3})+$/.test(token)) {
    token = token.replace(/\./g, "");
  }

  const value = Number(token);
  if (!Number.isFinite(value) || value <= 0) return null;

  const factor =
    suffix === "k" || suffix === "rb" || suffix === "ribu"
      ? 1_000
      : suffix === "jt" || suffix === "juta"
        ? 1_000_000
        : 1;

  const amount = Math.round(value * factor);
  if (amount <= 0 || amount > 1_000_000_000_000) return null;
  return amount;
}

function cleanupNote(note: string): string {
  return note
    .replace(/^\/(masuk|keluar|income|expense|pemasukan|pengeluaran)\b/gi, " ")
    .replace(/\b(rp|idr)\b\.?/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:!?-]+|[\s,.;:!?-]+$/g, "")
    .slice(0, 200)
    .trim();
}

/** Ambil nominal paling mungkin dari pesan dan sisa teks sebagai catatan. */
export function extractAmount(
  text: string,
): { amount: number; note: string } | null {
  const normalized = text.replace(
    /(\d[\d.,]*)\s*(ribu|rb|juta|jt|k)\b/gi,
    "$1$2",
  );
  const tokens = normalized.split(/\s+/).filter(Boolean);

  type Candidate = { index: number; amount: number; score: number };
  let best: Candidate | null = null;

  tokens.forEach((token, index) => {
    const amount = parseAmountToken(token);
    if (!amount) return;

    const next = tokens[index + 1]?.toLowerCase() ?? "";
    const hasSuffix = /(ribu|rb|juta|jt|k)$/i.test(token);
    const hasCurrencyPrefix = /^(rp|idr)/i.test(token);
    const isQuantity = QUANTITY_WORDS.has(next);

    let score = 0;
    if (hasSuffix || hasCurrencyPrefix) score += 3;
    if (amount >= 1_000) score += 2;
    if (amount >= 100) score += 1;
    if (isQuantity) score -= 5;

    if (!best || score > best.score) {
      best = { index, amount, score };
    }
  });

  if (!best) return null;

  const candidate = best as Candidate;
  const token = tokens[candidate.index];
  const hasSuffix = /(ribu|rb|juta|jt|k)$/i.test(token);
  const isPlainSmall = !hasSuffix && candidate.amount < 1_000;

  // "makan 25" pada aplikasi IDR hampir selalu berarti Rp25.000.
  const amount = isPlainSmall ? candidate.amount * 1_000 : candidate.amount;

  const note = cleanupNote(
    tokens.filter((_, index) => index !== candidate.index).join(" "),
  );

  return { amount, note };
}

export function detectTransactionType(text: string): TransactionKind {
  const lower = text.toLowerCase();
  if (/^\/(masuk|income|pemasukan)\b/.test(lower)) return "income";
  if (/^\/(keluar|expense|pengeluaran)\b/.test(lower)) return "expense";

  const income = INCOME_WORDS.test(lower);
  const expense = EXPENSE_WORDS.test(lower);

  if (income && !expense) return "income";
  // "cashback belanja 50rb" / "terima refund belanja" adalah uang masuk,
  // meskipun memuat kata pengeluaran seperti "belanja".
  if (income && expense && /\b(refund|cashback|terima)\b/i.test(lower)) {
    return "income";
  }
  return "expense";
}

/** Transfer, top up, dan tarik tunai bukan pengeluaran biasa. */
export function isTransferMessage(text: string): boolean {
  return /\b(transfer|top\s*up|isi saldo|tarik tunai|pindah dana)\b/i.test(
    text,
  );
}

export function parseTransactionMessage(
  text: string,
): ParsedTransaction | null {
  const extracted = extractAmount(text);
  if (!extracted) return null;

  const type = detectTransactionType(text);
  const note =
    extracted.note || (type === "income" ? "Pemasukan" : "Pengeluaran");

  return { type, amount: extracted.amount, note };
}

export function matchCategoryId(
  text: string,
  categories: { id: string; name: string; kind: TransactionKind }[],
): string | null {
  const lower = text.toLowerCase();
  const sorted = [...categories].sort((a, b) => b.name.length - a.name.length);

  for (const category of sorted) {
    if (lower.includes(category.name.toLowerCase())) return category.id;
  }

  for (const hint of CATEGORY_HINTS) {
    const category = sorted.find((item) =>
      hint.names.some(
        (name) =>
          item.name.toLowerCase() === name ||
          item.name.toLowerCase().includes(name),
      ),
    );
    if (!category) continue;
    if (hint.keywords.some((keyword) => lower.includes(keyword))) {
      return category.id;
    }
  }

  return (
    sorted.find((item) => item.name.toLowerCase() === "lainnya")?.id ??
    sorted[0]?.id ??
    null
  );
}

export function matchAccountId(
  text: string,
  accounts: { id: string; name: string }[],
): string | null {
  const lower = text.toLowerCase();
  const sorted = [...accounts].sort((a, b) => b.name.length - a.name.length);

  for (const account of sorted) {
    if (
      account.name.trim().length >= 3 &&
      lower.includes(account.name.toLowerCase())
    ) {
      return account.id;
    }
  }

  // Hanya aman menebak kalau pengguna punya satu rekening.
  return accounts.length === 1 ? accounts[0].id : null;
}
