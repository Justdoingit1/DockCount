import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { amount, names, pad, terms, action, sum } from "../shared/model.ts";
import type {
  Actor,
  Order,
  Lot,
  Terms,
  Action,
  Event,
} from "../shared/model.ts";
import { secrets, InvalidTerms, digest } from "./rail.ts";
import type { Binding, Rail } from "./rail.ts";
import { simulation } from "./sim.ts";

export class Problem extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}
function requireThat(
  flag: unknown,
  message: string,
  status = 409,
): asserts flag {
  if (!flag) throw new Problem(message, status);
}
type Job = Lot &
  Binding & {
    intent?: "settle" | "cancel";
    issued?: boolean;
    sent?: number;
    observed?: boolean;
    attempted?: number;
  };
type RecordData = Omit<Order, "lots" | "history"> & {
  lots: Job[];
  destination: string;
  began?: number;
};
const active = (o: RecordData) =>
  ["Funding", "Ready", "Unwinding", "Approved"].includes(o.status) ||
  o.lots.some((l) => l.state === "Held" || l.state === "Pending" || l.warning);
export const margin = 7000;
export function openStore(path: string) {
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON",
  );
  db.exec(
    readFileSync(new URL("./migrations/001.sql", import.meta.url), "utf8"),
  );
  return db;
}
export class Service {
  db: DatabaseSync;
  rail: Rail;
  now: () => number;
  sample: boolean;
  vault: ReturnType<typeof secrets>;
  network: string;
  locks = new Map<string, Promise<void>>();
  constructor(
    db: DatabaseSync,
    key: string,
    opts: { sample?: boolean; connected?: Rail; now?: () => number } = {},
  ) {
    this.db = db;
    this.sample = !!opts.sample;
    this.now = opts.now ?? Date.now;
    this.vault = secrets(key);
    if (this.sample && opts.connected) throw Error("Sample cannot use a node");
    this.rail = opts.connected ?? simulation(db, this.now);
    this.network = opts.connected
      ? "Fiber · local devnet"
      : this.sample
        ? "Sample only. No funds move."
        : "Simulation · No funds move.";
    const pin = digest(key + this.rail.destination + this.network);
    db.prepare("INSERT OR IGNORE INTO meta VALUES('pin',?)").run(pin);
    if (
      db.prepare("SELECT value FROM meta WHERE key='pin'").get()?.value !== pin
    )
      throw Error("Wrong database, destination or encryption key");
  }
  transaction<T>(fn: () => T) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const x = fn();
      this.db.exec("COMMIT");
      return x;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  async lock<T>(id: string, fn: () => Promise<T>) {
    const prior = this.locks.get(id);
    let done!: () => void;
    const wait = new Promise<void>((res) => {
      done = res;
    });
    this.locks.set(id, wait);
    await prior;
    try {
      return await fn();
    } finally {
      done();
      if (this.locks.get(id) === wait) this.locks.delete(id);
    }
  }
  needsNewWalkthrough(id: string) {
    if (!this.sample) return false;
    const row = this.db
      .prepare("SELECT data FROM orders WHERE id=? AND expires>?")
      .get(id, this.now());
    if (!row) return true;
    const o: RecordData = JSON.parse(String(row.data));
    return (
      o.sample &&
      !o.began &&
      (o.status === "Expired" ||
        (o.status === "Approved" && o.end <= this.now())) &&
      o.lots.every((l) => l.state === "Not funded" && !l.choice && !l.issued)
    );
  }
  load(id: string): RecordData {
    const row = this.db
      .prepare(
        "SELECT data FROM orders WHERE id=? AND (expires IS NULL OR expires>?)",
      )
      .get(id, this.now());
    requireThat(row, "Order unavailable or session expired.", 404);
    return JSON.parse(String(row.data));
  }
  access(id: string, a: Actor, scope?: string) {
    const o = this.load(id);
    requireThat(
      !o.replaced &&
        (this.sample
          ? scope === o.id
          : a.role === "owner"
            ? a.id === "owner"
            : a.id === o[a.role]),
      "Order unavailable.",
      404,
    );
    return o;
  }
  view(o: RecordData): Order {
    const { destination, began, lots, ...rest } = o;
    const history = this.db
      .prepare(
        "SELECT at,who,message FROM events WHERE order_id=? ORDER BY seq",
      )
      .all(o.id) as unknown as Event[];
    return {
      ...rest,
      history,
      lots: lots.map(
        ({
          hash,
          box,
          address,
          ttl,
          intent,
          issued,
          sent,
          observed,
          attempted,
          ...safe
        }) => safe,
      ),
    };
  }
  list(a: Actor) {
    return this.db
      .prepare("SELECT data FROM orders ORDER BY rowid DESC")
      .all()
      .map((r) => JSON.parse(String(r.data)) as RecordData)
      .filter(
        (o) =>
          !o.replaced &&
          (a.role === "owner" ? a.id === "owner" : a.id === o[a.role]),
      )
      .map((o) => this.view(o));
  }
  save(o: RecordData, message?: string, who = "DockCount") {
    this.transaction(() => {
      if (message) o.rev++;
      const r = this.db
        .prepare("UPDATE orders SET data=?,active=? WHERE id=?")
        .run(JSON.stringify(o), +active(o), o.id);
      requireThat(r.changes, "Order expired.");
      if (message) this.event(o, who, message);
    });
  }
  event(o: RecordData, who: string, message: string) {
    this.db
      .prepare("INSERT INTO events(order_id,at,who,message) VALUES(?,?,?,?)")
      .run(o.id, this.now(), who, message);
  }
  create(input: Terms, a: Actor) {
    requireThat(
      a.role === "owner" && a.id === "owner",
      "Owner approval required.",
      403,
    );
    const t = terms.parse(input),
      now = this.now();
    requireThat(
      t.end > now + 15000 && t.end <= now + 31 * 86400000,
      "Use a future deadline within 31 days.",
    );
    requireThat(
      this.rail.destination === "simulation" || t.supplier === "orchard",
      "Supplier has no linked devnet node.",
    );
    return this.transaction(() => {
      let version = 1;
      if (t.replace) {
        const prev = this.access(t.replace, a);
        requireThat(
          !this.sample && prev.status === "Voided" && prev.ref === t.ref,
          "Void the unfunded order first.",
        );
        prev.replaced = true;
        version = prev.version + 1;
        this.db
          .prepare("UPDATE orders SET data=? WHERE id=?")
          .run(JSON.stringify(prev), prev.id);
        this.event(prev, "Market Lane", "Superseded by approval " + version);
      }
      if (!this.sample)
        requireThat(
          !this.db
            .prepare("SELECT id FROM orders WHERE ref=? AND version=?")
            .get(t.ref, version),
          "This reference already exists. Choose another.",
        );
      const lots: Job[] = t.lots.map((l) => ({
        ...l,
        ...this.vault.generate(),
        amount: String(amount(l)),
        reference: "",
        state: "Not funded",
        invoice: "None",
        payment: "None",
        fee: "0",
        checked: 0,
        until: t.end,
        ttl: 0,
      }));
      lots.forEach((l) => (l.reference = l.hash.slice(0, 14)));
      const o: RecordData = {
        id: randomUUID(),
        version,
        rev: 1,
        ref: t.ref,
        approved: now,
        receiver: t.receiver,
        supplier: t.supplier,
        start: t.start,
        end: t.end,
        network: this.network,
        status: "Approved",
        lots,
        total: String(sum(lots)),
        sample: this.sample,
        acting: "owner",
        destination: this.rail.destination,
      };
      this.db
        .prepare("INSERT INTO orders VALUES(?,?,?,?,1,?)")
        .run(
          o.id,
          o.ref,
          version,
          JSON.stringify(o),
          this.sample ? now + 3600000 : null,
        );
      for (const [i, l] of lots.entries())
        this.db
          .prepare("INSERT INTO bindings VALUES(?,?,?)")
          .run(l.hash, o.id, i);
      this.event(
        o,
        "Market Lane",
        "Approved version " + version + " for " + names[o.receiver],
      );
      return this.view(o);
    });
  }
  async act(id: string, a: Actor, rev: number, input: Action, scope?: string) {
    const cmd = action.parse(input);
    return this.lock(id, async () => {
      const o = this.access(id, a, scope);
      const role = this.sample ? o.acting : a.role;
      const who =
        (this.sample ? "Sample · " : "") +
        names[role === "owner" ? "owner" : o[role]];
      const allow = (ok: boolean) =>
        requireThat(ok, "This action is unavailable for your role.", 403);
      if (["confirm", "respond", "arrive"].includes(cmd.type))
        await this.process(o, false);
      if (
        cmd.type === "confirm" &&
        role === "receiver" &&
        o.status === "Checked" &&
        rev !== o.rev
      ) {
        const identical =
          JSON.stringify(o.lots.map((l) => l.choice)) ===
          JSON.stringify(cmd.choices);
        if (identical)
          this.event(
            o,
            who,
            "Repeated confirmation blocked · no new payment requested",
          );
      }
      requireThat(
        rev === o.rev,
        "This order changed. Refresh and check the latest status.",
      );
      switch (cmd.type) {
        case "role":
          allow(this.sample);
          o.acting = cmd.role;
          this.save(o, "Continued as " + cmd.role, who);
          break;
        case "void":
          allow(role === "owner");
          requireThat(o.status === "Approved", "Funding already started.");
          o.status = "Voided";
          this.save(o, "Voided before funding", who);
          break;
        case "arrive": {
          allow(role === "receiver");
          const now = this.now();
          requireThat(
            o.status === "Approved" && now >= o.start && now + 16000 < o.end,
            "Arrival is outside the usable delivery window.",
          );
          o.status = "Funding";
          o.began = now;
          for (const l of o.lots) {
            l.until = Math.min(now + 10 * 60000, o.end);
            l.state = "Pending";
          }
          this.save(o, "Confirmed arrival and requested holds", who);
          break;
        }
        case "confirm": {
          allow(role === "receiver");
          requireThat(
            o.status === "Ready" &&
              cmd.choices.length === o.lots.length &&
              o.lots.every((l) => this.usable(l)),
            "Recheck all holds before confirming.",
          );
          for (const [i, l] of o.lots.entries()) {
            const c = cmd.choices[i];
            if (c.kind === "flag" && c.photo)
              requireThat(
                this.photo(id, c.photo, i),
                "Please attach the photo again.",
              );
            l.choice = c;
            if (c.kind === "accept") l.intent = "settle";
          }
          this.saveChecked(o, who);
          break;
        }
        case "respond": {
          const l = o.lots[cmd.index];
          requireThat(
            o.status === "Checked" &&
              l?.choice?.kind === "flag" &&
              !l.intent &&
              this.usable(l),
            "This hold is no longer available for a decision.",
          );
          if (!l.response) {
            allow(role === "supplier" && cmd.answer !== "pay");
            l.response = cmd.answer;
            l.explanation = cmd.reason;
            if (cmd.answer === "return") {
              l.resolution = "return";
              l.intent = "cancel";
            }
          } else {
            allow(
              l.response === "dispute" &&
                role !== "receiver" &&
                cmd.answer !== "dispute",
            );
            if (cmd.answer === "dispute")
              throw new Problem("Already disputed.");
            if (
              l.proposal &&
              l.proposal.by !== role &&
              l.proposal.answer === cmd.answer
            ) {
              l.resolution = cmd.answer;
              l.intent = cmd.answer === "pay" ? "settle" : "cancel";
              delete l.proposal;
            } else l.proposal = { by: role, answer: cmd.answer };
          }
          this.save(
            o,
            "Lot " +
              pad(cmd.index) +
              " · " +
              (l.proposal ? "proposed " : l.resolution ? "agreed to " : "") +
              cmd.answer +
              " · " +
              cmd.reason,
            who,
          );
          break;
        }
      }
      return this.view(o);
    });
  }
  saveChecked(o: RecordData, who: string) {
    o.status = "Checked";
    this.save(
      o,
      o.lots
        .map(
          (l, i) =>
            pad(i) +
            " " +
            (l.choice?.kind === "accept" ? "accepted" : l.choice?.reason),
        )
        .join(" · "),
      who,
    );
  }
  photo(id: string, key: string, i?: number) {
    return this.db
      .prepare(
        "SELECT content,lot FROM evidence WHERE id=? AND order_id=? AND expires>? AND (? IS NULL OR lot=?)",
      )
      .get(key, id, this.now(), i ?? null, i ?? null);
  }
  usable(l: Job) {
    return (
      l.state === "Held" &&
      !l.warning &&
      l.invoice === "Received" &&
      l.payment === "Inflight" &&
      this.now() + margin < l.until
    );
  }
  async observe(l: Job) {
    const s = await this.rail.read(l);
    l.invoice = s.invoice;
    l.payment = s.payment;
    l.checked = this.now();
    l.until = Math.min(l.until, s.until ?? l.until);
    delete l.warning;
    if (s.invoice === "Cancelled" && l.intent !== "cancel") l.external = true;
    if (s.invoice === "Received" && s.payment === "Inflight") l.observed = true;
    if (s.invoice === "Paid" && s.payment === "Success") {
      l.state = "Paid";
      l.fee = s.fee;
    } else if (
      ["Cancelled", "Expired"].includes(s.invoice) &&
      (s.payment === "Failed" || (!l.sent && s.payment === "None"))
    ) {
      l.state = l.observed ? "Released" : "Not funded";
    } else if (s.invoice === "Received" && s.payment === "Inflight")
      l.state = "Held";
    else l.state = "Pending";
  }
  unwind(o: RecordData, why: string) {
    if (o.status === "Unwinding") return;
    o.status = "Unwinding";
    o.problem = why;
    for (const l of o.lots)
      if (!l.issued) l.state = "Not funded";
      else if (
        !l.intent &&
        !["Released", "Paid", "Not funded"].includes(l.state)
      )
        l.intent = "cancel";
    this.save(o, why);
  }
  async process(o: RecordData, work = true) {
    if (o.status === "Approved" && o.end <= this.now()) {
      o.status = "Expired";
      this.save(o, "Window expired before arrival");
    }
    if (!["Funding", "Ready", "Checked", "Unwinding"].includes(o.status))
      return;
    requireThat(
      o.total === String(sum(o.lots)) &&
        o.destination === this.rail.destination &&
        o.lots.every((l) => String(amount(l)) === l.amount && l.until <= o.end),
      "Approval integrity error",
    );
    if (o.status === "Funding" && work && !o.lots.some((l) => l.issued)) {
      try {
        await this.rail.check(BigInt(o.total), o.lots.length);
      } catch {
        this.unwind(
          o,
          "Could not confirm channel capacity. Receiving is blocked.",
        );
      }
    }
    for (const [index, l] of o.lots.entries()) {
      if (["Paid", "Released", "Not funded"].includes(l.state)) continue;
      const before = l.state,
        was = l.warning,
        previousInvoice = l.invoice,
        previousPayment = l.payment;
      try {
        if (o.status === "Funding" && work && !l.address) {
          if (this.now() + 15000 >= l.until)
            throw new InvalidTerms("Window ending");
          if (!l.issued) {
            l.issued = true;
            l.ttl = Math.floor((l.until - this.now() - 3000) / 1000);
            this.save(o);
          }
          l.address = await this.rail.issue(l);
          this.save(o);
        }
        if (!l.issued) continue;
        await this.observe(l);
        if (
          o.status === "Funding" &&
          work &&
          l.address &&
          !l.sent &&
          l.invoice === "Open" &&
          l.payment === "None"
        ) {
          l.sent = this.now();
          this.save(o);
          await this.rail.send(l);
          await this.observe(l);
        }
        if (
          (o.status === "Funding" || o.status === "Ready") &&
          (["Failed", "Success"].includes(l.payment) ||
            ["Cancelled", "Expired", "Paid"].includes(l.invoice) ||
            this.now() + margin >= l.until ||
            (o.status === "Ready" && !this.usable(l)) ||
            (o.status === "Funding" &&
              this.now() - o.began! > 30000 &&
              !this.usable(l)))
        ) {
          this.unwind(
            o,
            "Lot " +
              pad(index) +
              " could not stay reserved. Receiving is blocked. Other holds are being released.",
          );
        }
        if (
          o.status === "Checked" &&
          this.now() + margin >= l.until &&
          (!l.intent || (l.intent === "settle" && !l.attempted)) &&
          l.state === "Held"
        ) {
          l.intent = "cancel";
          this.save(
            o,
            "Lot " +
              pad(index) +
              " reached its safety cutoff. Goods decision unchanged.",
          );
        }
        if (
          l.intent === "settle" &&
          l.attempted &&
          l.state === "Held" &&
          this.now() + margin >= l.until
        )
          l.warning =
            "Settlement was requested. The hold is still present. Check both nodes before intervening.";
        if (
          l.intent &&
          work &&
          (!l.attempted || this.now() - l.attempted > 8000)
        ) {
          const can =
            l.intent === "settle"
              ? this.usable(l) &&
                o.status === "Checked" &&
                (l.choice?.kind === "accept" || l.resolution === "pay")
              : ["Open", "Received"].includes(l.invoice);
          if (can) {
            l.attempted = this.now();
            this.save(o);
            await this.rail.close(l, l.intent);
            await this.observe(l);
          }
        }
        if (
          o.status === "Unwinding" &&
          !l.sent &&
          l.invoice === "None" &&
          l.payment === "None"
        )
          l.state = "Not funded";
      } catch (e) {
        l.warning =
          e instanceof InvalidTerms
            ? "Invoice or route does not match approval."
            : "Awaiting a fresh network check.";
        if (l.state === "Held") l.state = "Pending";
        if (
          o.status === "Ready" ||
          (o.status === "Funding" &&
            (e instanceof InvalidTerms || this.now() - o.began! > 30000))
        )
          this.unwind(
            o,
            "Lot " +
              pad(index) +
              " could not be verified. Receiving is blocked.",
          );
      }
      const changed =
        l.state !== before ||
        !!l.warning !== !!was ||
        l.invoice !== previousInvoice ||
        l.payment !== previousPayment;
      this.save(
        o,
        changed
          ? "Lot " +
              pad(index) +
              " · " +
              (l.warning || l.state) +
              " · " +
              l.invoice +
              "/" +
              l.payment +
              (l.external ? " · cancelled outside DockCount" : "")
          : undefined,
      );
    }
    if (o.status === "Funding" && o.lots.every((l) => this.usable(l))) {
      o.status = "Ready";
      this.save(o, "All holds verified");
    }
    if (
      o.status === "Unwinding" &&
      o.lots.every(
        (l) =>
          !l.warning && ["Released", "Not funded", "Paid"].includes(l.state),
      )
    ) {
      o.status = "Stopped";
      o.problem =
        "Reservation incomplete. Receiving stopped. See each lot for the final amounts.";
      this.save(o, "Reconciliation complete");
    }
  }
  async tick(id: string) {
    return this.lock(id, async () => {
      const o = this.load(id);
      await this.process(o);
      return this.view(o);
    });
  }
  busy = false;
  async sweep() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (const row of this.db
        .prepare("SELECT id FROM orders WHERE active=1")
        .all())
        try {
          await this.tick(String(row.id));
        } catch (e) {
          if (!(e instanceof Problem)) console.error("Reconciliation deferred");
        }
      for (const table of ["sessions", "evidence", "orders"])
        this.db
          .prepare("DELETE FROM " + table + " WHERE expires<=?")
          .run(this.now());
    } finally {
      this.busy = false;
    }
  }
}
