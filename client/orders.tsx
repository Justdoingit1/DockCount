import { useEffect, useState } from "react";
import {
  Plus,
  ChevronDown,
  ArrowRight,
  ArrowUpRight,
  Trash2,
  Search,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  terms,
  totals,
  names,
  amount,
  date,
  fmt,
  quantity,
  label,
  pad,
} from "../shared/model";
import type { Order, Terms } from "../shared/model";
import { api, route, errorText } from "./api";
import type { Session } from "./api";
import { Banner, Money, GoodsIcon } from "./common";

export function SignIn({ session }: { session: Session }) {
  const [reveal, setReveal] = useState(false),
    [err, error] = useState(""),
    [busy, set] = useState(false);
  return (
    <main className="accessPanel wrap">
      <div className="accessArt">
        <img alt="" src="/film/truck.svg" />
      </div>
      <div className="credentials">
        <small>PRIVATE ACCESS</small>
        <h1>Sign in</h1>
        {session.mode === "public" ? (
          <>
            <p>Open a delivery to see how receiving works.</p>
            <a className="button" href="/try">
              Try a delivery
            </a>
          </>
        ) : (
          <form
            className="fields"
            onSubmit={async (e) => {
              e.preventDefault();
              set(true);
              try {
                await api(
                  "signin",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                location.reload();
              } catch (e) {
                error(errorText(e));
                set(false);
              }
            }}
          >
            <p>Use your assigned account to open deliveries.</p>
            <label>
              Account
              <input
                name="id"
                required
                autoComplete="username"
                autoCapitalize="none"
              />
            </label>
            <div className="secret">
              <label>
                Password
                <span className="passwordField">
                  <input
                    name="password"
                    type={reveal ? "text" : "password"}
                    required
                    autoComplete="current-password"
                  />
                </span>
              </label>
              <button
                type="button"
                aria-label={reveal ? "Hide characters" : "Show characters"}
                onClick={() => setReveal(!reveal)}
              >
                {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            <Banner error={err} />
            <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
const next = (o: Order, r: string) =>
  o.status === "Approved"
    ? r === "receiver"
      ? "Confirm arrival"
      : "Await arrival"
    : o.status === "Ready"
      ? r === "supplier"
        ? "Unload goods"
        : r === "owner"
          ? "View holds"
          : "Check lots"
      : label(o) === "Supplier review"
        ? "Review issues"
        : label(o) === "Complete"
          ? "View receipt"
          : "View details";
export function Orders({ session }: { session: Session }) {
  const user = session.user!,
    owner = user.role === "owner";
  const [list, set] = useState<Order[]>(),
    [err, error] = useState("");
  useEffect(() => {
    const read = () =>
      api<Order[]>("private/orders")
        .then((r) => {
          set(r);
          error("");
        })
        .catch((e) => error(errorText(e)));
    void read();
    const timer = setInterval(read, 5000);
    return () => clearInterval(timer);
  }, []);
  const today = (o: Order) =>
    new Date(o.start).toDateString() === new Date().toDateString();
  const inactive = (o: Order) => ["Voided", "Expired"].includes(o.status);
  const [query, search] = useState("");
  const [filter, choose] = useState("All");
  const matches = (list || []).filter((o) =>
    [o.ref, names[o.supplier], names[o.receiver], ...o.lots.map((l) => l.name)]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const visible = matches.filter(
    (o) =>
      filter === "All" ||
      (filter === "Complete"
        ? label(o) === "Complete"
        : !inactive(o) && label(o) !== "Complete"),
  );
  const past = visible.filter(inactive);
  const draw = (o: Order) => {
    const complete = label(o) === "Complete";
    return (
      <a
        key={o.id}
        className="deliveryLink"
        href={complete ? route(o) + "/receipt" : route(o, user.role)}
      >
        <div className="orderName">
          <GoodsIcon name={o.lots[0].name} />
          <div>
            <small>{o.ref}</small>
            <h3>{names[o.supplier]}</h3>
            <p className="sub">{o.lots.map((l) => l.name).join(" · ")}</p>
            <p className="sub">{date(o.start)}</p>
          </div>
        </div>
        <div className="figure">
          <Money n={complete ? totals(o).paid : o.total} />
          <small>{complete ? "Paid" : "Order limit"}</small>
        </div>
        <span className={complete ? "complete stateTag" : "stateTag"}>
          {label(o)}
        </span>
        <strong>
          {next(o, user.role)} <ArrowUpRight size={18} />
        </strong>
      </a>
    );
  };
  return (
    <main className="wrap workspace overview">
      <div className="between">
        <small>
          {user.role.toUpperCase()} &nbsp; / &nbsp; {names[user.id]}
        </small>
      </div>
      <div className="between">
        <h1>Deliveries</h1>
        {owner && (
          <a className="button" href="/orders/new">
            <Plus size={19} />
            New order
          </a>
        )}
      </div>
      <Banner error={err} />
      {!!list?.length && (
        <div className="orderFilter">
          <div role="group" aria-label="Delivery status">
            {["All", "Open", "Complete"].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => choose(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="findOrder">
            <Search size={18} />
            <input
              aria-label="Search deliveries"
              value={query}
              onChange={(e) => search(e.currentTarget.value)}
              placeholder="Search deliveries"
            />
            {query && (
              <button aria-label="Clear search" onClick={() => search("")}>
                <X size={17} />
              </button>
            )}
          </div>
        </div>
      )}
      {!!list?.length && !visible.length && (
        <div className="empty">
          <h3>No matching deliveries</h3>
          <button
            className="text"
            onClick={() => {
              search("");
              choose("All");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {list?.length === 0 ? (
        <div className="empty">
          <h2>No deliveries yet.</h2>
          <p>
            {owner
              ? "Set the supplier, receiver and order limit before the truck arrives."
              : "Your assigned orders will appear here."}
          </p>
        </div>
      ) : (
        list &&
        [true, false].map((current) => {
          const rows = visible.filter(
            (o) => !inactive(o) && today(o) === current,
          );
          return rows.length ? (
            <section key={String(current)}>
              <h3>{current ? "Today" : "Other deliveries"}</h3>
              {rows.map(draw)}
            </section>
          ) : null;
        })
      )}
      {past.length > 0 && (
        <details className="past">
          <summary>
            <span>
              Voided and expired <small>{past.length}</small>
            </span>
            <ChevronDown size={20} />
          </summary>
          {past.map(draw)}
        </details>
      )}
    </main>
  );
}
const local = (n: number) =>
  new Date(n - new Date(n).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const empty = () => ({ name: "", qty: 1, unit: "carton", price: "" });
function money(l: Terms["lots"][0]) {
  try {
    return amount(l);
  } catch {
    return 0n;
  }
}
export function NewOrder({
  session,
  prev,
}: {
  session: Session;
  prev?: Order;
}) {
  const [t, set] = useState<Terms>(() => ({
    ref: prev?.ref || "",
    replace: prev?.id,
    supplier: prev?.supplier === "north" ? "north" : "orchard",
    receiver: prev?.receiver === "sam" ? "sam" : "mia",
    start: Math.floor(Date.now() / 60000) * 60000,
    end: Math.floor(Date.now() / 60000) * 60000 + 3600000,
    lots: prev?.lots.map(({ name, qty, unit, price }) => ({
      name,
      qty,
      unit,
      price,
    })) || [empty()],
  }));
  const [err, error] = useState(""),
    [review, show] = useState(false),
    [busy, wait] = useState(false);
  if (session.user?.role !== "owner")
    return (
      <main className="narrow">
        <h2>Only the owner can approve a delivery.</h2>
        <a href="/orders">Back to orders</a>
      </main>
    );
  const update = (i: number, k: string, v: string | number) =>
    set({ ...t, lots: t.lots.map((l, j) => (i === j ? { ...l, [k]: v } : l)) });
  const total = t.lots.reduce((n, l) => n + money(l), 0n);
  const step = (v: boolean) => {
    error("");
    show(v);
    window.scrollTo(0, 0);
  };
  return (
    <main className="wrap workspace">
      <div className="between">
        <a href="/orders">All deliveries</a>
      </div>
      <h1>
        {review ? "Review approval" : prev ? "Revise order" : "New order"}
      </h1>
      <form
        className="ticket form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = terms.safeParse(t);
          if (!parsed.success) {
            error(parsed.error.issues[0].message);
            return;
          }
          if (t.end <= Date.now() + 16000) {
            error("Choose a future end time.");
            return;
          }
          if (!review) {
            set(parsed.data);
            step(true);
            return;
          }
          wait(true);
          try {
            const o = await api<Order>(
              "private/orders",
              parsed.data,
              session.user!.csrf,
            );
            location.assign(route(o));
          } catch (e) {
            error(errorText(e));
            wait(false);
          }
        }}
      >
        <aside>
          <small>Market Lane &nbsp; / &nbsp; Owner</small>
          <h2>{review ? "Lock the terms." : "Set the limits."}</h2>
          <p>
            {review
              ? "The receiver can reserve each lot when the truck arrives. Only accepted lots are paid immediately."
              : "Each lot is accepted as a whole. Split quantities into separately named lots before approval."}
          </p>
          <img className="sideArt" src="/brand/three-lots.svg" alt="" />
          <div className="summary">
            <strong>Maximum goods value</strong>
            <Money n={total} />
            <p>Routing fee limit 0 CKB</p>
          </div>
        </aside>
        <div className="sheet fields">
          {review ? (
            <>
              <div className="sheethead">
                <h3>{names[t.supplier]}</h3>
                <small>{t.ref}</small>
              </div>
              <p>Market Lane · Assigned to {names[t.receiver]}</p>
              <p>
                {date(t.start)} – {date(t.end)}
              </p>
              {t.lots.map((l, i) => (
                <div key={i} className="between item">
                  <div>
                    <strong>
                      {pad(i)} &nbsp; {l.name}
                    </strong>
                    <p>
                      {quantity(l)} × {l.price}
                    </p>
                  </div>
                  <Money n={amount(l)} />
                </div>
              ))}
            </>
          ) : (
            <>
              <label>
                Order reference
                <input
                  required
                  readOnly={!!prev}
                  maxLength={32}
                  value={t.ref}
                  onChange={(e) => set({ ...t, ref: e.target.value })}
                />
              </label>
              <div className="pair">
                <label>
                  Supplier
                  <select
                    value={t.supplier}
                    onChange={(e) =>
                      set({
                        ...t,
                        supplier: e.target.value as Terms["supplier"],
                      })
                    }
                  >
                    <option value="orchard">{names.orchard}</option>
                    {session.mode === "demo" && (
                      <option value="north">{names.north}</option>
                    )}
                  </select>
                </label>
                <label>
                  Receiver
                  <select
                    value={t.receiver}
                    onChange={(e) =>
                      set({
                        ...t,
                        receiver: e.target.value as Terms["receiver"],
                      })
                    }
                  >
                    <option value="mia">{names.mia}</option>
                    <option value="sam">{names.sam}</option>
                  </select>
                </label>
              </div>
              <div className="pair">
                {(["start", "end"] as const).map((k) => (
                  <label key={k}>
                    {k === "start" ? "Arrival from" : "Expires at"}
                    <input
                      type="datetime-local"
                      required
                      value={t[k] ? local(t[k]) : ""}
                      onChange={(e) =>
                        set({
                          ...t,
                          [k]: new Date(e.target.value).getTime() || 0,
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <p className="sub">
                Local time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
              </p>
              {t.lots.map((l, i) => (
                <div className="editlot" key={i}>
                  <div className="between">
                    <small>LOT {pad(i)}</small>
                    {t.lots.length > 1 && (
                      <button
                        type="button"
                        className="text"
                        onClick={() =>
                          set({ ...t, lots: t.lots.filter((_, j) => i !== j) })
                        }
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    )}
                  </div>
                  <label>
                    Goods
                    <input
                      value={l.name}
                      maxLength={45}
                      required
                      onChange={(e) => update(i, "name", e.target.value)}
                    />
                  </label>
                  <div className="trio">
                    <label>
                      Quantity
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={l.qty || ""}
                        required
                        onChange={(e) =>
                          update(i, "qty", Number(e.target.value))
                        }
                      />
                    </label>
                    <label>
                      Unit
                      <input
                        value={l.unit}
                        required
                        maxLength={16}
                        onChange={(e) => update(i, "unit", e.target.value)}
                      />
                    </label>
                    <label>
                      Unit price (CKB)
                      <input
                        inputMode="decimal"
                        required
                        value={l.price}
                        onChange={(e) => update(i, "price", e.target.value)}
                      />
                    </label>
                  </div>
                </div>
              ))}
              {t.lots.length < 5 && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => set({ ...t, lots: [...t.lots, empty()] })}
                >
                  <Plus size={18} />
                  Add lot
                </button>
              )}
            </>
          )}
          <div className="between">
            <strong>Order limit</strong>
            <Money n={total} />
          </div>
          <p className="sub">
            Routing fee limit 0 CKB · Terms lock on approval.
          </p>
          <Banner error={err} />
          <div className="actions">
            {review && (
              <button
                type="button"
                className="text"
                disabled={busy}
                onClick={() => step(false)}
              >
                Edit terms
              </button>
            )}
            <button type="submit" disabled={busy}>
              {review ? "Approve " + fmt(total) + " CKB" : "Review order"}{" "}
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
