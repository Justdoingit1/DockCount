import { fiber, secrets } from "../server/rail.ts";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const rail = fiber(process.env);
const key = secrets(process.env.DATA_KEY!);
mkdirSync(".data", { recursive: true });
const db = new DatabaseSync(".data/probe.sqlite");
db.exec(
  "create table if not exists probes(hash text primary key,run text,binding text,intent text)",
);
const run = randomUUID();
const lots = Array.from({ length: 3 }, () => ({
  ...key.generate(),
  amount: "1000000000",
  ttl: 120,
  until: Date.now() + 140000,
  address: "",
}));
for (const l of lots)
  db.prepare("insert into probes values(?,?,?,?)").run(
    l.hash,
    run,
    JSON.stringify(l),
    "issue",
  );
assert.equal(new Set(lots.map((l) => l.hash)).size, 3);
await rail.check(3000000000n, 3);
console.log("FNN 0.10.1 · pinned devnet · channel ready");
async function observe(target: string[]) {
  for (let j = 0; j < 80; j++) {
    const states = await Promise.all(lots.map((l) => rail.read(l)));
    const pair = states.map((s) => s.invoice + "/" + s.payment);
    if (j % 10 === 0 || pair.join() === target.join())
      console.log(
        lots
          .map((l, i) => [l.hash.slice(0, 14), pair[i], states[i].fee + " fee"])
          .flat()
          .join(" "),
      );
    if (pair.join() === target.join()) {
      assert(states.every((s) => s.fee === "0"));
      return;
    }
    await delay(350);
  }
  throw Error("Unconfirmed outcomes");
}
for (const l of lots) {
  l.address = await rail.issue(l);
  db.prepare("update probes set binding=?,intent=? where hash=?").run(
    JSON.stringify(l),
    "send",
    l.hash,
  );
  await rail.send(l);
}
await observe(lots.map(() => "Received/Inflight"));
for (const [i, l] of lots.entries()) {
  const act = i === 2 ? "cancel" : "settle";
  db.prepare("update probes set intent=? where hash=?").run(act, l.hash);
  await rail.close(l, act);
}
await observe(["Paid/Success", "Paid/Success", "Cancelled/Failed"]);
console.log("Verified 20 paid, 10 released, 0 held. Local devnet only.");
