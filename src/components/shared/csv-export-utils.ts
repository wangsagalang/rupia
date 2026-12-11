const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";

  // Angka (termasuk negatif) adalah data numerik, bukan formula.
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "0";
  }

  let str = String(value);
  const trimmedStart = str.replace(/^[ \t]+/, "");

  if (
    trimmedStart.length > 0 &&
    FORMULA_PREFIXES.some((prefix) => trimmedStart.startsWith(prefix))
  ) {
    str = `'${str}`;
  }

  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSafeCsvContent(
  headers: string[],
  rows: unknown[][],
  delimiter: "," | ";" = ",",
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(delimiter);
  const bodyLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(delimiter),
  );
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}`;
}
