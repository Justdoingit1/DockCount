// Curated fictional orders on the local development chain only.
// The manifest is local so a matching reference on somebody else's order never grants publication.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import { fiber } from "../server/rail.ts";
import { sampleTerms, totals, fmt, pending, sum } from "../shared/model.ts";

const lab = resolve(process.env.DOCK_LAB || ".devnet"),
  origin = "http://127.0.0.1:4318";
const env = parseEnv(readFileSync(resolve(lab, "access.env"), "utf8"));
const rail = fiber(parseEnv(readFileSync(resolve(lab, "fiber.env"), "utf8")));
await rail.check(0n, 0);
const db = new DatabaseSync(resolve(lab, "data/fiber/orders.sqlite"), {
  readOnly: true,
});
const path = resolve(lab, "curated.json");
const ids = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
const sessions = [];
async function actor(id) {
  let cookie = "",
    token = "";
  async function request(path, body) {
    const res = await fetch(origin + "/api/" + path, {
      method: body ? "POST" : "GET",
      redirect: "error",
      headers: {
        Origin: origin,
        Cookie: cookie,
        "X-DockCount": "1",
        "X-CSRF": token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok)
      throw Error(
        path.split("/").slice(0, 2).join("/") +
          " " +
          res.status +
          " " +
          (await res.json()).error,
      );
    if (path === "signin") cookie = res.headers.get("set-cookie").split(";")[0];
    return res.json();
  }
  await request("signin", { id, password: env["LOGIN_" + id.toUpperCase()] });
  const s = await request("session");
  assert.equal(s.mode, "fiber");
  assert.equal(s.user.id, id);
  token = s.user.csrf;
  sessions.push(request);
  return request;
}
const lot = (name, qty, unit, price) => ({ name, qty, unit, price });
const accept = { kind: "accept" };
const flag = (reason, note) => ({ kind: "flag", reason, note });
const cases = [
  [
    "DC 241",
    "Damaged carton",
    sampleTerms().lots,
    [accept, accept, flag("Damaged", "Crushed corner.")],
    [],
  ],
  [
    "DC 242",
    "Accepted in full",
    [
      lot("Honeycrisp apples", 2, "crate", "6"),
      lot("Bartlett pears", 1, "crate", "9"),
      lot("Black plums", 2, "box", "3.5"),
    ],
    [accept, accept, accept],
    [],
  ],
  [
    "DC 243",
    "One crate missing",
    [
      lot("Butter lettuce", 3, "box", "4"),
      lot("Radishes", 1, "crate", "8"),
      lot("Fresh dill", 2, "bunch", "1.5"),
    ],
    [
      accept,
      flag("Missing", "The radish crate was missing at unload."),
      accept,
    ],
    [[1, "return", "The crate is still at the warehouse."]],
  ],
  [
    "DC 244",
    "Substitution agreed",
    [
      lot("Yellow peaches", 1, "crate", "14"),
      lot("White nectarines", 1, "crate", "12"),
    ],
    [accept, flag("Wrong item", "Yellow nectarines arrived instead of white.")],
    [
      [1, "dispute", "We sent an alternative at the same price."],
      [1, "pay", "Market Lane can use the yellow nectarines."],
      [1, "pay", "Agreed to keep the original price."],
    ],
  ],
  [
    "DC 245",
    "Entire delivery returned",
    [lot("Raspberries", 2, "tray", "5"), lot("Blueberries", 2, "tray", "6")],
    [
      flag("Damaged", "The lower tray was crushed."),
      flag("Damaged", "The seal was broken."),
    ],
    [
      [0, "return", "Both raspberry trays collected."],
      [1, "return", "Both blueberry trays collected."],
    ],
  ],
];
const archive = [];
try {
  const owner = await actor("owner"),
    mia = await actor("mia"),
    orchard = await actor("orchard");
  const current = await owner("private/orders");
  for (const [ref, description, lots, choices, replies] of cases) {
    let o = current.find((x) => x.ref === ref);
    if (ref === "DC 241") {
      if (!o) {
        const original = JSON.parse(
          readFileSync("client/receipts.json", "utf8"),
        ).find((r) => r.order.ref === ref);
        const capture = JSON.parse(
          readFileSync("docs/evidence/recording.json", "utf8"),
        );
        assert.deepEqual(
          original.order.lots.map((l) => l.reference),
          capture.lots.map((l) => l.reference),
        );
        assert.deepEqual(original.order.history, capture.events);
        archive.push(original);
        console.log("DC 241 kept from prior recording");
        continue;
      }
      const capture = JSON.parse(
        readFileSync("docs/evidence/recording.json", "utf8"),
      );
      assert.deepEqual(
        o.lots.map((l) => l.reference),
        capture.lots.map((l) => l.reference),
      );
      assert.deepEqual(o.history, capture.events);
    } else if (o) {
      assert(ids[ref] === o.id, "Reference already in use");
    } else {
      assert(!ids[ref], "Original order unavailable");
      await rail.check(3000000000n, lots.length);
      o = await owner("private/orders", { ...sampleTerms(), ref, lots });
      ids[ref] = o.id;
      writeFileSync(path, JSON.stringify(ids));
    }
    const url = "private/orders/" + o.id;
    const send = async (who, cmd) => {
      o = await who(url, { rev: o.rev, cmd });
    };
    async function wait(until) {
      for (let i = 0; i < 140; i++) {
        o = await owner(url);
        if (until()) return;
        await sleep(300);
      }
      throw Error(ref + " stalled at " + o.status);
    }
    if (o.status === "Approved") await send(mia, { type: "arrive" });
    if (o.status === "Funding") await wait(() => o.status !== "Funding");
    if (o.status === "Ready") {
      assert(
        o.lots.every(
          (l) =>
            l.state === "Held" &&
            l.invoice === "Received" &&
            l.payment === "Inflight",
        ),
      );
      console.log(ref, "confirmed holds", o.lots.length);
      await send(mia, { type: "confirm", choices });
    }
    assert.equal(o.status, "Checked");
    assert.deepEqual(
      o.lots.map((l) => l.choice),
      choices,
    );
    await wait(() =>
      o.lots.every((l) => l.choice.kind !== "accept" || l.state === "Paid"),
    );
    for (const [index, answer, reason] of replies) {
      await wait(
        () =>
          !o.lots.some(
            (l) =>
              l.state === "Pending" || (l.resolution && l.state === "Held"),
          ),
      );
      if (
        o.lots[index].resolution ||
        o.history.some((e) => e.message.endsWith(reason))
      )
        continue;
      await send(
        answer === "pay" && !o.lots[index].proposal ? owner : orchard,
        { type: "respond", index, answer, reason },
      );
    }
    await wait(() => !pending(o));
    const row = JSON.parse(
      db.prepare("SELECT data FROM orders WHERE id=?").get(o.id).data,
    );
    const check = await orchard(url);
    assert.deepEqual(check, o);
    assert.equal(o.network, "Fiber · local devnet");
    assert.equal(o.sample, false);
    assert.equal(o.supplier, "orchard");
    assert.equal(o.receiver, "mia");
    assert.equal(o.lots.length, lots.length);
    assert.equal(sum(o.lots), BigInt(o.total));
    assert(o.history.some((h) => h.message === "All holds verified"));
    for (const [i, l] of o.lots.entries()) {
      const binding = row.lots[i];
      const seen = await rail.read(binding);
      assert.equal(binding.hash.slice(0, 14), l.reference);
      assert.equal(l.amount, binding.amount);
      for (const k of ["invoice", "payment", "fee"])
        assert.equal(seen[k], l[k]);
      const paid =
        choices[i].kind === "accept" ||
        replies.some(([j, a]) => i === j && a === "pay");
      assert.deepEqual(
        [l.state, l.invoice, l.payment],
        paid
          ? ["Paid", "Paid", "Success"]
          : ["Released", "Cancelled", "Failed"],
      );
      assert(l.checked > 0 && !l.warning && !l.choice.photo);
      for (const k of ["name", "qty", "unit", "price"])
        assert.equal(l[k], lots[i][k]);
    }
    // Only the signed-in demonstration actors' prepared text and system events belong here.
    const history = o.history.map(({ who, at, message }) => {
      assert(
        ["Market Lane", "Orchard Supply", "Mia Chen", "DockCount"].includes(
          who,
        ),
      );
      if (ref !== "DC 241" && ["Orchard Supply", "Market Lane"].includes(who))
        assert(
          message === "Approved version 1 for Mia Chen" ||
            replies.some(([, , text]) => message.endsWith(" · " + text)),
        );
      return { who, at, message };
    });
    const {
      version,
      supplier,
      receiver,
      start,
      end,
      approved,
      total,
      network,
      status,
    } = o;
    archive.push({
      description,
      order: {
        id: ref.replace(" ", "-"),
        ref,
        version,
        rev: o.rev,
        supplier,
        receiver,
        start,
        end,
        approved,
        total,
        network,
        status,
        history,
        sample: false,
        acting: "owner",
        lots: o.lots.map(
          (
            {
              amount,
              state,
              invoice,
              payment,
              fee,
              reference,
              checked,
              until,
              response,
              resolution,
              explanation,
            },
            i,
          ) => {
            assert(
              !explanation ||
                explanation === "Driver taking carton back." ||
                replies.some(([j, , r]) => j === i && r === explanation),
            );
            return {
              ...lots[i],
              choice: choices[i],
              amount,
              state,
              invoice,
              payment,
              fee,
              reference,
              checked,
              until,
              response,
              resolution,
              explanation,
            };
          },
        ),
      },
    });
    const { paid, held, released, fees } = totals(o);
    assert.equal(paid + released, BigInt(o.total));
    console.log(
      ref,
      description,
      fmt(paid),
      "paid",
      fmt(released),
      "released",
      fmt(held),
      "held",
      fmt(fees),
      "fees",
    );
  }
  assert.equal(archive.length, cases.length);
  const refs = archive.flatMap((r) => r.order.lots.map((l) => l.reference));
  assert.equal(refs.length, new Set(refs).size);
  writeFileSync(
    "client/receipts.json",
    JSON.stringify(archive, null, 2) + "\n",
  );
} finally {
  await Promise.allSettled(sessions.map((f) => f("private/signout", {})));
  db.close();
}
