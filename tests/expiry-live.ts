import { fiber, secrets } from "../server/rail.ts";
import { openStore } from "../server/service.ts";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const db = openStore(".data/expiry.sqlite");
const rail = fiber(process.env);
const l = {
  ...secrets(process.env.DATA_KEY!).generate(),
  amount: "1000000000",
  ttl: 25,
  until: Date.now() + 32000,
  address: "",
};
db.prepare("insert into meta values(?,?)").run(l.hash, JSON.stringify(l));
await rail.check(BigInt(l.amount), 1);
l.address = await rail.issue(l);
db.prepare("update meta set value=? where key=?").run(
  JSON.stringify(l),
  l.hash,
);
await rail.send(l);
let seen = false,
  last = "";
let cancelled = false;
for (let i = 0; i < 60; i++) {
  const s = await rail.read(l);
  if (last !== s.invoice + "/" + s.payment) {
    last = s.invoice + "/" + s.payment;
    console.log(i + "s", l.hash.slice(0, 14), last);
  }
  if (last === "Received/Inflight") seen = true;
  if (last === "Expired/Failed" || last === "Cancelled/Failed") break;
  if (!cancelled && Date.now() > l.until && last === "Received/Inflight") {
    console.log(
      "Past deadline. Hold still present. Explicitly requesting cancellation.",
    );
    await rail.close(l, "cancel");
    cancelled = true;
  }
  await sleep(1000);
}
assert(seen);
assert.match(last, /^(Expired|Cancelled)\/Failed$/);
