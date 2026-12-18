import { fmt, names, totals, pad } from "../shared/model.ts";
import type { Order } from "../shared/model.ts";
function escape(x: unknown) {
  const s = String(x ?? "");
  return (
    '"' +
    (/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(s) ? "'" : "") +
    s.replaceAll('"', '""').replace(/[\r\n]/g, " ") +
    '"'
  );
}
export function csv(o: Order) {
  const t = totals(o);
  return (
    "\ufeff" +
    [
      [
        "Source",
        o.network === "Fiber · local devnet"
          ? "Fiber RPC (Fibd)"
          : "Walkthrough",
      ],
      ["Order", o.ref, "Version", o.version],
      [
        "Buyer",
        "Market Lane",
        "Supplier",
        names[o.supplier],
        "Receiver",
        names[o.receiver],
      ],
      [
        "Approval UTC",
        new Date(o.approved).toISOString(),
        "Window UTC",
        new Date(o.start).toISOString(),
        new Date(o.end).toISOString(),
      ],
      [
        "Lot",
        "Goods",
        "Quantity",
        "Unit",
        "Unit price",
        "Amount (CKB)",
        "Decision",
        "Issue",
        "Receiver note",
        "Supplier response",
        "Resolution",
        "State",
        "Invoice",
        "Payer",
        "Reference",
        "Checked UTC",
        "Routing fee",
      ],
      ...o.lots.map((l, i) => [
        pad(i),
        l.name,
        l.qty,
        l.unit,
        l.price,
        fmt(l.amount),
        l.choice?.kind,
        l.choice?.kind === "flag" ? l.choice.reason : "",
        l.choice?.kind === "flag" ? l.choice.note : "",
        l.response,
        l.resolution,
        l.state,
        l.invoice,
        l.payment,
        l.reference,
        l.checked ? new Date(l.checked).toISOString() : "",
        fmt(l.fee),
      ]),
      ["Authorized", fmt(o.total)],
      ...Object.entries(t).map(([k, v]) => [k, fmt(v)]),
      ["UTC", "Who", "Event"],
      ...o.history.map((e) => [
        new Date(e.at).toISOString(),
        e.who.replace(/^Sample · /, ""),
        e.message,
      ]),
    ]
      .map((r) => r.map(escape).join(","))
      .join("\r\n")
  );
}
