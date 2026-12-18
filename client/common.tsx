import { useEffect, useState } from "react";
import {
  Check,
  ArrowUpRight,
  ChevronDown,
  RotateCcw,
  ReceiptText,
  LogOut,
  PackageCheck,
  Timer,
  Clock3,
  CornerUpLeft,
  ShieldCheck,
  LockKeyhole,
  ClipboardList,
} from "lucide-react";
import { names, fmt, date, quantity, totals, pending } from "../shared/model";
import type { Order, Lot } from "../shared/model";
import type { Session } from "./api";
import { api } from "./api";
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <a className="logo" href="/">
      <img
        src={"/brand/dockcount-" + (dark ? "reverse" : "ink") + ".svg"}
        width="182"
        height="32"
        alt="DockCount"
      />
    </a>
  );
}
export function Header({
  session,
  trial,
}: {
  session?: Session;
  trial?: boolean;
}) {
  const u = session?.user;
  return (
    <header className="appHeader">
      <nav className="wrap">
        <Brand dark />
        <div className="cluster">
          {trial ? (
            <a className="simple" href="/receipts">
              <ReceiptText size={18} /> Receipts
            </a>
          ) : u ? (
            <>
              <a className="simple" href="/orders">
                <ClipboardList size={18} />
                Orders
              </a>
              <button
                className="text"
                onClick={async () => {
                  await api("private/signout", {}, u.csrf);
                  Object.keys(sessionStorage)
                    .filter((k) => k.startsWith("dc-"))
                    .forEach((k) => sessionStorage.removeItem(k));
                  location.assign("/");
                }}
              >
                <LogOut size={17} />
                Sign out
              </button>
            </>
          ) : (
            <a className="simple" href="/try">
              Try a delivery <ArrowUpRight size={17} />
            </a>
          )}
        </div>
      </nav>
    </header>
  );
}
export const Banner = ({ error }: { error: string }) =>
  error ? (
    <div className="error" role="alert">
      {error}
    </div>
  ) : null;
export const Money = ({ n }: { n: string | bigint }) => (
  <span className={"money " + (fmt(n).length > 10 ? "large" : "")}>
    {fmt(n)} CKB
  </span>
);
export function Controls() {
  return (
    <details className="help">
      <summary>
        <span>
          <ShieldCheck size={19} /> Who controls payment?
        </span>{" "}
        <ChevronDown size={18} />
      </summary>
      <p>
        The owner sets the supplier, staff member, goods, limit and deadline.
        The receiver reports what arrived. DockCount’s server applies those
        rules and uses Fiber to pay accepted lots. The supplier can agree to a
        return or dispute it. Their node operator can also cancel a hold
        independently. A hold ending does not settle a dispute.
      </p>
    </details>
  );
}
export function Rail({ step }: { step: number }) {
  return (
    <ol className="steps" aria-label="Delivery progress">
      {["Order", "Inspection", "Receipt"].map((s, i) => (
        <li
          key={i}
          className={i < step ? "done" : ""}
          aria-current={step === i ? "step" : undefined}
        >
          <span>
            {i < step ? <Check size={16} strokeWidth={2.4} /> : i + 1}
          </span>
          {s}
        </li>
      ))}
    </ol>
  );
}
export function Timing({ o }: { o: Order }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const held = o.lots.filter(
    (l) => l.state === "Held" || l.state === "Pending",
  );
  const seconds = Math.max(
    0,
    Math.floor(
      (Math.min(o.end, ...held.map((l) => l.until)) - now - 7000) / 1000,
    ),
  );
  return (
    <div className="timing">
      <Timer size={16} />
      {held.length ? (
        <>
          {seconds ? "Time left " : "Rechecking holds"}
          {!!seconds && (
            <b>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </b>
          )}
        </>
      ) : (
        <>Until {date(o.end)}</>
      )}
    </div>
  );
}
export function GoodsIcon({ name }: { name: string }) {
  const label = name.trim().toLowerCase().split(/\s+/).at(-1) || "";
  const key = [
    "tomatoes",
    "cucumbers",
    "peppers",
    "apples",
    "pears",
    "plums",
    "lettuce",
    "radishes",
    "dill",
    "peaches",
    "nectarines",
    "raspberries",
    "blueberries",
  ].includes(label)
    ? label
    : "carton";
  return (
    <img
      alt=""
      className="goodsIcon"
      src={"/market/" + key + ".svg"}
      width="46"
      height="46"
    />
  );
}
export function WindowTime({ start, end }: { start: number; end: number }) {
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  };
  const when = new Intl.DateTimeFormat("en-US", opts).formatRange(
    new Date(start),
    new Date(end),
  );
  return (
    <p className="timeWindow" title={date(start) + " – " + date(end)}>
      <Clock3 size={16} />
      {when}
    </p>
  );
}
export function SheetHead({ o }: { o: Order }) {
  return (
    <div className="sheethead">
      <div>
        <h3>{names[o.supplier]}</h3>
        <p className="sheetCaption">
          {o.lots.length} {o.lots.length === 1 ? "lot" : "lots"} · Receiving at
          Market Lane
        </p>
      </div>
      <small>{o.ref}</small>
    </div>
  );
}
export function Rows({ o, terms = false }: { o: Order; terms?: boolean }) {
  return (
    <div>
      {o.lots.map((l, i) => (
        <div className="row" key={i}>
          <GoodsIcon name={l.name} />
          <div>
            <strong>{l.name}</strong>
            <p className="sub">
              {quantity(l)} {l.qty > 1 && "× " + l.price}
            </p>
          </div>
          <span className={"status " + (terms ? "approved" : tone(l))}>
            {terms ? (
              <PackageCheck size={15} />
            ) : l.warning ? null : l.state === "Held" ? (
              <LockKeyhole size={13} />
            ) : l.state === "Released" ? (
              <CornerUpLeft size={14} />
            ) : (
              l.state === "Paid" && <Check size={15} aria-hidden />
            )}
            {terms ? "Approved" : l.warning ? "Checking" : l.state}
          </span>
          <Money n={l.amount} />
          {(l.warning || l.external) && (
            <p className="alert">
              {l.warning ||
                "Cancelled outside DockCount. Confirm with the supplier."}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
export const tone = (l: Lot) =>
  l.state === "Paid"
    ? "good"
    : l.state === "Released" || l.warning
      ? "review"
      : "";
export function Totals({ o }: { o: Order }) {
  const t = totals(o);
  return (
    <div className="totals">
      <div className="split" aria-hidden="true">
        {[t.paid, t.released, t.held, t.pending, t.unfunded].map((a, i) =>
          a > 0n ? <i key={i} style={{ flexGrow: Number(a) }} /> : null,
        )}
      </div>
      <div className="numbers">
        {[
          ["paid", t.paid],
          ["released", t.released],
          ["held", t.held],
          ...(t.pending ? [["pending", t.pending]] : []),
          ...(t.unfunded ? [["never funded", t.unfunded]] : []),
        ].map(([k, v]) => (
          <span className={"amount-" + String(k).split(" ")[0]} key={String(k)}>
            {fmt(v)} {k}
          </span>
        ))}
      </div>
      <p>
        {fmt(t.paid)} of {fmt(o.total)} CKB paid · Routing fees {fmt(t.fees)}{" "}
        CKB{pending(o) ? " so far" : ""}
      </p>
    </div>
  );
}
export function Reset({ reset }: { reset: () => void }) {
  return (
    <button className="text" onClick={reset}>
      <RotateCcw size={16} />
      Start over
    </button>
  );
}
