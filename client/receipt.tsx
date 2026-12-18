import { Download, Printer, ChevronDown } from "lucide-react";
import { date, fmt, names, pad, pending, totals, title } from "../shared/model";
import type { Order } from "../shared/model";
import { base } from "./api";
import { Rows, SheetHead, Totals } from "./common";
import { csv } from "../server/csv";
function download(o: Order) {
  const url = URL.createObjectURL(
    new Blob([csv(o)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "DockCount-" + o.id + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function Receipt({
  o,
  recorded = false,
  reset,
}: {
  o: Order;
  recorded?: boolean;
  reset?: () => void;
}) {
  const t = totals(o),
    open = pending(o);
  return (
    <>
      <div className="print">
        <img src="/brand/dockcount-mono.svg" alt="DockCount" height="32" />
      </div>
      <section className="ticket receipt">
        <aside>
          <small>
            {recorded ? "RECORDED DELIVERY" : "DELIVERY"} &nbsp; / &nbsp;{" "}
            {open ? "PROVISIONAL RECEIPT" : "RECEIPT"}
          </small>
          <h2>{title(o)}</h2>
          <p>
            {t.paid > 0n
              ? names[o.supplier] + " received " + fmt(t.paid) + " CKB. "
              : ""}
            {t.held > 0n ? fmt(t.held) + " CKB still held. " : ""}
            {t.released > 0n
              ? fmt(t.released) + " CKB released to Market Lane. "
              : ""}
            {t.pending > 0n ? "Waiting for both payment records. " : ""}
            {o.lots.some((l) => l.choice?.kind === "flag" && !l.resolution)
              ? "The goods issue is still open."
              : ""}
          </p>
          <img className="sideArt" src="/market/receipt.svg" alt="" />
        </aside>
        <div className="sheet">
          <SheetHead o={o} />
          <Rows o={o} />
          <div className="between end">
            <Totals o={o} />
            {reset && <button onClick={reset}>Start over</button>}
          </div>
        </div>
      </section>
      <div className="paper">
        <div className="between">
          <h3>Delivery record</h3>
          <small>{o.ref}</small>
        </div>
        <p>
          Market Lane · {names[o.receiver]} receiving · Approval {o.version} ·{" "}
          {fmt(o.total)} CKB authorized
        </p>
        <p>
          Approved {date(o.approved)} · Deadline {date(o.end)}
        </p>
        {o.lots.map((l, i) => (
          <div className="record" key={i}>
            <strong>
              {pad(i)} &nbsp; {l.name}
            </strong>
            <div>
              <p>
                {l.choice?.kind === "accept"
                  ? "Accepted"
                  : l.choice?.kind === "flag"
                    ? [
                        l.choice.reason,
                        l.resolution === "return"
                          ? l.choice.reason === "Missing"
                            ? "Shortage confirmed"
                            : "Return agreed"
                          : l.resolution === "pay"
                            ? "Payment agreed"
                            : l.response === "dispute"
                              ? "Disputed"
                              : "Unresolved",
                      ].join(" · ")
                    : "No decision"}{" "}
                · {l.state}
              </p>
              {l.choice?.kind === "flag" && l.choice.note && (
                <p className="sub">
                  <b>{names[o.receiver]}</b> · {l.choice.note}
                </p>
              )}
              {l.explanation && (
                <p className="sub">
                  <b>{names[o.supplier]}</b> · {l.explanation}
                </p>
              )}
            </div>
          </div>
        ))}
        <details>
          <summary>
            Who acted and when <ChevronDown size={18} />
          </summary>
          {o.history.map((h, i) => (
            <div className="record" key={i}>
              <small>{date(h.at)}</small>
              <p>
                <b>{h.who.replace(/^Sample · /, "")}</b> · {h.message}
              </p>
            </div>
          ))}
        </details>
        <details>
          <summary>
            Payment evidence <ChevronDown size={18} />
          </summary>

          {o.lots.map((l, i) => (
            <div className="record" key={i}>
              <strong>
                {pad(i)} &nbsp; {l.name}
              </strong>
              <p>
                Invoice {l.invoice} · Payer {l.payment} · Fee {fmt(l.fee)} CKB
              </p>
              <small>
                {l.reference} ·{" "}
                {l.checked ? "Checked " + date(l.checked) : "Not checked"}
              </small>
            </div>
          ))}
        </details>
        <div className="cluster tools">
          <button className="secondary" onClick={() => window.print()}>
            <Printer size={18} /> Print receipt
          </button>
          {recorded ? (
            <button className="secondary" onClick={() => download(o)}>
              <Download size={18} /> Download CSV
            </button>
          ) : (
            <a className="button secondary" href={"/api/" + base(o) + "/csv"}>
              <Download size={18} />
              Download CSV
            </a>
          )}
        </div>
      </div>
    </>
  );
}
