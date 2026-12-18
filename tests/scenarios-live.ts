import { fiber, InvalidTerms } from "../server/rail.ts";
import { Service, openStore } from "../server/service.ts";
import { sampleTerms, totals } from "../shared/model.ts";
import type { Order } from "../shared/model.ts";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".data", { recursive: true });
const path = ".data/scenarios.sqlite";
const key = process.env.DATA_KEY!;
const open = () =>
  new Service(openStore(path), key, { connected: fiber(process.env) });
let s = open();
const owner = { id: "owner", role: "owner" } as const,
  mia = { id: "mia", role: "receiver" } as const,
  supplier = { id: "orchard", role: "supplier" } as const;
const accept = { kind: "accept" } as const,
  flag = { kind: "flag", reason: "Damaged", note: "Crushed corner." } as const;
const units = 100000000n;
async function wait(o: Order, until: (o: Order) => boolean) {
  for (let i = 0; i < 110; i++) {
    o = await s.tick(o.id);
    if (until(o)) return o;
    await sleep(400);
  }
  console.log(
    o.status,
    o.lots.map((l) => [l.invoice, l.payment, l.warning]),
  );
  throw Error("Outcome unconfirmed");
}
for (const scenario of [
  "accepted",
  "declined",
  "disputed",
  "unequal",
  "external",
  "partial",
  "restart",
  "deadline",
]) {
  console.log("Local devnet ·", scenario);
  const t = sampleTerms();
  t.ref = scenario + " " + Date.now();
  if (scenario === "unequal") {
    t.lots[0].price = "1.00000001";
    t.lots[1].price = "7.15";
    t.lots[2].price = "3";
  }
  if (scenario === "deadline") t.end = Date.now() + 23000;
  let o = s.create(t, owner);
  const real = fiber(process.env);
  if (scenario === "partial") {
    let i = 0;
    s.rail = {
      ...real,
      async issue(l) {
        if (++i === 3)
          throw new InvalidTerms("Injected interruption before third invoice");
        return real.issue(l);
      },
    };
  }
  o = await s.act(o.id, mia, o.rev, { type: "arrive" });
  if (scenario === "partial") {
    o = await wait(o, (x) => x.status === "Stopped");
    assert.equal(totals(o).paid, 0n);
    assert.equal(totals(o).held, 0n);
    s.rail = real;
  } else {
    o = await wait(o, (x) => x.status === "Ready");
    assert.equal(totals(o).held, BigInt(o.total));
    if (scenario === "external") {
      await real.close(s.load(o.id).lots[1], "cancel");
      o = await wait(o, (x) => x.status === "Stopped");
      assert(o.lots[1].external);
      assert.equal(totals(o).released, 30n * units);
    } else {
      const choices =
        scenario === "declined"
          ? [flag, flag, flag]
          : scenario === "accepted"
            ? [accept, accept, accept]
            : [accept, accept, flag];
      o = await s.act(o.id, mia, o.rev, { type: "confirm", choices });
      if (scenario === "restart") {
        let once = true;
        s.rail = {
          ...real,
          async close(l, op) {
            await real.close(l, op);
            if (once) {
              once = false;
              throw Error("Injected lost settlement response");
            }
          },
        };
        await s.tick(o.id);
        s.db.close();
        s = open();
      }
      const due =
        scenario === "declined"
          ? 0n
          : scenario === "accepted"
            ? 30n * units
            : scenario === "unequal"
              ? 815000001n
              : 20n * units;
      o = await wait(o, (x) => totals(x).paid === due);
      const respond = async (
        index: number,
        answer: "return" | "pay" | "dispute",
        a: typeof supplier | typeof owner = supplier,
      ) => {
        o = await s.act(o.id, a, o.rev, {
          type: "respond",
          index,
          answer,
          reason: "Devnet test decision",
        });
      };
      if (scenario === "disputed" || scenario === "deadline") {
        await respond(2, "dispute");
        assert.equal(totals(o).held, 10n * units);
        if (scenario === "disputed") {
          await respond(2, "return", owner);
          await respond(2, "return");
        }
      } else
        for (const [i, c] of choices.entries())
          if (c.kind === "flag") {
            await respond(i, "return");
            o = await wait(o, (x) => x.lots[i].state === "Released");
          }
      o = await wait(o, (x) => totals(x).released === BigInt(x.total) - due);
      assert.equal(totals(o).paid, due);
      if (scenario === "deadline")
        assert.equal(o.lots[2].resolution, undefined);
    }
  }
  console.log(
    o.lots.map((l) => [l.reference, l.invoice, l.payment].join("/")).join(" "),
    totals(o),
  );
}
