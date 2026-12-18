import { Service, openStore } from "../server/service.ts";
import { fiber } from "../server/rail.ts";
import { sampleTerms, totals } from "../shared/model.ts";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const db = openStore(".data/live-test.sqlite");
const key = process.env.DATA_KEY!;
const service = () => new Service(db, key, { connected: fiber(process.env) });
let s = service();
const receiver = { role: "receiver", id: "mia" } as const;
const supplier = { role: "supplier", id: "orchard" } as const;
const t = sampleTerms();
t.ref = "Live " + Date.now();
let o = s.create(t, { id: "owner", role: "owner" });
const id = o.id;
const write = () =>
  console.log(
    o.status,
    o.rev,
    o.lots
      .map((l) =>
        [l.reference, l.invoice, l.payment, l.state, l.warning]
          .filter(Boolean)
          .join("/"),
      )
      .join(" "),
    o.problem ?? "",
  );
o = await s.act(id, receiver, o.rev, { type: "arrive" });
async function until(condition: () => boolean) {
  for (let i = 0; i < 60; i++) {
    o = await s.tick(id);
    if (i % 6 === 0 || condition()) write();
    if (condition()) return;
    await sleep(400);
  }
  throw Error("Result unconfirmed");
}
await until(() => o.status === "Ready");
assert.equal(totals(o).held, 3000000000n);
const rev = o.rev;
const confirm = () =>
  s.act(id, receiver, rev, {
    type: "confirm",
    choices: [
      { kind: "accept" },
      { kind: "accept" },
      { kind: "flag", reason: "Damaged", note: "Crushed corner." },
    ],
  });
const r = await Promise.allSettled([confirm(), confirm()]);
assert.equal(r.filter((a) => a.status === "fulfilled").length, 1);
s = service();
await until(() => totals(o).paid === 2000000000n);
await assert.rejects(confirm);
o = await s.act(id, supplier, o.rev, {
  type: "respond",
  index: 2,
  answer: "return",
  reason: "Driver takes carton back.",
});
await until(() => totals(o).released === 1000000000n);
assert.deepEqual(totals(o), {
  paid: 2000000000n,
  held: 0n,
  released: 1000000000n,
  unfunded: 0n,
  pending: 0n,
  fees: 0n,
});
console.log("Live order reconciled. Duplicate confirmations rejected.");
