/** Earnings as a file a spreadsheet opens. No browser or database here. */

type Value = string | number | null;

// A spreadsheet runs a cell starting like this as a formula
const FORMULA = /^[=+\-@\t\r]/;

function cell(value: Value) {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  // Job titles and names are written by members: they stay text
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const toCsv = (rows: Value[][]) =>
  rows.map((row) => row.map(cell).join(",")).join("\r\n");

export function earningsCsv(
  items: {
    completedAt: Date;
    title: string | null;
    employer: string;
    paymentMethod: string | null;
    hours: number | null;
    amount: number;
    received: boolean;
  }[]
) {
  return toCsv([
    [
      "Completed",
      "Job",
      "Employer",
      "Payment method",
      "Hours",
      "Amount",
      "Received",
    ],
    ...items.map((item) => [
      item.completedAt.toISOString().slice(0, 10),
      item.title,
      item.employer,
      item.paymentMethod,
      item.hours,
      item.amount.toFixed(2),
      item.received ? "Yes" : "No",
    ]),
  ]);
}
