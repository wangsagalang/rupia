import assert from "node:assert/strict";
import { addPeriodKey, getBudgetWindow } from "../src/lib/budget-window.ts";
import { hashLinkCode, normalizeLinkCode } from "../src/lib/whatsapp/codes.ts";
import {
  isTransferMessage,
  parseAmountToken,
  parseTransactionMessage,
} from "../src/lib/whatsapp/parse.ts";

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

test("detects transfers and top ups", () => {
  assert.equal(isTransferMessage("transfer 100rb ke BCA"), true);
  assert.equal(isTransferMessage("top up gopay 100rb"), true);
  assert.equal(isTransferMessage("tarik tunai 200rb"), true);
  assert.equal(isTransferMessage("makan siang 25rb"), false);
});

test("hashes link codes deterministically", () => {
  assert.equal(normalizeLinkCode(" ab-cd "), "ABCD");
  assert.equal(hashLinkCode(" ab-cd "), hashLinkCode("ABCD"));
  assert.equal(hashLinkCode("ABCD").length, 64);
});

test("adds a month without overflowing the month end", () => {
  assert.equal(addPeriodKey("2026-01-31", "monthly", 1), "2026-02-28");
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

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}

console.log("\nall tests passed");
