// Terminate a separate process after the supplier accepts a settlement RPC
// but before the worker can journal the response. Recover with the original hash.
import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { openStore, Service } from "../server/service.ts";
import { fiber } from "../server/rail.ts";
import { sampleTerms, totals } from "../shared/model.ts";
mkdirSync(".data", { recursive: true });
const db = openStore(".data/crash.sqlite");
const rail = fiber(process.env);
const s = new Service(db, process.env.DATA_KEY!, { connected: rail });
const actor = { id: "mia", role: "receiver" } as const;
if (process.argv[2]) {
  const close = rail.close;
  rail.close = async (l, op) => {
    await close(l, op);
    process.exit(86);
  };
  await s.tick(process.argv[2]);
  throw Error("No attempted settlement");
}
const t = sampleTerms();
t.ref = "Restart " + randomUUID().slice(0, 12);
t.lots = t.lots.slice(0, 2);
let o = s.create(t, { id: "owner", role: "owner" });
await s.act(o.id, actor, o.rev, { type: "arrive" });
for (let i = 0; i < 35; i++) {
  o = await s.tick(o.id);
  if (o.status === "Ready") break;
  await delay(350);
}
assert.equal(o.status, "Ready");
const rev = o.rev;
const confirm = () =>
  s.act(o.id, actor, rev, {
    type: "confirm",
    choices: [{ kind: "accept" }, { kind: "accept" }],
  });
await confirm();
const child = fork(new URL(import.meta.url), [o.id], { execArgv: [] });
const [code] = await once(child, "exit");
assert.equal(code, 86);
console.log("Worker exited after settlement RPC before local acknowledgement.");
let calls = 0;
const close = rail.close;
rail.close = async (l, op) => {
  calls++;
  await close(l, op);
};
for (let i = 0; i < 45; i++) {
  o = await s.tick(o.id);
  if (totals(o).paid === 2000000000n) break;
  await delay(350);
}
assert.equal(totals(o).paid, 2000000000n);
await assert.rejects(confirm());
assert.equal(calls, 1);
console.log(
  "Recovery sent one settlement for the untouched second lot. First was already settled.",
  o.lots.map((l) => [l.reference, l.invoice, l.payment]),
);
db.close();
