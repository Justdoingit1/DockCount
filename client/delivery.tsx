import { useState, useEffect, useRef } from "react";
import { ArrowRight, Check, Copy, ChevronDown } from "lucide-react";
import { names, label, fmt, pending, date, pad, totals } from "../shared/model";
import type { Role, Order, Action } from "../shared/model";
import {
  Banner,
  Rail,
  Reset,
  Rows,
  Controls,
  WindowTime,
  SheetHead,
  Timing,
  Totals,
  Money,
} from "./common";
import { api, route, base, RequestError, errorText } from "./api";
import type { Session, Send } from "./api";
import { Receive } from "./receive";
import { Receipt } from "./receipt";
function Issues({
  o,
  send,
  busy,
  role,
}: {
  o: Order;
  send: Send;
  busy: boolean;
  role: Role;
}) {
  return (
    <>
      {o.lots.map((l, i) => {
        if (l.choice?.kind !== "flag") return null;
        const missing = l.choice.reason === "Missing",
          disputed = l.response === "dispute";
        const can =
          l.state === "Held" &&
          !l.resolution &&
          (role === "supplier" || (role === "owner" && disputed));
        return (
          <div className="issue" key={i}>
            <div className="between">
              <strong>
                {l.name} · {l.choice.reason}
              </strong>
              <small>
                {l.resolution ? "AGREED" : disputed ? "DISPUTED" : "FLAGGED"}
              </small>
            </div>
            {l.choice.note && <p>{l.choice.note}</p>}
            {l.choice.photo && (
              <details>
                <summary>
                  View private photo <ChevronDown size={16} />
                </summary>
                <img
                  alt="Private evidence"
                  onError={(e) => {
                    e.currentTarget.alt = "Photo expired or unavailable.";
                  }}
                  src={"/api/" + base(o) + "/photo/" + l.choice.photo}
                />
              </details>
            )}
            {l.explanation && <p>Supplier · {l.explanation}</p>}
            {l.resolution ? (
              <p>
                {l.resolution === "return"
                  ? missing
                    ? "Shortage confirmed."
                    : "Return agreed."
                  : "Payment agreed."}
              </p>
            ) : l.state === "Released" ? (
              <p>
                The payment window closed. Resolve the goods issue separately.
              </p>
            ) : disputed ? (
              <p>
                {l.proposal
                  ? "The " +
                    l.proposal.by +
                    " proposes " +
                    (l.proposal.answer === "pay"
                      ? "paying this lot."
                      : "releasing this amount.")
                  : "Owner and supplier must agree before the hold ends."}
              </p>
            ) : null}
            {can && (
              <form
                className="fields"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target instanceof HTMLInputElement)
                    e.preventDefault();
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (busy || !(e.nativeEvent as SubmitEvent).submitter) return;
                  const answer = (
                    (e.nativeEvent as SubmitEvent)
                      .submitter as HTMLButtonElement
                  ).value as "return" | "dispute" | "pay";
                  const reason =
                    String(
                      new FormData(e.currentTarget).get("reason") || "",
                    ).trim() ||
                    (answer === "return"
                      ? missing
                        ? "Confirmed missing."
                        : "Driver will take the goods back."
                      : answer === "pay"
                        ? "Agreed to keep the goods."
                        : "Condition needs review.");
                  void send({ type: "respond", index: i, answer, reason });
                }}
              >
                <label>
                  {disputed ? "Resolution note" : "Response note"} (optional)
                  <input name="reason" maxLength={160} />
                </label>
                <div className="cluster">
                  <button value="return" disabled={busy}>
                    {disputed
                      ? l.proposal?.answer === "return" &&
                        l.proposal.by !== role
                        ? "Confirm release"
                        : "Propose release"
                      : missing
                        ? "Confirm missing"
                        : "Agree to return"}
                  </button>
                  {disputed ? (
                    <button value="pay" className="secondary" disabled={busy}>
                      {l.proposal?.answer === "pay" && l.proposal.by !== role
                        ? "Confirm payment of "
                        : "Propose paying "}
                      {fmt(l.amount)} CKB
                    </button>
                  ) : (
                    <button
                      value="dispute"
                      className="secondary"
                      disabled={busy}
                    >
                      Dispute
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        );
      })}
    </>
  );
}
function Links({ o }: { o: Order }) {
  const [copied, set] = useState("");
  return (
    <details>
      <summary>
        Assignment links <ChevronDown size={17} />
      </summary>
      <p>Each person must sign in with the assigned account.</p>
      {["receiver", "supplier"].map((r) => (
        <div key={r}>
          <button
            className="text"
            onClick={async () => {
              const url = location.origin + route(o, r);
              try {
                await navigator.clipboard.writeText(url);
                set(r);
              } catch {
                set(url);
              }
            }}
          >
            <Copy size={16} />
            {copied === r ? "Copied" : "Copy " + r + " link"}
          </button>
        </div>
      ))}
      {copied.startsWith("http") && <p>{copied}</p>}
    </details>
  );
}
export function Delivery({
  initial,
  session,
  receipt = false,
}: {
  initial: Order;
  session: Session;
  receipt?: boolean;
}) {
  const [o, set] = useState(initial),
    [err, error] = useState(""),
    [expired, ended] = useState(false),
    [offline, down] = useState(!navigator.onLine),
    [busy, wait] = useState(false),
    [record, show] = useState(receipt);
  const guard = useRef(false);
  const sample = o.sample,
    role = sample ? o.acting : session.user!.role;
  const csrf = sample ? session.sample.csrf : session.user!.csrf;
  const check = o.status === "Ready" && role === "receiver" && !record;
  const approved = o.status === "Approved";
  const finished = ["Checked", "Stopped", "Voided", "Expired"].includes(
    o.status,
  );
  const exception = o.lots.some(
    (l) => l.choice?.kind === "flag" && !l.resolution && l.state === "Held",
  );
  const reviewed = record || (sample && finished && !pending(o));
  const step = reviewed ? 2 : approved && role === "owner" ? 0 : 1;
  const anchor = () =>
    requestAnimationFrame(() =>
      document.getElementById("delivery")?.scrollIntoView({ block: "start" }),
    );
  useEffect(() => {
    if (expired) return;
    let live = true;
    const poll = async () => {
      if (!live || guard.current) return;
      try {
        const next = await api<Order>(base(o));
        if (live && !guard.current) {
          set((old) => (next.rev >= old.rev ? next : old));
          down(false);
        }
      } catch (e) {
        if (
          live &&
          e instanceof RequestError &&
          [401, 403, 404].includes(e.status)
        )
          ended(true);
        else if (live) down(true);
      }
    };
    const t = setInterval(poll, approved ? 4000 : pending(o) ? 1100 : 6000);
    const lost = () => down(true);
    window.addEventListener("offline", lost);
    window.addEventListener("online", poll);
    return () => {
      live = false;
      clearInterval(t);
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", poll);
    };
  }, [o.status, sample, expired, o.id, pending(o)]);
  if (expired)
    return (
      <main className="wrap narrow" id="delivery">
        <h2>Session ended</h2>
        <p>
          {sample
            ? "Open a fresh delivery to continue."
            : "Sign in to check the latest order status."}
        </p>
        <a className="button" href={sample ? "/try" : "/orders"}>
          {sample ? "Open delivery" : "Sign in"}
        </a>
      </main>
    );
  function handleFailure(e: unknown) {
    if (e instanceof RequestError && [401, 403, 404].includes(e.status))
      ended(true);
    else error(errorText(e));
  }
  async function reset() {
    if (guard.current) return;
    guard.current = true;
    wait(true);
    try {
      await api("sample/reset", {}, csrf);
      sessionStorage.removeItem("dc-" + o.id + "-" + o.version);
      if (location.pathname === "/try") location.reload();
      else location.assign("/try");
    } catch (e) {
      handleFailure(e);
      guard.current = false;
      wait(false);
    }
  }
  const send: Send = async (cmd) => {
    if (guard.current || offline) return false;
    guard.current = true;
    wait(true);
    error("");
    try {
      // The worker may finish accepted lots between the review and a sample handoff.
      // Refresh only the non-financial role switch. A money decision keeps its reviewed revision.
      const rev =
        cmd.type === "role" && sample ? (await api<Order>(base(o))).rev : o.rev;
      const next = await api<Order>(base(o), { rev, cmd }, csrf);
      set(next);
      show(false);
      anchor();
      return true;
    } catch (e) {
      handleFailure(e);
      if (e instanceof TypeError || e instanceof DOMException) down(true);
      if (e instanceof RequestError && e.status === 409) {
        try {
          const latest = await api<Order>(base(o));
          set(latest);
          error(
            "This delivery changed. Review the latest details before continuing.",
          );
        } catch (refreshError) {
          handleFailure(refreshError);
        }
      }
      return false;
    } finally {
      guard.current = false;
      wait(false);
    }
  };
  const switchTo = (r: Role) => (
    <button
      disabled={busy || offline}
      onClick={() => send({ type: "role", role: r })}
    >
      Continue as {r} <ArrowRight size={19} />
    </button>
  );
  const updating = o.lots.some(
    (l) =>
      l.state === "Pending" ||
      (l.state === "Held" && (l.choice?.kind === "accept" || l.resolution)),
  );
  const issue = o.lots.some((l) => l.response === "dispute" && !l.resolution);
  const heading = approved
    ? role === "owner"
      ? sample
        ? "Order approved."
        : "Order approved."
      : "At the door."
    : o.status === "Ready"
      ? "Ready to unload."
      : o.status === "Funding"
        ? "Reserving each lot."
        : exception
          ? issue
            ? "Resolve the issue."
            : role === "supplier"
              ? "Review the issue."
              : "One more check."
          : finished
            ? label(o) + "."
            : "Releasing holds.";
  const intro = approved
    ? role === "owner"
      ? names[o.receiver] +
        " will check each lot at the door. The supplier and prices are locked in."
      : role === "receiver"
        ? "Confirm arrival to place a hold on each lot. Payment waits until you accept it."
        : "Wait for the receiver to confirm arrival before unloading."
    : o.status === "Ready"
      ? "Each lot is reserved. " +
        names[o.receiver] +
        " can now inspect the delivery."
      : o.status === "Funding"
        ? "Wait until every hold is verified before unloading."
        : exception
          ? role === "supplier"
            ? "Review the receiver’s note. Agree only if the driver will take the goods back or confirms a shortage."
            : issue
              ? "Payment needs agreement from both sides. The original deadline still applies."
              : "Accepted goods can be paid while the supplier reviews the issue."
          : o.status === "Voided"
            ? "The owner can revise the terms and approve a new version."
            : o.status === "Expired"
              ? "The delivery did not arrive within the approved window."
              : pending(o)
                ? "Checking the buyer and supplier records."
                : "Both sides can view the same receipt.";
  const statusError =
    err ||
    (offline ? "Connection lost. Rechecking the order…" : o.problem || "");
  const shared = (
    <>
      <small>
        {role.toUpperCase()} &nbsp; / &nbsp;{" "}
        {names[role === "owner" ? "owner" : o[role]]}
      </small>
      <h2>{heading}</h2>
      <p>{intro}</p>
      {!finished && role !== "owner" && (
        <p className="person">Assigned to {names[o.receiver]}</p>
      )}
      {!approved && pending(o) && <Timing o={o} />}
      {!approved && o.status !== "Voided" && (
        <p className="person">Delivery window ends {date(o.end)}</p>
      )}
    </>
  );
  return (
    <main
      id="delivery"
      className={
        "wrap delivery " +
        (check ? "receiving" : "") +
        (sample ? " sample" : " private")
      }
    >
      {sample ? (
        <div className="journey">
          <Rail step={step} />
          {!reviewed && (
            <div className="mode">
              <Reset reset={reset} />
            </div>
          )}
        </div>
      ) : (
        <div className="between crumb">
          <a href={receipt ? route(o, role) : "/orders"}>
            {receipt ? "Back to delivery" : "All deliveries"}
          </a>
        </div>
      )}
      {reviewed ? (
        <>
          <Banner error={statusError} />
          <Receipt o={o} reset={sample && !pending(o) ? reset : undefined} />
          {sample && record && pending(o) && (
            <button onClick={() => show(false)}>Back to delivery</button>
          )}
        </>
      ) : check ? (
        <section className="ticket">
          <aside>
            <small>RECEIVER &nbsp; / &nbsp; {names[o.receiver]}</small>
            <h2>Ready to unload.</h2>
            <p>
              {sample
                ? "Check each carton. You can accept the peppers or report the crushed corner."
                : "Accept each lot as a whole. Flag damage or missing goods for supplier review."}
            </p>
            <img className="sideArt" src="/brand/three-lots.svg" alt="" />
          </aside>
          <div className="sheet">
            <Receive {...{ o, csrf, busy, send, offline, error: err }} />
          </div>
        </section>
      ) : (
        <section className="ticket">
          <aside>
            {shared}
            <img
              className="sideArt"
              src={
                approved && role === "owner"
                  ? "/brand/three-lots.svg"
                  : exception
                    ? "/market/return.svg"
                    : "/film/truck.svg"
              }
              alt=""
            />
          </aside>
          <div className="sheet">
            <SheetHead o={o} />
            <Rows o={o} terms={approved} />
            {approved ? (
              <div className="terms">
                <div className="between">
                  <strong>Maximum goods value</strong>
                  <Money n={o.total} />
                </div>
                <p>Routing fee limit 0 CKB</p>
                <WindowTime start={o.start} end={o.end} />
              </div>
            ) : (
              <Totals o={o} />
            )}
            <Banner error={statusError} />
            {finished && updating && (
              <p className="notice" role="status">
                Checking payment records…
              </p>
            )}
            {finished && (
              <Issues
                o={o}
                busy={busy || offline || updating}
                role={role}
                send={send}
              />
            )}
            <div className="actions">
              {approved &&
                role === "owner" &&
                (sample ? (
                  switchTo("receiver")
                ) : (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => send({ type: "void" })}
                  >
                    Void order
                  </button>
                ))}
              {approved && role === "receiver" && (
                <button
                  disabled={
                    busy ||
                    offline ||
                    Date.now() < o.start ||
                    Date.now() + 16000 >= o.end
                  }
                  onClick={() => send({ type: "arrive" })}
                >
                  {busy ? (
                    "Checking…"
                  ) : (
                    <>
                      Confirm arrival &amp; reserve <ArrowRight size={19} />
                    </>
                  )}
                </button>
              )}
              {approved && role === "receiver" && Date.now() < o.start && (
                <p>Arrival opens {date(o.start)}.</p>
              )}
              {sample &&
                exception &&
                role !== "supplier" &&
                switchTo("supplier")}
              {sample && issue && role === "supplier" && switchTo("owner")}
              {finished &&
                (sample ? (
                  <button
                    className="text"
                    onClick={() => {
                      show(true);
                      anchor();
                    }}
                  >
                    View {pending(o) ? "provisional " : ""}receipt
                  </button>
                ) : (
                  <a
                    className={exception ? "" : "button"}
                    href={"/orders/" + o.id + "/receipt"}
                  >
                    {exception ? "View provisional receipt" : "View receipt"}{" "}
                    <ArrowRight size={18} />
                  </a>
                ))}
              {!sample && role === "owner" && o.status === "Voided" && (
                <a
                  className="button secondary"
                  href={"/orders/new?replace=" + o.id}
                >
                  Revise order
                </a>
              )}
            </div>
            {!sample && role === "owner" && approved && <Links o={o} />}
          </div>
        </section>
      )}
      <Controls />
      {sample && !reviewed && !check && (
        <div className="phoneReset">
          <Reset reset={reset} />
        </div>
      )}
    </main>
  );
}
