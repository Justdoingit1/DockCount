import type { Rail, Binding } from "./rail.ts";
import type { DatabaseSync } from "node:sqlite";
export function simulation(db: DatabaseSync, now = Date.now): Rail {
  return {
    destination: "simulation",
    async check() {},
    async issue(l) {
      l.until = Math.min(l.until, now() + l.ttl * 1000);
      db.prepare(
        "INSERT OR IGNORE INTO simulated(hash,invoice,payment,deadline) VALUES(?,'Open','None',?)",
      ).run(l.hash, l.until);
      return "sample-" + l.hash;
    },
    async send(l) {
      db.prepare(
        "UPDATE simulated SET invoice='Received',payment='Inflight' WHERE hash=? AND invoice='Open' AND deadline>?",
      ).run(l.hash, now());
    },
    async read(l: Binding) {
      db.prepare(
        "UPDATE simulated SET invoice='Expired',payment=CASE WHEN payment='Inflight' THEN 'Failed' ELSE payment END WHERE hash=? AND deadline<=? AND invoice IN ('Open','Received')",
      ).run(l.hash, now());
      const s = db
        .prepare("SELECT invoice,payment FROM simulated WHERE hash=?")
        .get(l.hash);
      return {
        invoice: String(s?.invoice ?? "None"),
        payment: String(s?.payment ?? "None"),
        fee: "0",
      };
    },
    async close(l, op) {
      if (op === "settle")
        db.prepare(
          "UPDATE simulated SET invoice='Paid', payment='Success',debits=debits+1 WHERE hash=? AND invoice='Received' AND deadline>?",
        ).run(l.hash, now());
      else
        db.prepare(
          "UPDATE simulated SET invoice='Cancelled',payment=CASE WHEN payment='Inflight' THEN 'Failed' ELSE payment END WHERE hash=? AND invoice IN ('Open','Received')",
        ).run(l.hash);
    },
  };
}
