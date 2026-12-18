import { z } from "zod";
export const roles = ["owner", "receiver", "supplier"] as const;
export type Role = (typeof roles)[number];
export const names: Record<string, string> = {
  owner: "Market Lane",
  mia: "Mia Chen",
  sam: "Sam Reed",
  orchard: "Orchard Supply",
  north: "North River Fruit & Vegetable Cooperative",
};
export const unit = 100000000n;
export function parse(s: string) {
  if (!/^([1-9]\d{0,7}|0)(\.\d{1,8})?$/.test(s))
    throw Error("Use up to eight decimal places.");
  const [a, b = ""] = s.split(".");
  return BigInt(a) * unit + BigInt(b.padEnd(8, "0"));
}
export function fmt(n: string | bigint) {
  const x = BigInt(n);
  return (
    (x / unit).toString() +
    (x % unit
      ? "." + (x % unit).toString().padStart(8, "0").replace(/0+$/, "")
      : "")
  );
}
export const amount = (l: { qty: number; price: string }) =>
  parse(l.price) * BigInt(l.qty);
export const sum = (ls: { amount: string }[]) =>
  ls.reduce((a, l) => a + BigInt(l.amount), 0n);
const word = (length: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(length)
    .regex(/^[\p{L}\d][\p{L}\d .#'&()/_-]*$/u);
export const terms = z
  .strictObject({
    ref: word(32),
    supplier: z.enum(["orchard", "north"]),
    receiver: z.enum(["mia", "sam"]),
    start: z.int().positive(),
    end: z.int().positive(),
    replace: z.uuid().optional(),
    lots: z
      .array(
        z.strictObject({
          name: word(45),
          qty: z.int().min(1).max(9999),
          unit: word(16),
          price: z
            .string()
            .max(17)
            .refine((s) => {
              try {
                return parse(s) > 0n;
              } catch {
                return false;
              }
            }, "Enter a positive price with up to 8 decimals."),
        }),
      )
      .min(1)
      .max(5),
  })
  .superRefine((t, c) => {
    const issue = (message: string) => c.addIssue({ code: "custom", message });
    if (t.end - t.start < 60000 || t.end - t.start > 86400000)
      issue("Choose a delivery window of 1 minute to 24 hours.");
    if (
      new Set(t.lots.map((l) => l.name.toLowerCase().replace(/\s+/g, " ")))
        .size !== t.lots.length
    )
      issue("Name each lot separately.");
    try {
      if (t.lots.reduce((n, l) => n + amount(l), 0n) > 99999999n * unit)
        issue("Order exceeds 99,999,999 CKB.");
    } catch {}
  });
export type Terms = z.infer<typeof terms>;
export const reasons = ["Damaged", "Missing", "Wrong item", "Other"] as const;
export const selection = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("accept") }),
  z.strictObject({
    kind: z.literal("flag"),
    reason: z.enum(reasons),
    note: z.string().trim().max(280),
    photo: z.uuid().optional(),
  }),
]);
export type Choice = z.infer<typeof selection>;
export const action = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("void") }),
  z.strictObject({ type: z.literal("arrive") }),
  z.strictObject({
    type: z.literal("confirm"),
    choices: z.array(selection).min(1).max(5),
  }),
  z.strictObject({
    type: z.literal("respond"),
    index: z.int().nonnegative(),
    answer: z.enum(["return", "dispute", "pay"]),
    reason: z.string().trim().min(1).max(160),
  }),
  z.strictObject({ type: z.literal("role"), role: z.enum(roles) }),
]);
export type Action = z.infer<typeof action>;
export interface Actor {
  id: string;
  role: Role;
}
export type Status =
  | "Approved"
  | "Funding"
  | "Ready"
  | "Checked"
  | "Unwinding"
  | "Voided"
  | "Expired"
  | "Stopped";
export type State = "Not funded" | "Pending" | "Held" | "Paid" | "Released";
export interface Lot {
  name: string;
  qty: number;
  unit: string;
  price: string;
  amount: string;
  choice?: Choice;
  response?: "return" | "dispute" | "pay";
  explanation?: string;
  resolution?: "return" | "pay";
  proposal?: { by: Role; answer: "pay" | "return" };
  state: State;
  invoice: string;
  payment: string;
  reference: string;
  fee: string;
  checked: number;
  until: number;
  external?: boolean;
  warning?: string;
}
export type Event = { who: string; at: number; message: string };
export interface Order {
  id: string;
  rev: number;
  version: number;
  ref: string;
  supplier: string;
  receiver: string;
  start: number;
  end: number;
  approved: number;
  total: string;
  network: string;
  status: Status;
  lots: Lot[];
  history: Event[];
  problem?: string;
  sample: boolean;
  acting: Role;
  replaced?: boolean;
}
export function totals(o: Order) {
  const value = (s: State) => sum(o.lots.filter((l) => l.state === s));
  return {
    paid: value("Paid"),
    held: value("Held"),
    released: value("Released"),
    unfunded: value("Not funded"),
    pending: value("Pending"),
    fees: o.lots.reduce((n, l) => n + BigInt(l.fee), 0n),
  };
}
export const pending = (o: Order) =>
  ["Funding", "Unwinding"].includes(o.status) ||
  o.lots.some((l) => l.state === "Pending" || l.state === "Held" || l.warning);
export const label = (o: Order) =>
  o.status === "Ready"
    ? "Ready to unload"
    : o.status === "Checked"
      ? pending(o)
        ? o.lots.some((l) => l.response === "dispute" && !l.resolution)
          ? "Under review"
          : o.lots.some(
                (l) =>
                  l.choice?.kind === "flag" &&
                  !l.response &&
                  l.state === "Held",
              )
            ? "Supplier review"
            : "Reconciling"
        : o.lots.some((l) => l.choice?.kind === "flag" && !l.resolution)
          ? "Review open"
          : "Complete"
      : o.status;
export const sampleTerms = (now = Date.now()): Terms => ({
  ref: "DC 241",
  supplier: "orchard",
  receiver: "mia",
  start: now - 300000,
  end: now + 1800000,
  lots: ["Tomatoes", "Cucumbers", "Peppers"].map((name) => ({
    name,
    unit: "carton",
    qty: 1,
    price: "10",
  })),
});
export const pad = (i: number) => String(i + 1).padStart(2, "0");
export const date = (t: number) =>
  new Date(t).toLocaleString("en-CA", {
    dateStyle: "medium",
    timeStyle: "long",
  });
export const quantity = ({ qty, unit }: Pick<Lot, "unit" | "qty">) => {
  const key = unit.toLowerCase();
  if (
    qty === 1 ||
    /^(kg|g|ml|l|lb|oz|dozen|each|fish|fruit|produce|bunches|boxes|cases|bags|pounds|cartons|crates|trays|packs|units|lbs)$/.test(
      key,
    )
  )
    return qty + " " + unit;
  const suffix = /(s|x|z|ch|sh)$/.test(key) ? "es" : "s";
  return (
    qty +
    " " +
    (/[^aeiou]y$/.test(key) ? unit.slice(0, -1) + "ies" : unit + suffix)
  );
};
export const title = (o: Order) => {
  const kept = o.lots.filter((l) => l.state === "Paid").length;
  const back = o.lots.filter(
    (l) =>
      l.state === "Released" &&
      l.resolution === "return" &&
      l.choice?.kind === "flag" &&
      l.choice.reason !== "Missing",
  ).length;
  if (kept === 2 && back === 1 && o.lots.length === 3)
    return "Two lots paid. One returned.";
  if (back === 2 && back === o.lots.length) return "Both lots returned.";
  if (back === o.lots.length)
    return back === 1 ? "One lot returned." : "All " + back + " lots returned.";
  if (
    kept === o.lots.length - 1 &&
    kept &&
    o.lots.some(
      (l) =>
        l.state === "Released" &&
        l.resolution === "return" &&
        l.choice?.kind === "flag" &&
        l.choice.reason === "Missing",
    )
  )
    return kept === 2
      ? "Two lots paid. One missing."
      : kept === 1
        ? "One lot paid. One missing."
        : kept + " lots paid. One missing.";
  if (kept === 2 && kept === o.lots.length) return "Both lots paid.";
  if (kept === o.lots.length)
    return kept === 1 ? "One lot paid." : "All " + kept + " lots paid.";
  if (o.status === "Voided") return "Order voided.";
  if (o.status === "Expired") return "Delivery window closed.";
  return (kept || "No") + " " + (kept === 1 ? "lot" : "lots") + " paid.";
};
