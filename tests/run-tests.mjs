import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  addPeriodKey,
  computeBudgetSpent,
  expenseMatchesBudget,
  getBudgetWindow,
} from "../src/lib/budget-window.ts";
import {
  hashLinkCode,
  normalizeLinkCode,
  generateLinkCode,
} from "../src/lib/whatsapp/codes.ts";
import {
  isTransferMessage,
  matchAccountId,
  matchCategoryId,
  normalizePhone,
  parseAmountToken,
  parseTransactionMessage,
} from "../src/lib/whatsapp/parse.ts";
import { verifyWhatsAppSignature } from "../src/lib/whatsapp/signature.ts";
import { sanitizeCsvCell } from "../src/components/shared/csv-export-utils.ts";
import { buildBalanceSeries } from "../src/lib/analytics/balance-series.ts";
import {
  monthRange,
  parseMonthKey,
  shiftMonthKey,
} from "../src/lib/month-key.ts";
import {
  buildDailyCashflow,
  shiftDateKey,
} from "../src/lib/analytics/daily.ts";
import {
  describeSchedule,
  daysInMonthOf,
  isScheduleDueOn,
  isoWeekday,
} from "../src/lib/recurring.ts";
import {
  getJakartaDateKey,
  getJakartaMonthKey,
  isDateKeyInRange,
} from "../src/lib/date-jakarta.ts";
import {
  daysAgoKey,
  isFutureDateKey,
  isValidDateKey,
  isValidTimeZone,
  toProfileDateKey,
  getTodayKey,
} from "../src/lib/date-utils.ts";
import {
  formatArchivable,
  formatCurrency,
  formatDate,
  formatMonthYear,
  formatShortDate,
  toDateKey,
  todayDateKey,
} from "../src/lib/format.ts";
import {
  resolveAccountCurrentBalance,
  summarizeMonthlyCashflow,
} from "../src/lib/finance-queries.ts";
import {
  formatCurrencyText,
  readCurrencyText,
} from "../src/lib/currency-text.ts";
import {
  buildSearchFilter,
  transactionSearchSchema,
} from "../src/features/transactions/search.ts";
import { deletedTransactionSchema } from "../src/features/transactions/restore.ts";
import { isSameContribution } from "../src/features/saving-goals/same-contribution.ts";
import { isSameTransaction } from "../src/features/transactions/same-transaction.ts";
import { safeNextPath } from "../src/lib/auth/redirects.ts";
import { safeEqualString } from "../src/lib/security.ts";
import { fetchAllRows } from "../src/lib/supabase/paginate.ts";
import { applyFieldErrors } from "../src/lib/forms.ts";
import {
  invalidInput,
  isRateLimited,
  MESSAGES,
  normalizeEmail,
} from "../src/features/auth/action-helpers.ts";
import {
  createAccountSchema,
  updateAccountSchema,
} from "../src/lib/validations/accounts.ts";
import {
  createBudgetSchema,
  updateBudgetSchema,
} from "../src/lib/validations/budgets.ts";
import {
  addGoalContributionSchema,
  createSavingGoalSchema,
} from "../src/lib/validations/saving-goals.ts";
import { recurringIncomeSchema } from "../src/lib/validations/recurring-incomes.ts";
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../src/lib/validations/auth.ts";
import { updateProfileSettingsSchema } from "../src/lib/validations/settings.ts";
import { onboardingSchema } from "../src/lib/validations/onboarding.ts";
import {
  createTransactionActionSchema,
  createTransactionSchema,
  updateTransactionSchema,
} from "../src/lib/validations/transactions.ts";

let failures = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

const clean = (text) => String(text).replace(/\u00a0/g, " ");
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// ---------- WhatsApp parser, codes, signature ----------

test("parses makan siang 25rb", () => {
  assert.deepEqual(parseTransactionMessage("makan siang 25rb"), {
    type: "expense",
    amount: 25000,
    note: "makan siang",
  });
});

test("parses gaji 2jt as income", () => {
  assert.deepEqual(parseTransactionMessage("gaji 2jt"), {
    type: "income",
    amount: 2_000_000,
    note: "gaji",
  });
});

test("parses /keluar command and strips it from the note", () => {
  assert.deepEqual(parseTransactionMessage("/keluar 50rb bensin"), {
    type: "expense",
    amount: 50000,
    note: "bensin",
  });
});

test("parses 1,5jt", () => {
  assert.equal(parseTransactionMessage("1,5jt bonus")?.amount, 1_500_000);
});

test("parses Rp 250.000", () => {
  assert.equal(
    parseTransactionMessage("bayar listrik Rp 250.000")?.amount,
    250000,
  );
});

test("ignores a quantity and picks the money token", () => {
  assert.equal(parseTransactionMessage("beli 2 buku 50rb")?.amount, 50000);
});

test("treats a bare small number as thousands", () => {
  assert.equal(parseTransactionMessage("makan 25")?.amount, 25000);
});

test("parses dotted thousands", () => {
  assert.equal(parseAmountToken("2.500.000"), 2_500_000);
});

test("parses decimal comma and juta suffix", () => {
  assert.equal(parseAmountToken("1,5juta"), 1_500_000);
  assert.equal(parseAmountToken("Rp 2.500"), 2500);
  assert.equal(parseAmountToken("25"), 25);
});

test("rejects zero, non-numeric, and above-limit amounts", () => {
  assert.equal(parseAmountToken("0"), null);
  assert.equal(parseAmountToken("abc"), null);
  assert.equal(parseAmountToken("1.000.000.000.001"), null);
  assert.equal(parseTransactionMessage("makan tanpa nominal"), null);
});

test("parses explicit income command", () => {
  assert.deepEqual(parseTransactionMessage("/masuk 500rb freelance"), {
    type: "income",
    amount: 500000,
    note: "freelance",
  });
});

test("truncates very long notes to 200 characters", () => {
  const parsed = parseTransactionMessage(`makan 25rb ${"x".repeat(300)}`);
  assert.equal(parsed?.note.length, 200);
});

test("detects transfers and top ups", () => {
  assert.equal(isTransferMessage("transfer 100rb ke BCA"), true);
  assert.equal(isTransferMessage("top up gopay 100rb"), true);
  assert.equal(isTransferMessage("tarik tunai 200rb"), true);
  assert.equal(isTransferMessage("makan siang 25rb"), false);
});

test("treats cashback and refund purchases as income", () => {
  assert.equal(
    parseTransactionMessage("cashback belanja 50rb")?.type,
    "income",
  );
  assert.equal(
    parseTransactionMessage("terima refund belanja 50rb")?.type,
    "income",
  );
});

test("normalizes phone numbers to E.164-ish digits", () => {
  assert.equal(normalizePhone("+62 812-3456-7890"), "+6281234567890");
  assert.equal(normalizePhone("0812 3456 7890"), "+081234567890");
  assert.equal(normalizePhone("1234567"), null);
  assert.equal(normalizePhone("1234567890123456"), null);
});

test("matches category by exact name, keyword hint, and fallback", () => {
  const categories = [
    { id: "food", name: "Makanan & Minuman", kind: "expense" },
    { id: "other", name: "Lainnya", kind: "expense" },
  ];
  assert.equal(matchCategoryId("makan siang 25rb", categories), "food");
  assert.equal(matchCategoryId("kopi 25rb", categories), "food");
  assert.equal(matchCategoryId("parkir 5rb", categories), "other");
  assert.equal(matchCategoryId("apa saja", []), null);
});

test("matches account only when unambiguous or named", () => {
  const accounts = [
    { id: "bca", name: "BCA" },
    { id: "gopay", name: "GoPay" },
  ];
  assert.equal(matchAccountId("makan 25rb gopay", accounts), "gopay");
  assert.equal(matchAccountId("makan 25rb", accounts), null);
  assert.equal(
    matchAccountId("makan 25rb", [{ id: "cash", name: "Tunai" }]),
    "cash",
  );
});

test("generates codes from safe alphabet and hashes deterministically", () => {
  const code = generateLinkCode();
  assert.equal(code.length, 8);
  assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
  assert.equal(generateLinkCode(12).length, 12);
  const many = new Set(Array.from({ length: 200 }, () => generateLinkCode()));
  assert.ok(many.size > 190);
  assert.equal(normalizeLinkCode(" ab-cd "), "ABCD");
  assert.equal(hashLinkCode(" ab-cd "), hashLinkCode("ABCD"));
  assert.equal(hashLinkCode("ABCD").length, 64);
});

test("verifies WhatsApp webhook signatures", () => {
  const body = JSON.stringify({ hello: "world" });
  const secret = "test-secret";
  const signature =
    "sha256=" + createHmac("sha256", secret).update(body, "utf8").digest("hex");
  assert.equal(verifyWhatsAppSignature(body, signature, secret), true);
  assert.equal(verifyWhatsAppSignature(body, signature, "wrong-secret"), false);
  assert.equal(verifyWhatsAppSignature(body, null, secret), false);
  assert.equal(verifyWhatsAppSignature(body, "sha256=abc", secret), false);
  assert.equal(verifyWhatsAppSignature(body, signature, ""), false);
});

// ---------- Date, timezone, currency ----------

test("adds a month without overflowing the month end", () => {
  assert.equal(addPeriodKey("2026-01-31", "monthly", 1), "2026-02-28");
  assert.equal(addPeriodKey("2024-01-31", "monthly", 1), "2024-02-29");
  assert.equal(addPeriodKey("2025-12-31", "monthly", 1), "2026-01-31");
  assert.equal(addPeriodKey("2024-01-31", "monthly", -1), "2023-12-31");
  assert.equal(addPeriodKey("2024-02-29", "yearly", 1), "2025-02-28");
  assert.equal(addPeriodKey("2024-02-29", "yearly", 4), "2028-02-29");
  assert.equal(addPeriodKey("2026-01-01", "weekly", 2), "2026-01-15");
});

test("builds the current monthly budget window from its anchor", () => {
  assert.deepEqual(
    getBudgetWindow(
      { period: "monthly", starts_on: "2026-01-15" },
      "2026-03-10",
    ),
    { startDate: "2026-02-15", endDate: "2026-03-15" },
  );
});

test("month-end anchor has no gap after a short month", () => {
  assert.deepEqual(
    getBudgetWindow(
      { period: "monthly", starts_on: "2026-01-31" },
      "2026-03-29",
    ),
    { startDate: "2026-02-28", endDate: "2026-03-31" },
  );
});

test("month-end anchor rolls over cleanly on the next anchor day", () => {
  assert.deepEqual(
    getBudgetWindow(
      { period: "monthly", starts_on: "2026-01-31" },
      "2026-03-31",
    ),
    { startDate: "2026-03-31", endDate: "2026-04-30" },
  );
});

test("future anchor and ends_on cap the budget window", () => {
  assert.deepEqual(
    getBudgetWindow(
      { period: "monthly", starts_on: "2026-12-01" },
      "2026-11-15",
    ),
    { startDate: "2026-12-01", endDate: "2027-01-01" },
  );
  assert.deepEqual(
    getBudgetWindow(
      {
        period: "monthly",
        starts_on: "2026-01-01",
        ends_on: "2026-01-20",
      },
      "2026-01-10",
    ),
    { startDate: "2026-01-01", endDate: "2026-01-21" },
  );
});

test("every day for years belongs to exactly one anchored monthly window", () => {
  const anchor = "2016-01-31";
  const start = "2016-01-31";
  const end = "2025-12-31";
  let day = start;
  let seen = 0;
  while (day <= end) {
    const window = getBudgetWindow(
      { period: "monthly", starts_on: anchor },
      day,
    );
    assert.ok(window.startDate <= day && day < window.endDate, {
      day,
      window,
    });
    const next = shiftDateKey(window.startDate, 32);
    const nextWindow = getBudgetWindow(
      { period: "monthly", starts_on: anchor },
      next,
    );
    assert.ok(nextWindow.startDate >= window.startDate);
    day = shiftDateKey(day, 1);
    seen += 1;
  }
  assert.equal(seen, 3623);
});

test("weekly and yearly windows cover multi-year ranges without gaps", () => {
  for (const period of ["weekly", "yearly"]) {
    let day = "2022-01-01";
    const end = "2025-12-31";
    while (day <= end) {
      const window = getBudgetWindow({ period, starts_on: "2022-01-01" }, day);
      assert.ok(window.startDate <= day && day < window.endDate, {
        period,
        day,
        window,
      });
      day = shiftDateKey(day, 1);
    }
  }
});

test("budget expense matching respects category, window, and exclusive end", () => {
  const budget = {
    category_id: "food",
    period: "monthly",
    starts_on: "2026-01-01",
  };
  const inWindow = {
    id: "1",
    amount: 25000,
    category_id: "food",
    occurred_on: "2026-01-15",
  };
  assert.equal(expenseMatchesBudget(budget, inWindow, "2026-01-20"), true);
  assert.equal(
    expenseMatchesBudget(
      budget,
      { ...inWindow, category_id: "transport" },
      "2026-01-20",
    ),
    false,
  );
  assert.equal(
    expenseMatchesBudget(
      budget,
      { ...inWindow, occurred_on: "2026-02-01" },
      "2026-01-20",
    ),
    false,
  );
  assert.equal(
    expenseMatchesBudget(
      budget,
      { ...inWindow, occurred_on: "2026-01-01" },
      "2026-01-31",
    ),
    true,
  );
  assert.equal(
    computeBudgetSpent(
      budget,
      [
        inWindow,
        { ...inWindow, id: "2", amount: "5000" },
        { ...inWindow, id: "3", category_id: "other" },
      ],
      "2026-01-20",
    ),
    30000,
  );
});

test("Jakarta date and month keys respect the WIB day boundary", () => {
  assert.equal(
    getJakartaDateKey(new Date("2025-12-31T16:59:59Z")),
    "2025-12-31",
  );
  assert.equal(
    getJakartaDateKey(new Date("2025-12-31T17:00:00Z")),
    "2026-01-01",
  );
  assert.equal(getJakartaMonthKey(new Date("2026-01-31T17:30:00Z")), "2026-02");
  assert.equal(
    isDateKeyInRange("2026-01-15", "2026-01-01", "2026-01-31"),
    true,
  );
  assert.equal(
    isDateKeyInRange("2026-02-01", "2026-01-01", "2026-01-31"),
    false,
  );
  assert.equal(isDateKeyInRange("", "2026-01-01"), false);
});

test("profile date helpers and valid timezones", () => {
  assert.equal(
    toProfileDateKey("2025-12-31T17:30:00Z", "Asia/Jakarta"),
    "2026-01-01",
  );
  assert.match(toProfileDateKey("not-a-date"), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(getTodayKey("Asia/Jakarta"), todayDateKey("Asia/Jakarta"));
  assert.equal(daysAgoKey(0, "Asia/Jakarta"), getTodayKey("Asia/Jakarta"));
  assert.match(daysAgoKey(45, "Asia/Jakarta"), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(isValidTimeZone("Asia/Jakarta"), true);
  assert.equal(isValidTimeZone("UTC"), true);
  assert.equal(isValidTimeZone("Mars/Olympus"), false);
  assert.equal(isValidTimeZone(""), false);
  assert.equal(isValidDateKey("2026-01-15"), true);
  assert.equal(isValidDateKey("2024-02-29"), true);
  assert.equal(isValidDateKey("2026-02-29"), false);
  assert.equal(isValidDateKey("2026-02-31"), false);
  assert.equal(isValidDateKey("2026-13-01"), false);
  assert.equal(isValidDateKey("15-01-2026"), false);
});

test("date-only keys do not shift in west-of-UTC timezones", () => {
  assert.equal(formatDate("2026-01-15", "America/New_York"), "15 Januari 2026");
  assert.equal(formatShortDate("2026-01-15", "America/New_York"), "15 Jan");
  assert.equal(
    formatMonthYear("2026-01-15", "America/New_York"),
    "Januari 2026",
  );
  assert.equal(toDateKey("2026-01-15", "America/New_York"), "2026-01-15");
  assert.equal(toDateKey("2025-12-31T17:30:00Z", "Asia/Jakarta"), "2026-01-01");
  assert.equal(
    formatDate("2025-12-31T17:30:00Z", "Asia/Jakarta"),
    "1 Januari 2026",
  );
  assert.equal(toDateKey("not-a-date"), null);
  assert.equal(formatDate("not-a-date"), "—");
});

test("formats IDR, signed, compact, and invalid amounts consistently", () => {
  assert.equal(clean(formatCurrency(0)), "Rp 0");
  assert.equal(clean(formatCurrency(25000)), "Rp 25.000");
  assert.equal(clean(formatCurrency(-5000)), "-Rp 5.000");
  assert.equal(clean(formatCurrency(-5000, { signed: true })), "−Rp 5.000");
  assert.equal(
    clean(formatCurrency(1_500_000, { compact: true })),
    "Rp 1,5 jt",
  );
  assert.equal(
    clean(formatCurrency(1_000_000_000_000)),
    "Rp 1.000.000.000.000",
  );
  assert.equal(formatCurrency(Number.NaN), "—");
  assert.equal(formatCurrency(Infinity), "—");
});

// ---------- Shared finance helpers ----------

test("monthly cashflow summarizes current month and ignores transfers", () => {
  const result = summarizeMonthlyCashflow(
    [
      { type: "income", amount: 500000, occurred_on: "2026-02-01" },
      { type: "expense", amount: 125000, occurred_on: "2026-02-10" },
      { type: "transfer", amount: 999999, occurred_on: "2026-02-11" },
      { type: "income", amount: 900000, occurred_on: "2026-01-31" },
    ],
    new Date("2026-02-15T10:00:00+07:00"),
    "Asia/Jakarta",
  );
  assert.deepEqual(result, {
    monthKey: "2026-02",
    monthlyIncome: 500000,
    monthlyExpense: 125000,
    monthlyNet: 375000,
  });
});

test("monthly cashflow falls back to created_at in profile timezone", () => {
  const result = summarizeMonthlyCashflow(
    [
      {
        type: "income",
        amount: 700000,
        occurred_on: null,
        created_at: "2026-01-31T17:30:00Z",
      },
      {
        type: "expense",
        amount: 200000,
        occurred_on: null,
        created_at: "2026-01-31T16:59:00Z",
      },
    ],
    new Date("2026-02-15T10:00:00+07:00"),
    "Asia/Jakarta",
  );
  assert.equal(result.monthlyIncome, 700000);
  assert.equal(result.monthlyExpense, 0);
  assert.equal(result.monthlyNet, 700000);
});

test("resolves account balance from numeric strings and fallbacks", () => {
  assert.equal(
    resolveAccountCurrentBalance({ id: "a", current_balance: "1200.50" }),
    1200.5,
  );
  assert.equal(
    resolveAccountCurrentBalance({
      id: "a",
      current_balance: null,
      balance: 500,
    }),
    500,
  );
  assert.equal(
    resolveAccountCurrentBalance({
      id: "a",
      current_balance: null,
      initial_balance: "250",
    }),
    250,
  );
  assert.equal(resolveAccountCurrentBalance({ id: "a" }), 0);
  assert.equal(
    resolveAccountCurrentBalance({ id: "a", current_balance: "bad" }),
    0,
  );
});

test("recurring schedules handle weekdays, month-end clamp, and labels", () => {
  assert.equal(isoWeekday("2026-01-01"), 4);
  assert.equal(isoWeekday("2026-01-04"), 7);
  assert.equal(daysInMonthOf("2024-02-10"), 29);
  assert.equal(daysInMonthOf("2025-02-10"), 28);
  const daily = {
    frequency: "daily",
    active_days: [1, 2, 3, 4, 5],
    day_of_month: null,
    use_last_day_of_month: false,
  };
  assert.equal(isScheduleDueOn(daily, "2026-01-02"), true);
  assert.equal(isScheduleDueOn(daily, "2026-01-03"), false);
  const monthly31 = {
    frequency: "monthly",
    active_days: [1],
    day_of_month: 31,
    use_last_day_of_month: false,
  };
  assert.equal(isScheduleDueOn(monthly31, "2026-02-28"), true);
  assert.equal(isScheduleDueOn(monthly31, "2026-03-30"), false);
  assert.equal(isScheduleDueOn(monthly31, "2026-03-31"), true);
  assert.equal(isScheduleDueOn(monthly31, "2026-04-30"), true);
  const monthlyLast = {
    frequency: "monthly",
    active_days: [1],
    day_of_month: null,
    use_last_day_of_month: true,
  };
  assert.equal(isScheduleDueOn(monthlyLast, "2026-04-30"), true);
  assert.equal(isScheduleDueOn(monthlyLast, "2026-04-29"), false);
  assert.equal(
    describeSchedule({ ...daily, active_days: [1, 2, 3, 4, 5, 6, 7] }),
    "Setiap hari",
  );
  assert.equal(describeSchedule(daily), "Sen, Sel, Rab, Kam, Jum");
  assert.equal(describeSchedule(monthly31), "Setiap tanggal 31");
  assert.equal(describeSchedule(monthlyLast), "Setiap akhir bulan");
});

test("recurring schedules count correctly across 10 years", () => {
  const daily = {
    frequency: "daily",
    active_days: [1, 2, 3, 4, 5],
    day_of_month: null,
    use_last_day_of_month: false,
  };
  const monthlyLast = {
    frequency: "monthly",
    active_days: [1],
    day_of_month: null,
    use_last_day_of_month: true,
  };
  const monthly31 = {
    frequency: "monthly",
    active_days: [1],
    day_of_month: 31,
    use_last_day_of_month: false,
  };
  let weekdays = 0;
  let lastDays = 0;
  let day31s = 0;
  let day = "2016-01-01";
  const end = "2025-12-31";
  while (day <= end) {
    if (isScheduleDueOn(daily, day)) weekdays += 1;
    if (isScheduleDueOn(monthlyLast, day)) lastDays += 1;
    if (isScheduleDueOn(monthly31, day)) day31s += 1;
    day = shiftDateKey(day, 1);
  }
  assert.ok(weekdays > 2600 && weekdays < 2610);
  assert.equal(lastDays, 120);
  assert.equal(day31s, 120);
});

test("daily cashflow covers empty days and ignores transfers", () => {
  const rows = buildDailyCashflow(
    [
      { type: "income", amount: 100000, occurred_on: "2026-01-15" },
      { type: "expense", amount: 25000, occurred_on: "2026-01-15" },
      { type: "transfer", amount: 500000, occurred_on: "2026-01-15" },
      { type: "expense", amount: 10000, occurred_on: "2026-01-14" },
      { type: "expense", amount: 99999, occurred_on: "2025-12-01" },
    ],
    "2026-01-15",
    14,
  );
  assert.equal(rows.length, 14);
  assert.equal(rows[0].date, "2026-01-15");
  assert.equal(rows[0].income, 100000);
  assert.equal(rows[0].expense, 25000);
  assert.equal(rows[0].net, 75000);
  assert.equal(rows[0].count, 2);
  assert.equal(rows[1].date, "2026-01-14");
  assert.equal(rows[1].expense, 10000);
  assert.equal(rows[2].date, "2026-01-13");
  assert.equal(rows[2].count, 0);
  assert.equal(shiftDateKey("2024-02-28", 1), "2024-02-29");
  assert.equal(shiftDateKey("2024-02-28", 2), "2024-03-01");
  assert.equal(shiftDateKey("2024-12-31", 1), "2025-01-01");
  assert.equal(shiftDateKey("2025-01-01", -1), "2024-12-31");
  assert.equal(
    shiftDateKey("2026-01-01", 3650),
    shiftDateKey(shiftDateKey("2026-01-01", 1825), 1825),
  );
});

// ---------- Auth/redirect/forms/CSV/pagination helpers ----------

test("safeNextPath only accepts internal paths", () => {
  assert.equal(
    safeNextPath("/transactions?filter=all"),
    "/transactions?filter=all",
  );
  assert.equal(safeNextPath("/overview"), "/overview");
  assert.equal(safeNextPath("https://evil.example"), "/overview");
  assert.equal(safeNextPath("//evil.example"), "/overview");
  assert.equal(safeNextPath("/\\evil.example"), "/overview");
  assert.equal(safeNextPath("/foo\nbar"), "/overview");
  assert.equal(safeNextPath(null), "/overview");
  assert.equal(safeNextPath("", "/login"), "/login");
});

test("safeEqualString compares exact strings", () => {
  assert.equal(safeEqualString("abc", "abc"), true);
  assert.equal(safeEqualString("abc", "abd"), false);
  assert.equal(safeEqualString("abc", "abcd"), false);
  assert.equal(safeEqualString("", ""), true);
});

test("normalizes email and classifies auth rate limits", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(isRateLimited({ status: 429 }), true);
  assert.equal(
    isRateLimited({ status: 400, code: "over_email_send_rate_limit" }),
    true,
  );
  assert.equal(
    isRateLimited({ status: 400, code: "invalid_credentials" }),
    false,
  );
  const parsed = registerSchema.safeParse({
    email: "bad",
    password: "abc",
    confirmPassword: "x",
  });
  assert.equal(parsed.success, false);
  const failure = invalidInput(parsed.error);
  assert.equal(failure.ok, false);
  assert.ok(failure.fieldErrors.email?.length);
  assert.equal(MESSAGES.invalidCredentials.length > 0, true);
});

test("applyFieldErrors maps server errors onto fields", () => {
  const calls = [];
  applyFieldErrors((name, options) => calls.push({ name, options }), {
    email: ["Email salah"],
    password: [],
  });
  assert.deepEqual(calls, [
    { name: "email", options: { type: "server", message: "Email salah" } },
  ]);
});

test("sanitizes CSV formula cells and escapes quotes", () => {
  assert.equal(sanitizeCsvCell("=SUM(A1)"), '"\'=SUM(A1)"');
  assert.equal(sanitizeCsvCell("  @cmd"), '"\'  @cmd"');
  assert.equal(sanitizeCsvCell("+123"), '"\'+123"');
  assert.equal(sanitizeCsvCell("\t=1"), '"\'	=1"');
  assert.equal(sanitizeCsvCell(-50000), "-50000");
  assert.equal(sanitizeCsvCell(null), "");
  assert.equal(sanitizeCsvCell(Number.NaN), "0");
  assert.equal(sanitizeCsvCell('a"b'), '"a""b"');
  assert.equal(sanitizeCsvCell("makan, siang"), '"makan, siang"');
});

await testAsync(
  "fetchAllRows paginates long histories and propagates errors",
  async () => {
    const data = Array.from({ length: 2599 }, (_, i) => ({ id: i }));
    let calls = 0;
    const result = await fetchAllRows(async (from, to) => {
      calls += 1;
      return { data: data.slice(from, to + 1), error: null };
    }, 500);
    assert.equal(result.error, null);
    assert.equal(result.data.length, 2599);
    assert.equal(result.data[0].id, 0);
    assert.equal(result.data[2598].id, 2598);
    assert.equal(calls, 6);

    const failed = await fetchAllRows(async () => ({
      data: null,
      error: { code: "500", message: "boom" },
    }));
    assert.equal(failed.error?.code, "500");
    assert.deepEqual(failed.data, []);

    const longTerm = Array.from({ length: 10956 }, (_, i) => ({ id: i }));
    let longCalls = 0;
    const longResult = await fetchAllRows(async (from, to) => {
      longCalls += 1;
      return { data: longTerm.slice(from, to + 1), error: null };
    });
    assert.equal(longResult.data.length, 10956);
    assert.equal(longCalls, 11);

    const fiftyThousand = Array.from({ length: 50_001 }, (_, i) => ({ id: i }));
    let pages50k = 0;
    const result50k = await fetchAllRows(async (from, to) => {
      pages50k += 1;
      return { data: fiftyThousand.slice(from, to + 1), error: null };
    });
    assert.equal(result50k.data.length, 50_001);
    assert.equal(result50k.data[50_000].id, 50_000);
    assert.equal(pages50k, 51);
  },
);

// ---------- Validation schemas: all feature forms ----------

test("transaction schema accepts valid shapes and rejects invalid money/dates", () => {
  const base = {
    type: "expense",
    accountId: uuid(1),
    categoryId: "",
    amount: 25000,
    occurredOn: "2026-01-15",
    note: "makan siang",
  };
  assert.equal(createTransactionSchema.safeParse(base).success, true);
  assert.equal(
    createTransactionSchema.safeParse({ ...base, amount: 0 }).success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, amount: -5 }).success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, amount: 100.5 }).success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, amount: 1_000_000_000_001 })
      .success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, amount: "abc" }).success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, note: "x".repeat(201) })
      .success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, occurredOn: "15-01-2026" })
      .success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, occurredOn: "2026-02-31" })
      .success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({
      ...base,
      type: "transfer",
      transferAccountId: uuid(2),
    }).success,
    true,
  );
  assert.equal(
    createTransactionSchema.safeParse({ ...base, type: "transfer" }).success,
    false,
  );
  assert.equal(
    createTransactionSchema.safeParse({
      ...base,
      type: "transfer",
      transferAccountId: uuid(1),
    }).success,
    false,
  );
  assert.equal(
    updateTransactionSchema.safeParse({ ...base, id: "tx-1" }).success,
    true,
  );
  assert.equal(
    createTransactionActionSchema.safeParse({
      ...base,
      clientRequestId: "A1B2C3D4-E5F6-47A8-9ABC-1234567890AB",
    }).success,
    true,
  );
  assert.equal(
    createTransactionActionSchema.safeParse({
      ...base,
      clientRequestId: "not-a-uuid",
    }).success,
    false,
  );
});

test("account schema validates names and whole-rupiah balances", () => {
  assert.equal(
    createAccountSchema.safeParse({
      name: "BCA Utama",
      type: "bank",
      initialBalance: 0,
    }).success,
    true,
  );
  assert.equal(
    createAccountSchema.safeParse({
      name: "Kartu Kredit",
      type: "credit_card",
      initialBalance: -500000,
    }).success,
    true,
  );
  assert.equal(
    createAccountSchema.safeParse({
      name: "A",
      type: "cash",
      initialBalance: 0,
    }).success,
    false,
  );
  assert.equal(
    createAccountSchema.safeParse({
      name: "BCA",
      type: "cash",
      initialBalance: 100.5,
    }).success,
    false,
  );
  assert.equal(
    createAccountSchema.safeParse({
      name: "BCA",
      type: "cash",
      initialBalance: -1_000_000_000_001,
    }).success,
    false,
  );
  assert.equal(
    createAccountSchema.safeParse({
      name: "BCA",
      type: "wallet",
      initialBalance: 0,
    }).success,
    false,
  );
  assert.equal(
    updateAccountSchema.safeParse({
      id: "acc-1",
      name: "BCA",
      type: "bank",
      initialBalance: 100000,
    }).success,
    true,
  );
});

// ---------- Input Rupiah (QA K1 dan K2) ----------

/** Meniru pengguna mengetik satu karakter demi satu di kolom nominal. */
function typeAmount(keys, start = "") {
  let state = { text: start, value: "" };
  for (const key of keys) {
    state = readCurrencyText(
      key === "<" ? state.text.slice(0, -1) : state.text + key,
      state.text,
    );
  }
  return state;
}

test("K1: titik ribuan dibaca sebagai ribuan, diketik maupun ditempel", () => {
  for (const [input, value, text] of [
    ["1.000.000", 1_000_000, "1.000.000"],
    ["1000000", 1_000_000, "1.000.000"],
    ["1.000", 1000, "1.000"],
    ["25.500", 25_500, "25.500"],
    ["0500", 500, "500"],
  ]) {
    assert.deepEqual(typeAmount(input), { text, value }, `ketik ${input}`);
    assert.deepEqual(
      typeAmount(input, "0"),
      { text, value },
      `ketik ${input} setelah 0 bawaan`,
    );
    assert.deepEqual(
      readCurrencyText(input),
      { text, value },
      `tempel ${input}`,
    );
  }
  assert.deepEqual(readCurrencyText("Rp 1.500.000"), {
    text: "1.500.000",
    value: 1_500_000,
  });
  assert.equal(typeAmount("abc").value, "");
  assert.equal(typeAmount("").value, "");
});

test("K1: menghapus dan menyisipkan angka tetap diformat ulang", () => {
  assert.deepEqual(typeAmount("1000<"), { text: "100", value: 100 });
  assert.deepEqual(typeAmount("1000000<<<<"), { text: "100", value: 100 });
  assert.deepEqual(readCurrencyText("1.0500", "1.000"), {
    text: "10.500",
    value: 10_500,
  });
});

test("K1/K2: tanda minus dipertahankan, tidak dibuang diam-diam", () => {
  assert.deepEqual(typeAmount("-500000"), {
    text: "-500.000",
    value: -500_000,
  });
  assert.deepEqual(typeAmount("-500000", "0"), {
    text: "-500.000",
    value: -500_000,
  });
  assert.equal(readCurrencyText("−Rp 50.000").value, -50_000);
  assert.ok(Number.isNaN(typeAmount("-").value));
  assert.ok(Number.isNaN(typeAmount("50-").value));
});

test("K2: koma desimal tidak pernah melipatgandakan nominal", () => {
  assert.deepEqual(typeAmount("25.500,75"), {
    text: "25.500,75",
    value: 25_500.75,
  });
  assert.deepEqual(typeAmount("25500,75"), {
    text: "25.500,75",
    value: 25_500.75,
  });
  assert.equal(readCurrencyText("Rp25.500,00").value, 25_500);
  assert.equal(typeAmount("25500,75<<<").value, 25_500);
});

test("K2: penulisan yang tidak jelas ditolak, bukan ditebak", () => {
  for (const input of ["25500.75", "1,000,000", "1,000", "1.5", "1.00", ",5"]) {
    assert.ok(Number.isNaN(readCurrencyText(input).value), `tempel ${input}`);
    assert.ok(Number.isNaN(typeAmount(input).value), `ketik ${input}`);
  }
  assert.ok(
    Number.isNaN(readCurrencyText("25500.75", "1.000.000").value),
    "menimpa nominal lama",
  );
});

test("K1/K2: nilai tersimpan ditampilkan sama saat diedit", () => {
  for (const [value, text] of [
    [1_000_000, "1.000.000"],
    [-500_000, "-500.000"],
    [0, "0"],
    ["", ""],
    [null, ""],
    [undefined, ""],
  ]) {
    assert.equal(formatCurrencyText(value), text);
  }
});

test("K1: skema rekening menolak saldo kosong dan teks", () => {
  const base = { name: "BCA", type: "bank" };
  const message = (initialBalance) =>
    createAccountSchema.safeParse({ ...base, initialBalance }).error?.issues[0]
      ?.message;
  assert.equal(message(0), undefined);
  assert.equal(message(-500_000), undefined);
  assert.equal(message(""), "Isi saldo awal. Ketik 0 kalau belum ada uangnya.");
  assert.equal(message(Number.NaN), "Tulis saldo seperti 1.000.000");
  // Teks "1.000" dulu diam-diam menjadi Rp 1.
  assert.equal(message("1.000"), "Tulis saldo seperti 1.000.000");
});

test("K2: skema transaksi menjelaskan minus, desimal, dan tulisan tidak jelas", () => {
  const message = (amount) =>
    createTransactionSchema.safeParse({
      type: "expense",
      accountId: uuid(1),
      amount,
      occurredOn: "2026-01-15",
    }).error?.issues[0]?.message;
  assert.equal(message(-50_000), "Tulis nominal tanpa tanda minus");
  assert.equal(message(25_500.75), "Nominal Rupiah tidak boleh desimal");
  assert.equal(message(Number.NaN), "Tulis nominal seperti 25.500");
  assert.equal(message(""), "Nominal harus lebih dari 0");
  assert.equal(message(0), "Nominal harus lebih dari 0");
});

test("budget schema validates period, dates, and whole-rupiah limit", () => {
  const base = {
    categoryId: "",
    amount: 500000,
    period: "monthly",
    startsOn: "2026-01-01",
    endsOn: "",
  };
  assert.equal(createBudgetSchema.safeParse(base).success, true);
  assert.equal(
    createBudgetSchema.safeParse({ ...base, amount: 0 }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({ ...base, amount: 12.5 }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({ ...base, period: "daily" }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({ ...base, startsOn: "2026-02-31" }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({ ...base, endsOn: "2026-02-31" }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({
      ...base,
      startsOn: "2026-02-01",
      endsOn: "2026-01-31",
    }).success,
    false,
  );
  assert.equal(
    createBudgetSchema.safeParse({
      ...base,
      startsOn: "2026-02-01",
      endsOn: "2026-02-01",
    }).success,
    true,
  );
  assert.equal(
    updateBudgetSchema.safeParse({ ...base, id: "b-1" }).success,
    true,
  );
});

test("saving goal schema validates target and contribution inputs", () => {
  const goal = {
    name: "Dana Darurat",
    targetAmount: 1_000_000,
    targetDate: "2026-12-31",
    note: "6 bulan pengeluaran",
  };
  assert.equal(createSavingGoalSchema.safeParse(goal).success, true);
  assert.equal(
    createSavingGoalSchema.safeParse({ ...goal, name: "A" }).success,
    false,
  );
  assert.equal(
    createSavingGoalSchema.safeParse({ ...goal, targetAmount: 0 }).success,
    false,
  );
  assert.equal(
    createSavingGoalSchema.safeParse({ ...goal, targetAmount: 10.5 }).success,
    false,
  );
  assert.equal(
    createSavingGoalSchema.safeParse({ ...goal, targetDate: "2026-02-31" })
      .success,
    false,
  );
  assert.equal(
    createSavingGoalSchema.safeParse({ ...goal, targetDate: "" }).success,
    true,
  );
  const contribution = {
    goalId: "goal-1",
    amount: 250000,
    contributedOn: "2026-01-15",
    note: "",
  };
  assert.equal(addGoalContributionSchema.safeParse(contribution).success, true);
  assert.equal(
    addGoalContributionSchema.safeParse({ ...contribution, amount: 0 }).success,
    false,
  );
  assert.equal(
    addGoalContributionSchema.safeParse({ ...contribution, amount: 2.5 })
      .success,
    false,
  );
  assert.equal(
    addGoalContributionSchema.safeParse({
      ...contribution,
      contributedOn: "2026-02-31",
    }).success,
    false,
  );
  assert.equal(
    addGoalContributionSchema.safeParse({
      ...contribution,
      note: "x".repeat(201),
    }).success,
    false,
  );
});

test("recurring income schema validates schedule and whole-rupiah amount", () => {
  const base = {
    title: "Uang Saku",
    amount: 25000,
    accountId: "acc-1",
    categoryId: "",
    savingGoalId: "",
    note: "",
    frequency: "daily",
    activeDays: [1, 2, 3, 4, 5],
    dayOfMonth: 1,
    useLastDayOfMonth: false,
  };
  assert.equal(recurringIncomeSchema.safeParse(base).success, true);
  assert.equal(
    recurringIncomeSchema.safeParse({ ...base, activeDays: [] }).success,
    false,
  );
  assert.equal(
    recurringIncomeSchema.safeParse({ ...base, activeDays: [8] }).success,
    false,
  );
  assert.equal(
    recurringIncomeSchema.safeParse({
      ...base,
      frequency: "monthly",
      dayOfMonth: 32,
    }).success,
    false,
  );
  assert.equal(
    recurringIncomeSchema.safeParse({ ...base, amount: 10.5 }).success,
    false,
  );
  assert.equal(
    recurringIncomeSchema.safeParse({ ...base, title: "A" }).success,
    false,
  );
  assert.equal(
    recurringIncomeSchema.safeParse({ ...base, frequency: "weekly" }).success,
    false,
  );
});

test("K3: kiriman ulang dibedakan dari isian yang sudah diubah", () => {
  const sent = {
    type: "expense",
    account_id: uuid(1),
    transfer_account_id: null,
    category_id: null,
    amount: 50_000,
    occurred_on: "2026-01-15",
    note: "makan",
  };
  assert.equal(isSameTransaction({ ...sent }, sent), true);
  assert.equal(isSameTransaction({ ...sent, amount: "50000" }, sent), true);
  for (const change of [
    { type: "income" },
    { account_id: uuid(2) },
    { transfer_account_id: uuid(3) },
    { category_id: uuid(4) },
    { amount: 75_000 },
    { occurred_on: "2026-01-16" },
    { note: null },
  ]) {
    assert.equal(
      isSameTransaction({ ...sent, ...change }, sent),
      false,
      JSON.stringify(change),
    );
  }
});

test("K4: grafik saldo mengabaikan rekening yang diarsipkan", () => {
  const tx = (type, amount, occurred_on, account_id, transfer = null) => ({
    type,
    amount,
    occurred_on,
    account_id,
    transfer_account_id: transfer,
  });
  // Saldo aktif hari ini: A 700.000 + B 300.000. Rekening "lama" diarsipkan.
  const active = new Set(["A", "B"]);
  const history = [
    tx("expense", 4_000_000, "2026-06-20", "lama"),
    tx("income", 9_000_000, "2026-06-10", "lama"),
    tx("transfer", 200_000, "2026-06-25", "lama", "A"),
    tx("transfer", 50_000, "2026-06-26", "B", "lama"),
    tx("transfer", 100_000, "2026-06-27", "A", "B"),
    tx("expense", "30000", "2026-06-28", "A"),
    tx("income", 10_000, "2026-06-30", "B"),
  ];
  const series = buildBalanceSeries("2026-06-30", 1_000_000, history, active);
  const month = new Map(series["1B"].map((p) => [p.dateKey, p.balance]));
  assert.equal(series["1B"].length, 30);
  assert.equal(month.get("2026-06-30"), 1_000_000);
  assert.equal(month.get("2026-06-29"), 990_000);
  assert.equal(month.get("2026-06-27"), 1_020_000);
  assert.equal(month.get("2026-06-26"), 1_020_000, "transfer A ke B netral");
  assert.equal(month.get("2026-06-25"), 1_070_000, "keluar ke rekening arsip");
  assert.equal(month.get("2026-06-24"), 870_000, "masuk dari rekening arsip");
  assert.equal(month.get("2026-06-01"), 870_000, "belanja rekening arsip");
  for (const span of ["3B", "6B", "1T"]) {
    assert.equal(series[span].length, 12);
    assert.deepEqual(series[span].at(-1), {
      dateKey: "2026-06-30",
      balance: 1_000_000,
    });
  }
});

test("K5: tanggal masa depan dinilai menurut zona waktu profil", () => {
  // 31 Desember 2025 pukul 00.30 WIB, masih 30 Desember di UTC.
  const now = new Date("2025-12-30T17:30:00Z");
  assert.equal(isFutureDateKey("2025-12-31", "Asia/Jakarta", now), false);
  assert.equal(isFutureDateKey("2026-01-01", "Asia/Jakarta", now), true);
  assert.equal(isFutureDateKey("2025-12-31", "UTC", now), true);
  assert.equal(isFutureDateKey("2036-01-01", "Asia/Jakarta", now), true);
  assert.equal(isFutureDateKey("2020-02-29", "Asia/Jakarta", now), false);
});

test("K6: bulan kalender dari alamat, pergeseran, dan rentang tanggal", () => {
  assert.equal(parseMonthKey("2023-02", "2026-12"), "2023-02");
  for (const bad of [
    "",
    "2023-13",
    "2023-2",
    "ngawur",
    undefined,
    ["2023-02"],
  ]) {
    assert.equal(parseMonthKey(bad, "2026-12"), "2026-12");
  }
  assert.equal(shiftMonthKey("2026-01", -1), "2025-12");
  assert.equal(shiftMonthKey("2025-12", 1), "2026-01");
  assert.deepEqual(monthRange("2024-02"), {
    from: "2024-02-01",
    to: "2024-02-29",
  });
  assert.deepEqual(monthRange("2023-02"), {
    from: "2023-02-01",
    to: "2023-02-28",
  });
  assert.deepEqual(monthRange("2026-12"), {
    from: "2026-12-01",
    to: "2026-12-31",
  });
});

test("T3: pencarian server mencakup catatan, rekening, dan kategori", () => {
  const accounts = [
    { id: "a1", name: "BCA Utama" },
    { id: "a2", name: "Jenius Lama" },
    { id: "a3", name: "bca cadangan" },
  ];
  const categories = [{ id: "c1", name: "Makan di BCA" }];
  assert.equal(
    buildSearchFilter("bca", accounts, categories),
    'note.imatch."bca",account_id.in.(a1,a3),transfer_account_id.in.(a1,a3),category_id.in.(c1)',
  );
  assert.equal(
    buildSearchFilter("nasi", accounts, categories),
    'note.imatch."nasi"',
  );
});

test("T3: karakter khusus tidak bisa mengubah filter pencarian", () => {
  /** Membaca balik nilai yang dikutip, seperti yang dilakukan PostgREST. */
  const patternOf = (query) => {
    const quoted = /^note\.imatch\."((?:[^"\\]|\\.)*)"$/.exec(
      buildSearchFilter(query, [], []),
    );
    assert.ok(quoted, `kutipan rusak untuk ${query}`);
    return quoted[1].replace(/\\(.)/g, "$1");
  };
  for (const query of [
    "*",
    "%",
    "_",
    '"',
    "\\",
    "(",
    "a,b",
    "+10%",
    "a.b",
    "[x]{2}|^$",
    '",user_id.neq.x,note.imatch."',
  ]) {
    const pattern = new RegExp(patternOf(query), "i");
    assert.ok(pattern.test(`awal ${query} akhir`), query);
    assert.equal(pattern.test("teks lain sama sekali"), false, query);
  }
});

test("T3: masukan pencarian diperiksa di server", () => {
  const base = { query: "", month: "", type: "all", limit: 100 };
  const valid = (change) =>
    transactionSearchSchema.safeParse({ ...base, ...change }).success;
  assert.equal(valid({}), true);
  assert.equal(valid({ month: "2024-02", type: "transfer" }), true);
  for (const bad of [
    { month: "2024-13" },
    { type: "lain" },
    { limit: 0 },
    { limit: 1e9 },
    { query: "x".repeat(201) },
  ]) {
    assert.equal(valid(bad), false, JSON.stringify(bad));
  }
});

test("T4/T5: nama yang diarsipkan tetap tampil dengan tanda", () => {
  assert.equal(formatArchivable({ name: "BCA", is_archived: false }), "BCA");
  assert.equal(
    formatArchivable({ name: "Jenius Lama", is_archived: true }),
    "Jenius Lama (diarsipkan)",
  );
});

test("S4: data untuk mengurungkan hapus diperiksa di server", () => {
  const transaction = {
    id: uuid(1),
    type: "income",
    account_id: uuid(2),
    transfer_account_id: null,
    category_id: null,
    amount: 50_000,
    occurred_on: "2024-02-29",
    note: null,
    created_at: "2026-12-29T01:02:03.123456+00:00",
    client_request_id: null,
    recurring_income_id: uuid(3),
    wa_message_id: null,
  };
  const contribution = {
    id: uuid(4),
    goal_id: uuid(5),
    amount: 50_000,
    contributed_on: "2024-02-29",
    note: null,
    created_at: "2026-12-29T01:02:03.123456+00:00",
  };
  const parse = (change, contributions = [contribution]) =>
    deletedTransactionSchema.safeParse({
      transaction: { ...transaction, ...change },
      contributions,
    });
  // Dikembalikan persis, termasuk waktu dibuat sampai mikrodetik.
  assert.deepEqual(parse({}).data, {
    transaction,
    contributions: [contribution],
  });
  // Pemilik dari browser tidak pernah diteruskan ke database.
  assert.equal(
    "user_id" in parse({ user_id: uuid(9) }).data.transaction,
    false,
  );
  for (const bad of [
    { amount: -1 },
    { type: "lain" },
    { occurred_on: "2023-02-29" },
    { account_id: "bukan-id" },
  ]) {
    assert.equal(parse(bad).success, false, JSON.stringify(bad));
  }
});

test("K7: setoran target tidak memakai fungsi database yang selalu ditolak", () => {
  const source = readFileSync(
    new URL("../src/features/saving-goals/actions.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(source, /rpc\(\s*"add_goal_contribution"/);
  assert.match(source, /from\("goal_contributions"\)\s*\.insert\(/);
});

test("K7: setoran yang dikirim ulang dikenali, yang diubah tidak ditebak", () => {
  const sent = {
    goal_id: uuid(1),
    amount: 250_000,
    contributed_on: "2026-01-15",
    note: null,
  };
  assert.equal(
    isSameContribution({ ...sent, amount: "250000.00" }, sent),
    true,
  );
  for (const change of [
    { goal_id: uuid(2) },
    { amount: 25_000 },
    { contributed_on: "2026-01-16" },
    { note: "lain" },
  ]) {
    assert.equal(
      isSameContribution({ ...sent, ...change }, sent),
      false,
      JSON.stringify(change),
    );
  }
});

test("K1: skema pemasukan otomatis menjelaskan nominal yang salah", () => {
  const message = (amount) =>
    recurringIncomeSchema.safeParse({
      title: "Uang Saku",
      amount,
      accountId: uuid(1),
      frequency: "daily",
      activeDays: [1],
      dayOfMonth: 1,
      useLastDayOfMonth: false,
    }).error?.issues[0]?.message;
  assert.equal(message(typeAmount("25.000").value), undefined);
  assert.equal(message(""), "Isi nominal tiap pemasukan");
  assert.equal(
    message(typeAmount("1.5").value),
    "Tulis nominal seperti 25.500",
  );
  assert.equal(
    message(typeAmount("-5000").value),
    "Tulis nominal tanpa tanda minus",
  );
  assert.equal(
    message(typeAmount("25.500,75").value),
    "Nominal harus Rupiah bulat",
  );
  assert.equal(message(0), "Nominal harus lebih dari 0");
});

test("auth schemas validate passwords, byte limit, and confirmation", () => {
  assert.equal(
    loginSchema.safeParse({ email: "user@example.com", password: "x" }).success,
    true,
  );
  assert.equal(
    loginSchema.safeParse({ email: "bukan-email", password: "x" }).success,
    false,
  );
  const password = "Rahasia123";
  const register = {
    email: "user@example.com",
    password,
    confirmPassword: password,
  };
  assert.equal(registerSchema.safeParse(register).success, true);
  assert.equal(
    registerSchema.safeParse({ ...register, confirmPassword: "beda" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ ...register, password: "abcdefgh" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({
      ...register,
      password: "Abcdefg1",
      confirmPassword: "Abcdefg1",
    }).success,
    true,
  );
  assert.equal(
    registerSchema.safeParse({ ...register, password: "a1" + "b".repeat(71) })
      .success,
    false,
  );
  assert.equal(resetPasswordSchema.safeParse(register).success, true);
});

test("settings and onboarding schemas validate timezone and currency", () => {
  const settings = {
    displayName: "Budi",
    lifeStage: "working",
    currency: "IDR",
    timezone: "Asia/Jakarta",
  };
  assert.equal(updateProfileSettingsSchema.safeParse(settings).success, true);
  assert.equal(
    updateProfileSettingsSchema.safeParse({ ...settings, currency: "USD" })
      .success,
    false,
  );
  assert.equal(
    updateProfileSettingsSchema.safeParse({
      ...settings,
      timezone: "Mars/Olympus",
    }).success,
    false,
  );
  assert.equal(
    updateProfileSettingsSchema.safeParse({ ...settings, displayName: "A" })
      .success,
    false,
  );
  const onboarding = {
    displayName: "Budi",
    lifeStage: "university",
    currency: "IDR",
    timezone: "Asia/Makassar",
  };
  assert.equal(onboardingSchema.safeParse(onboarding).success, true);
  assert.equal(
    onboardingSchema.safeParse({ ...onboarding, timezone: "Invalid/Zone" })
      .success,
    false,
  );
});

// ---------- Long-term simulation: 10 years of daily ledger ----------

await testAsync(
  "10-year simulation: monthly reports, budgets, pagination, and validation stay accurate",
  async () => {
    const startKey = "2016-01-01";
    const totalDays = 3652; // 2016-2025 includes three leap years
    const rows = [];
    const expectedByMonth = new Map();
    const accounts = [uuid(1), uuid(2)];
    const categoryExpense = uuid(10);
    const categoryIncome = uuid(11);

    for (let i = 0; i < totalDays; i += 1) {
      const date = shiftDateKey(startKey, i);
      const month = date.slice(0, 7);
      const monthEntry = expectedByMonth.get(month) ?? {
        income: 0,
        expense: 0,
      };
      const income = 10_000_000 + (i % 7) * 1000;
      const expense = 50_000 + (i % 28) * 1000;
      rows.push(
        {
          type: "income",
          accountId: accounts[0],
          transferAccountId: "",
          categoryId: categoryIncome,
          amount: income,
          occurredOn: date,
          note: "gaji harian",
        },
        {
          type: "expense",
          accountId: accounts[0],
          transferAccountId: "",
          categoryId: categoryExpense,
          amount: expense,
          occurredOn: date,
          note: "belanja harian",
        },
      );
      monthEntry.income += income;
      monthEntry.expense += expense;
      if (i % 10 === 0) {
        rows.push({
          type: "transfer",
          accountId: accounts[0],
          transferAccountId: accounts[1],
          categoryId: "",
          amount: 500_000,
          occurredOn: date,
          note: "pindah dana",
        });
      }
      expectedByMonth.set(month, monthEntry);
    }

    assert.equal(rows.length, 3652 * 2 + 366);
    assert.equal(expectedByMonth.size, 120);

    const dbRows = rows.map((row) => ({
      type: row.type,
      account_id: row.accountId,
      transfer_account_id: row.transferAccountId || null,
      category_id: row.categoryId || null,
      amount: row.amount,
      occurred_on: row.occurredOn,
      note: row.note,
    }));

    // Semua transaksi hasil simulasi lolos validasi form.
    for (const row of rows) {
      const parsed = createTransactionSchema.safeParse(row);
      assert.equal(parsed.success, true);
    }

    // Laporan bulanan untuk 120 bulan tetap sama dengan ekspektasi.
    for (const [month, expected] of expectedByMonth) {
      const report = summarizeMonthlyCashflow(
        dbRows,
        new Date(`${month}-15T12:00:00+07:00`),
        "Asia/Jakarta",
      );
      assert.equal(report.monthKey, month);
      assert.equal(report.monthlyIncome, expected.income, `income ${month}`);
      assert.equal(report.monthlyExpense, expected.expense, `expense ${month}`);
      assert.equal(report.monthlyNet, expected.income - expected.expense);
    }

    // Anggaran bulanan ber-anchor tanggal 31 tidak pernah kehilangan hari.
    const budget = {
      category_id: categoryExpense,
      period: "monthly",
      starts_on: "2016-01-31",
    };
    for (const dayKey of [
      "2016-02-29",
      "2020-02-29",
      "2024-02-29",
      "2025-03-29",
      "2025-03-31",
      "2025-12-31",
    ]) {
      const window = getBudgetWindow(budget, dayKey);
      assert.ok(window.startDate <= dayKey && dayKey < window.endDate);
      const expected = dbRows
        .filter(
          (row) =>
            row.type === "expense" &&
            row.category_id === categoryExpense &&
            row.occurred_on >= window.startDate &&
            row.occurred_on < window.endDate,
        )
        .reduce((sum, row) => sum + row.amount, 0);
      assert.equal(
        computeBudgetSpent(budget, dbRows, dayKey),
        expected,
        dayKey,
      );
    }

    // Pagination 7.670 baris tidak terpotong.
    let pages = 0;
    const all = await fetchAllRows(async (from, to) => {
      pages += 1;
      return { data: dbRows.slice(from, to + 1), error: null };
    });
    assert.equal(all.error, null);
    assert.equal(all.data.length, dbRows.length);
    assert.equal(pages, Math.ceil(dbRows.length / 1000));

    // Akumulasi saldo 10 tahun tetap tepat sebagai integer aman.
    const totalIncome = dbRows
      .filter((row) => row.type === "income")
      .reduce((sum, row) => sum + row.amount, 0);
    const totalExpense = dbRows
      .filter((row) => row.type === "expense")
      .reduce((sum, row) => sum + row.amount, 0);
    assert.ok(Number.isSafeInteger(totalIncome));
    assert.ok(Number.isSafeInteger(totalExpense));
    assert.equal(
      totalIncome - totalExpense,
      [...expectedByMonth.values()].reduce(
        (sum, entry) => sum + entry.income - entry.expense,
        0,
      ),
    );
  },
);

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}

console.log("\nall tests passed");
