import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { Service, openStore } from "../server/service.ts";
import {
  fmt,
  parse,
  sampleTerms,
  totals,
  terms,
  action,
} from "../shared/model.ts";
import type { Order, Terms, Choice, Actor } from "../shared/model.ts";
import { csv } from "../server/csv.ts";
import { secrets } from "../server/rail.ts";
const owner = { id: "owner", role: "owner" } as const;
const mia = { id: "mia", role: "receiver" } as const;
const supplier = { id: "orchard", role: "supplier" } as const;
const accept = { kind: "accept" } as const;
const flag = {
  kind: "flag",
  reason: "Damaged",
  note: "Crushed corner.",
} as const;
function setup(file = ":memory:") {
  let now = Date.now();
  const key = randomBytes(32).toString("hex");
  const clock = () => now;
  const open = () => new Service(openStore(file), key, { now: clock });
  const s = open();
  const create = (t = sampleTerms(now)) => s.create(t, owner);
  const fund = async (o = create()) => {
    await s.act(o.id, mia, o.rev, { type: "arrive" });
    return s.tick(o.id);
  };
  const confirm = (o: Order, choices: Choice[] = [accept, accept, flag]) =>
    s.act(o.id, mia, o.rev, { type: "confirm", choices });
  const respond = (
    o: Order,
    answer: "dispute" | "return" | "pay",
    who: Actor = supplier,
    index = 2,
  ) =>
    s.act(o.id, who, o.rev, {
      type: "respond",
      answer,
      index,
      reason: "Recorded reason",
    });
  const count = () =>
    Number(s.db.prepare("select sum(debits) as n from simulated").get()?.n);
  return {
    s,
    open,
    create,
    fund,
    confirm,
    respond,
    count,
    advance: (ms: number) => {
      now += ms;
    },
  };
}
test("integer shannons, limits, duplicate terms and strict command schemas", () => {
  assert.equal(parse("0.00000001"), 1n);
  assert.equal(fmt(parse("98765432.10000001")), "98765432.10000001");
  for (const v of ["-1", "1.000000001", "1e8", "12.", ".2"])
    assert.throws(() => parse(v));
  const t = sampleTerms();
  t.lots[2].name = " tomatoes ";
  assert(!terms.safeParse(t).success);
  assert(
    !action.safeParse({ type: "arrive", amount: 1, supplier: "north" }).success,
  );
  assert(
    !action.safeParse({
      type: "confirm",
      choices: [{ kind: "accept", amount: 1 }],
    }).success,
  );
});
test("signature receipt, hash and secret isolation, no payment at dispatch", async () => {
  const { s, fund, confirm, respond, create, count } = setup();
  const a = create();
  assert.equal(s.db.prepare("select count(*) n from simulated").get()?.n, 0);
  const o = await fund(a);
  assert.equal(o.status, "Ready");
  assert.equal(new Set(o.lots.map((l) => l.reference)).size, 3);
  assert.equal(totals(o).held, 3000000000n);
  assert(!JSON.stringify(o).match(/box|preimage|address|0x[0-9a-f]{64}/));
  await confirm(o);
  let next = await s.tick(o.id);
  assert.equal(totals(next).paid, 2000000000n);
  await respond(next, "return");
  next = await s.tick(o.id);
  assert.deepEqual(totals(next), {
    paid: 2000000000n,
    held: 0n,
    released: 1000000000n,
    unfunded: 0n,
    pending: 0n,
    fees: 0n,
  });
  assert.equal(count(), 2);
  assert.deepEqual(next, s.view(s.access(o.id, owner)));
  assert.throws(
    () => s.db.exec("update events set message='changed'"),
    /append only/,
  );
});
test("all accepted with unequal amounts to the shannon", async () => {
  const { s, fund, confirm } = setup(),
    t = sampleTerms();
  t.lots[0].price = "0.00000001";
  t.lots[1].price = "4.2";
  t.lots[2].qty = 7;
  const o = await fund(s.create(t, owner));
  await confirm(o, [accept, accept, accept]);
  assert.equal(totals(await s.tick(o.id)).paid, 7420000001n);
});
test("all declined, missing, no photos, one release per original hold", async () => {
  const { s, fund, confirm, respond, count } = setup();
  let o = await fund();
  o = await confirm(o, [
    flag,
    { ...flag, reason: "Missing", note: "" },
    { ...flag, reason: "Other", note: "=SUM(A1:A2)" },
  ]);
  for (let i = 0; i < 3; i++) {
    await respond(o, "return", supplier, i);
    o = await s.tick(o.id);
  }
  assert.equal(totals(o).released, 3000000000n);
  assert.equal(count(), 0);
  assert(csv(o).includes("'=SUM"));
});
test("dispute requires distinct consent and does not block intact goods", async () => {
  const { s, fund, confirm, respond } = setup();
  let o = await fund();
  await confirm(o);
  o = await s.tick(o.id);
  o = await respond(o, "dispute");
  o = await respond(o, "pay");
  o = await respond(o, "pay");
  assert.equal(totals(await s.tick(o.id)).held, 1000000000n);
  await respond(o, "pay", owner);
  o = await s.tick(o.id);
  assert.equal(totals(o).paid, 3000000000n);
});
test("expiry closes payment, leaves goods disputed", async () => {
  const { s, fund, confirm, respond, advance } = setup();
  let o = await fund();
  await confirm(o);
  o = await s.tick(o.id);
  o = await respond(o, "dispute");
  advance(601000);
  o = await s.tick(o.id);
  assert.equal(o.lots[2].response, "dispute");
  assert.equal(totals(o).released, 1000000000n);
  assert.equal(totals(o).paid, 2000000000n);
  await assert.rejects(respond(o, "pay", owner));
});
test("expiry before arrival, no release", async () => {
  const { s, create, fund, advance } = setup(),
    o = create();
  advance(3600000);
  await assert.rejects(fund(o));
  const z = await s.tick(o.id);
  assert.equal(z.status, "Expired");
  assert.equal(totals(z).unfunded, 3000000000n);
});
test("partial funding, one failed payer and open invoice not counted as released", async () => {
  const { s, fund } = setup();
  const send = s.rail.send;
  let i = 0;
  s.rail.send = async (l) => {
    if (++i === 2) {
      s.db
        .prepare("update simulated set payment='Failed' where hash=?")
        .run(l.hash);
      return;
    }
    return send(l);
  };
  const a = await fund(),
    z = await s.tick(a.id);
  assert.equal(z.status, "Stopped");
  assert.equal(totals(z).released, 1000000000n);
  assert.equal(totals(z).unfunded, 2000000000n);
});
test("supplier node independently cancels and stale acceptance is blocked", async () => {
  const { s, fund, confirm } = setup(),
    o = await fund();
  await s.rail.close(s.load(o.id).lots[1], "cancel");
  await assert.rejects(confirm(o));
  const z = await s.tick(o.id);
  assert(z.lots[1].external);
  assert.equal(totals(z).paid, 0n);
});
test("ambiguous payer status never treated as paid or released", async () => {
  const { s, fund, confirm, respond } = setup();
  let o = await fund();
  await confirm(o);
  o = await respond(await s.tick(o.id), "return");
  const read = s.rail.read;
  s.rail.read = async (l) => {
    const result = await read(l);
    if (result.invoice === "Cancelled") result.payment = "Inflight";
    return result;
  };
  o = await s.tick(o.id);
  assert.equal(totals(o).pending, 1000000000n);
  assert.equal(totals(o).released, 0n);
  s.rail.read = read;
  assert.equal(totals(await s.tick(o.id)).released, 1000000000n);
});
test("concurrent submissions, lost settlement response, database restart and retry", async () => {
  const { s, open, fund, confirm } = setup(
    join(mkdtempSync(join(tmpdir(), "dock-")), "restart.sqlite"),
  );
  const o = await fund();
  const r = await Promise.allSettled([confirm(o), confirm(o)]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  const close = s.rail.close;
  s.rail.close = async (l, op) => {
    await close(l, op);
    throw Error("dropped response");
  };
  const x = await s.tick(o.id);
  assert.equal(totals(x).paid, 0n);
  s.db.close();
  const restart = open(),
    z = await restart.tick(o.id);
  await assert.rejects(
    restart.act(o.id, mia, o.rev, {
      type: "confirm",
      choices: [accept, accept, flag],
    }),
  );
  assert.equal(totals(z).paid, 2000000000n);
  assert.equal(
    restart.db.prepare("select sum(debits) n from simulated").get()?.n,
    2,
  );
  restart.db.close();
});
test("role, binding, old approval and sample isolation", async () => {
  const { s, create } = setup(),
    o = create();
  assert.throws(() => s.access(o.id, { role: "receiver", id: "sam" }));
  await assert.rejects(s.act(o.id, supplier, o.rev, { type: "arrive" }));
  await assert.rejects(
    s.act(o.id, mia, o.rev, { type: "role", role: "owner" }),
  );
  assert.throws(() => s.create(sampleTerms(), mia));
  assert.throws(() => create());
  await s.act(o.id, owner, o.rev, { type: "void" });
  const n = create({ ...sampleTerms(), replace: o.id });
  assert.equal(n.version, 2);
  assert.throws(() => s.access(o.id, mia));
  assert.throws(
    () =>
      new Service(openStore(":memory:"), randomBytes(32).toString("hex"), {
        sample: true,
        connected: s.rail,
      }),
  );
  const key = secrets(randomBytes(32).toString("hex")),
    l = key.generate();
  assert.throws(() => key.reveal({ ...l, hash: key.generate().hash }));
});

test("entering the walkthrough renews only an unused expired guest window", async () => {
  let now = Date.now();
  const s = new Service(
    openStore(":memory:"),
    randomBytes(32).toString("hex"),
    { sample: true, now: () => now },
  );
  const order = s.create(sampleTerms(now), owner);
  assert.equal(s.needsNewWalkthrough(order.id), false);
  now += 1800001;
  assert.equal(s.needsNewWalkthrough(order.id), true);
  await s.tick(order.id);
  assert.equal(s.needsNewWalkthrough(order.id), true);
  assert.equal(s.load(order.id).status, "Expired");
  const privateSite = setup();
  const real = privateSite.create();
  privateSite.advance(1800001);
  await privateSite.s.tick(real.id);
  assert.equal(privateSite.s.needsNewWalkthrough(real.id), false);
});
