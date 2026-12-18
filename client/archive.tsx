import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import data from "./receipts.json";
import { GoodsIcon } from "./common";
import { Receipt } from "./receipt";
import { fmt, totals, names } from "../shared/model";
import type { Order } from "../shared/model";

// These are redacted, read-only records from the curated local runs.
// No private IDs, sessions, node clients or mutation handlers are used here.
const entries = data as { description: string; order: Order }[];
const link = (o: Order) => "/receipts/" + o.id;
export function Archive({ id }: { id?: string }) {
  const index = entries.findIndex(({ order }) => order.id === id);
  const entry = entries[index];
  if (id) {
    if (!entry)
      return (
        <main className="narrow">
          <h1>Receipt unavailable</h1>
          <a href="/receipts">View all receipts</a>
        </main>
      );
    const next = entries[index + 1];
    return (
      <main className="wrap delivery archive">
        <div className="between crumb">
          <a href="/receipts">
            <ArrowLeft size={17} /> All receipts
          </a>
        </div>
        <Receipt o={entry.order} recorded />
        {next && (
          <div className="nextReceipt">
            <a href={link(next.order)}>
              Next receipt · {next.order.ref} <ArrowRight size={18} />
            </a>
          </div>
        )}
      </main>
    );
  }
  const summary = entries.reduce(
    (acc, { order }) => {
      const t = totals(order);
      return {
        paid: acc.paid + t.paid,
        released: acc.released + t.released,
        held: acc.held + t.held,
      };
    },
    { paid: 0n, released: 0n, held: 0n },
  );
  return (
    <main className="wrap book">
      <div className="between crumb">
        <a href="/">
          <ArrowLeft size={17} /> Home
        </a>
      </div>
      <h1>Delivery receipts</h1>
      <p>
        Market Lane and Orchard Supply · {entries.length} recorded deliveries
      </p>
      <section aria-label="Recorded deliveries" className="ledger">
        <div className="ledgerRow columnNames" aria-hidden="true">
          <span>Order</span>
          <span>Delivery</span>
          <span>Paid</span>
          <span>Released</span>
          <span>Held</span>
        </div>
        {entries.map(({ description, order: o }) => {
          const t = totals(o);
          return (
            <a
              key={o.id}
              className="ledgerRow"
              href={link(o)}
              aria-label={
                o.ref +
                ", " +
                description +
                ", " +
                fmt(t.paid) +
                " CKB paid, " +
                fmt(t.released) +
                " CKB released, " +
                fmt(t.held) +
                " CKB held"
              }
            >
              <small>{o.ref}</small>
              <div className="archiveDescription">
                <GoodsIcon name={o.lots[0].name} />
                <div>
                  <h2>{description}</h2>
                  <p>{o.lots.map((l) => l.name).join(" · ")}</p>
                </div>
              </div>
              <span className="paid">
                <span>Paid </span>
                {fmt(t.paid)} CKB
              </span>
              <span>
                <span>Released </span>
                {fmt(t.released)} CKB
              </span>
              <span>
                <span>Held </span>
                {fmt(t.held)} CKB
              </span>
              <ArrowUpRight size={21} strokeWidth={1.6} />
            </a>
          );
        })}
        <div className="ledgerRow ledgerTotal">
          <strong>Total</strong>
          <strong>{names.orchard}</strong>
          <span>
            <span>Paid </span>
            {fmt(summary.paid)} CKB
          </span>
          <span>
            <span>Released </span>
            {fmt(summary.released)} CKB
          </span>
          <span>
            <span>Held </span>
            {fmt(summary.held)} CKB
          </span>
        </div>
      </section>
    </main>
  );
}
