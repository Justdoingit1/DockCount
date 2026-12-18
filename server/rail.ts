import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
export const hex = (n: number | bigint) => "0x" + n.toString(16);
export const digest = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex");
export function secrets(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Require 32-byte DATA_KEY");
  return {
    generate() {
      const secret = randomBytes(32),
        hash = "0x" + digest(secret),
        iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
      cipher.setAAD(Buffer.from(hash));
      const ct = Buffer.concat([cipher.update(secret), cipher.final()]);
      return {
        hash,
        box: Buffer.concat([iv, cipher.getAuthTag(), ct]).toString("base64"),
      };
    },
    reveal(l: { hash: string; box: string }) {
      const b = Buffer.from(l.box, "base64"),
        c = createDecipheriv(
          "aes-256-gcm",
          Buffer.from(key, "hex"),
          b.subarray(0, 12),
        );
      c.setAAD(Buffer.from(l.hash));
      c.setAuthTag(b.subarray(12, 28));
      const secret = Buffer.concat([c.update(b.subarray(28)), c.final()]);
      if ("0x" + digest(secret) !== l.hash) throw Error("Binding mismatch");
      return "0x" + secret.toString("hex");
    },
  };
}
export interface Binding {
  hash: string;
  box: string;
  amount: string;
  address?: string;
  until: number;
  ttl: number;
}
export type Snapshot = {
  invoice: string;
  payment: string;
  fee: string;
  until?: number;
};
export interface Rail {
  destination: string;
  check(amount: bigint, count: number): Promise<void>;
  issue(l: Binding): Promise<string>;
  send(l: Binding): Promise<void>;
  read(l: Binding): Promise<Snapshot>;
  close(l: Binding, act: "settle" | "cancel"): Promise<void>;
}
export class InvalidTerms extends Error {}
function guard(ok: unknown, name: string): asserts ok {
  if (!ok) throw new InvalidTerms(name);
}
export function fiber(env: NodeJS.ProcessEnv): Rail {
  const vault = secrets(env.DATA_KEY!);
  const to = env.SUPPLIER_PUBKEY!;
  guard(
    env.CHAIN_HASH &&
      env.CHANNEL_ID &&
      to &&
      env.BUYER_PUBKEY &&
      env.BUYER_PUBKEY !== to,
    "Missing devnet pins",
  );
  function rpc(role: string) {
    const url = env[role + "_RPC"]!,
      token = env[role + "_TOKEN"]!;
    guard(
      /^http:\/\/127\.0\.0\.1:\d+$/.test(url) && token,
      "Private authenticated RPC required",
    );
    return async function (method: string, param?: object) {
      const res = await fetch(url, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          id: 1,
          jsonrpc: "2.0",
          method,
          params: param ? [param] : [],
        }),
      });
      if (!res.ok) throw Error("RPC unavailable");
      const data = (await res.json()) as any;
      if (data.error) {
        const m = String(data.error.message);
        if (
          (method === "get_invoice" && /invoice not found/i.test(m)) ||
          (method === "get_payment" && /payment session not found/i.test(m))
        )
          return null;
        throw Error(method + " rejected (" + data.error.code + ")");
      }
      if (data.id !== 1 || !("result" in data))
        throw Error("Invalid RPC result");
      return data.result;
    };
  }
  const buyer = rpc("BUYER"),
    seller = rpc("SUPPLIER");
  const lookup = (l: Binding) =>
    seller("get_invoice", { payment_hash: l.hash });
  async function check(amount: bigint, count: number) {
    const [a, b, ac, bc] = await Promise.all([
      buyer("node_info"),
      seller("node_info"),
      buyer("list_channels", { pubkey: to }),
      seller("list_channels", { pubkey: env.BUYER_PUBKEY }),
    ]);
    guard(
      a.pubkey === env.BUYER_PUBKEY &&
        b.pubkey === to &&
        [a, b].every(
          (n) =>
            n.chain_hash === env.CHAIN_HASH &&
            n.version === "0.10.1" &&
            n.commit_hash.startsWith("d9b6bbd"),
        ),
      "Node identity or chain changed",
    );
    const [x, y] = [ac, bc].map((r) =>
      r.channels.find((c: any) => c.channel_id === env.CHANNEL_ID),
    );
    guard(
      [x, y].every(
        (c) =>
          c &&
          c.state.state_name === "ChannelReady" &&
          c.enabled &&
          !c.funding_udt_type_script &&
          c.pending_tlcs.length + count <= 125,
      ),
      "Direct CKB channel unavailable",
    );
    guard(
      BigInt(x.local_balance) - BigInt(x.offered_tlc_balance) >= amount &&
        BigInt(y.remote_balance) >= amount,
      "Insufficient channel balance",
    );
  }
  async function verify(l: Binding, address: string) {
    const { invoice: i } = await buyer("parse_invoice", { invoice: address });
    const attrs = i.data.attrs;
    const attr = (key: string) => attrs.find((a: any) => key in a)?.[key];
    guard(
      i.currency === "Fibd" &&
        i.signature &&
        i.data.payment_hash === l.hash &&
        BigInt(i.amount) === BigInt(l.amount),
      "Invoice mismatch",
    );
    guard(
      attr("payee_public_key") === to &&
        !attr("udt_script") &&
        attr("hash_algorithm") === "sha256",
      "Wrong asset, payee or algorithm",
    );
    guard(
      Number(attr("expiry_time")) === l.ttl &&
        Number(i.data.timestamp) + l.ttl * 1000 <= l.until &&
        Number(i.data.timestamp) <= Date.now() + 1000,
      "Wrong expiry",
    );
    l.until = Math.min(l.until, Number(i.data.timestamp) + l.ttl * 1000);
  }
  return {
    destination: to,
    check,
    async issue(l) {
      const i =
        (await lookup(l)) ??
        (await seller("new_invoice", {
          currency: "Fibd",
          amount: hex(BigInt(l.amount)),
          payment_hash: l.hash,
          hash_algorithm: "sha256",
          expiry: hex(l.ttl),
          allow_mpp: false,
        }));
      await verify(l, i.invoice_address);
      return i.invoice_address;
    },
    async send(l) {
      guard(l.address, "Missing invoice");
      await check(BigInt(l.amount), 1);
      await verify(l, l.address);
      guard(Date.now() + 7000 < l.until, "Hold window closed");
      const res = await buyer("send_payment", {
        invoice: l.address,
        max_fee_amount: "0x0",
        timeout: hex(l.ttl),
        max_parts: "0x1",
      });
      guard(res.payment_hash === l.hash, "Wrong payer response");
    },
    async read(l) {
      const [i, p, c] = await Promise.all([
        lookup(l),
        buyer("get_payment", { payment_hash: l.hash }),
        buyer("list_channels", { pubkey: to }),
      ]);
      if (i)
        guard(
          i.invoice.data.payment_hash === l.hash &&
            (!l.address || l.address === i.invoice_address),
          "Wrong invoice",
        );
      if (p) guard(p.payment_hash === l.hash, "Wrong payment");
      const tlc = c.channels
        .flatMap((v: any) => v.pending_tlcs)
        .find((t: any) => t.payment_hash === l.hash);
      const until = Math.min(
        l.until,
        Number(tlc?.expiry ?? l.until),
        p ? Number(p.created_at) + l.ttl * 1000 : l.until,
      );
      return {
        invoice: i?.status ?? "None",
        payment: p?.status ?? "None",
        fee: String(BigInt(p?.fee ?? 0)),
        until,
      };
    },
    async close(l, act) {
      if (act === "settle") {
        guard(l.address, "Missing binding");
        await verify(l, l.address);
        guard(Date.now() + 7000 < l.until, "Too late");
        await seller("settle_invoice", {
          payment_hash: l.hash,
          payment_preimage: vault.reveal(l),
        });
      } else await seller("cancel_invoice", { payment_hash: l.hash });
    },
  };
}
