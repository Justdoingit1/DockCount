# DockCount

**Pay the supplier for the cartons you keep.** A grocer approves three cartons at 10 CKB each. At delivery, the tomatoes and cucumbers look good. The peppers arrive crushed. The supplier receives 20 CKB for the two good cartons while both sides decide what to do with the peppers. When they agree to a return, the last 10 CKB is released to the buyer.

**[Open the app without signing in](https://dockcount.netlify.app/try)** · [Homepage](https://dockcount.netlify.app/) · [Pitch](https://dockcount.netlify.app/pitch/) · [Fiber demo](https://dockcount.netlify.app/review/) · [Review guide](docs/Judging.md)

Creatives Onchain built DockCount for independent grocers and produce suppliers. Each lot has its own Nervos Fiber hold invoice. The public walkthrough simulates payments. The 83-second demo records a separate run on two local Fiber development nodes. [Inspect the paired outcomes and rejected replay](docs/evidence/recording-247.json) or [browse five recorded deliveries](https://dockcount.netlify.app/receipts).

## Run locally

Use Node.js 24.13 or later in the 24 series and npm. From the repository root run

```sh
npm ci
npm start
```

Open [the app](http://127.0.0.1:4317/try) or [the review page](http://127.0.0.1:4317/review/). The first start builds the frontend if needed. Both `npm start` and `npm run dev` open the guest service by default. No wallet, account or configuration file is needed. Stop the server with Ctrl+C. After pulling updated code, run `npm run build` before restarting.

To run the guest service alongside the [optional private demo](#optional-private-demo), build once and use `node start.mjs public` on port 4319. A [fresh Fiber lab](#fresh-fiber-lab-on-windows-x64) uses port 4318. Keep generated passwords, databases and node keys private.

## Where to look

| Component | Source |
| --- | --- |
| Receiving, approvals and receipts | [React client](client) and [shared order model](shared/model.ts) |
| Sessions and role checks | [HTTP service](server/main.ts) |
| Payment decisions, deadlines and recovery | [Order service](server/service.ts) and [SQLite schema](server/migrations/001.sql) |
| Invoice validation and paired RPC checks | [Fiber adapter](server/rail.ts) |
| Public walkthrough | [Simulated payments](server/sim.ts) and [Netlify deployment](hosting/netlify/README.md) |
| Test coverage | [Tests](tests) and [verification record](docs/Verification.md) |

## Try it

1. On the homepage, choose **Open app** and read DC 241. Opening the homepage does not start a delivery window. Returning to an expired, unfunded walkthrough before arrival opens a fresh one. Continue as receiver and confirm arrival. Wait for all three holds.
2. Accept tomatoes and cucumbers. Flag peppers as damaged. Keep or change the prepared note. A photo is optional. Review the proposed split and confirm 20 CKB.
3. Continue as supplier. Agree to return or dispute. In a dispute either the owner or supplier can propose release or payment. The other must agree to the same outcome before the cutoff. A timeout leaves the commercial issue unresolved.
4. Inspect the receipt, action history and paired network observations. Print or download the CSV. Use Start over to try keeping all three lots. The receipt book is independent of your choices.

## Homepage

A single short, silent film opens on three cartons. When the pepper carton arrives crushed, the receiver accepts the tomatoes and cucumbers. Orchard Supply gets 20 CKB while the shop and supplier sort out the return. The driver takes the peppers back and the shop keeps the remaining 10 CKB. Visitors can check the full receipt or try a delivery with different choices.

The local edit uses original generated photographs, motion graphics and captions. The phone is an illustration of the recorded payment. The [DC 241 evidence](docs/evidence/recording.json) documents what the two local Fiber nodes actually reported. The public interactive route remains an isolated simulator.

See [media and rendering instructions](docs/Film.md). The separate [DC 247 recording](public/film/walkthrough.mp4) shows an earlier interface. The [submission video](public/review/dockcount.mp4) adds chapter titles to that recording. It is available from the review link only. The homepage loads no review assets.

## Recorded deliveries

View receipts opens the five fictional orders DC 241 through DC 245. These are read-only captures of paired observations on two local Fiber nodes. The homepage has one small Fiber devnet label. It describes the network used for the recorded cases. The interactive /try route is an isolated simulator on all three services. CSV files identify their source as Walkthrough or Fiber RPC (Fibd). No private session is needed to view the curated records. The bundle contains no private order links, photos or node access.

The local capture tool in scripts/deliveries.mjs checks the channel, uses separately authenticated actors, waits for each outcome and reads both nodes again before writing client/receipts.json. The original DC 241 is checked against the saved recording evidence. Other references must belong to the local capture manifest. Private orders never flow automatically into the public build. The archive is a historical record, not a live query into the private database.

To regenerate the optional curated deliveries, start the nodes in a fresh lab. Start the private app with `node start.mjs fiber .devnet` so the capture tool and server use the same database. In another terminal run `node scripts/deliveries.mjs`. This uses development balances and overwrites `client/receipts.json`. It keeps the packaged DC 241 record and creates DC 242–245 in an empty lab. Inspect any changes before rebuilding.

## Clean installation

Use a Node 24 LTS installation with npm, Git, and a writable local disk. This build ran with Node 24.24.0, npm 11.11.0 and Python 3.11. The npm lockfile pins the application. The original vector art, DM Sans and DM Mono fonts and OFL licenses are under public. The kit preview and reference screenshots are not used at runtime.

```powershell
npm ci
npm run check
npm test
npm run build
node start.mjs public
```

Open [the guest delivery](http://127.0.0.1:4319/try). Use `npm run dev` for automatic rebuilds during development. Use `npm run assets` to regenerate the icons and social card.

For hosting, use the included Dockerfile or build with npm ci and npm run build, then npm run sample. Set SITE_URL to the exact external HTTPS origin, preserve Host at the TLS reverse proxy and mount a private persistent DATA_DIR. Leave all node tokens and login credentials out of the sample environment. The public startup flag takes priority over MODE and never constructs a connected service. Serve the Node process because a static upload of dist alone lacks the order API. Run one server per SQLite database. The container expects /data writable by the node user and binds to port 4317 by default when configured with an HTTPS site. The Docker recipe was not executed on this machine.

## Optional private demo

For testing owner, receiver and supplier permissions, run `npm run demo` in a separate terminal with port 4317 free. Open [private orders](http://127.0.0.1:4317/orders) explicitly. Use the locally generated accounts in `.data/demo/sign-in.json` in separate browser profiles. The home page still opens the guest delivery for visitors who have no private session.

The owner can approve up to five priced lots, set a delivery window and assign a receiver. The receiver can open the order from their list or the owner’s assignment link. The supplier can independently verify “Ready to unload”. A link alone gives no authority. Void before arrival to revise an order. Reapproval creates a new version and invalidates the old link.

## Fresh Fiber lab on Windows x64

Use Git, Python 3.11, curl, tar and Node 24. In a fresh application directory after the clean installation, run the following. The Python helper only bootstraps node services. All application logic is TypeScript.

```powershell
python -m pip install --target .devnet\pylibs -r scripts\requirements.txt
python scripts\setup-lab.py
node .\start.mjs nodes
```

Leave it running. In a second terminal use the same app folder.

```powershell
npm run integration
npm run fiber
```

Visit http://127.0.0.1:4318/orders. The local lab creates random passwords in .devnet\access.env, private node credentials and a separate encryption key in .devnet\fiber.env. Keep both files private, backed up separately from the application database. Losing the key prevents settlement recovery. Only use the generated local devnet. There is no mainnet or public testnet mode.

The bootstrap verifies SHA-256 digests of the official [FNN v0.10.1](https://github.com/nervosnetwork/fiber/releases/tag/v0.10.1) and [CKB v0.202.0](https://github.com/nervosnetwork/ckb/releases/tag/v0.202.0) binaries and pins Fiber commit d9b6bbd74faf5b168244e3ddea5b6762a04e0a71. It uses the pinned development contracts, generates local genesis accounts, starts CKB on 3011 and two authenticated FNN RPCs on 18227 and 18237, and opens a direct CKB channel. All listeners stay on loopback. Additional ports 3012, 18228 and 18238 must be free. No faucet, external wallet or actual funds are needed. The block producer uses the local integration-test RPC.

### WSL2 alternative

Use Ubuntu x86-64 with Git, curl, tar, Python 3.11 with venv, Node 24 and npm. Extract a fresh copy in the Linux filesystem. Run the app and both nodes inside that distribution. The Linux download digests are pinned. Native Windows was the tested platform.

```bash
npm ci && npm run build
python3.11 -m venv .devnet/venv
.devnet/venv/bin/python -m pip install -r scripts/requirements.txt
.devnet/venv/bin/python scripts/setup-lab.py
.devnet/venv/bin/python scripts/devnet.py
# In another WSL terminal in the same application directory
npm run integration && npm run fiber
```

## Payment and trust model

The [hold invoice documentation](https://www.fiber.world/docs/concept/payments/hold-invoice), [RPC guide](https://www.fiber.world/docs/api-reference) and [pinned implementation](https://github.com/nervosnetwork/fiber/tree/d9b6bbd74faf5b168244e3ddea5b6762a04e0a71/crates) guide the adapter. The owner delegates a limited, server-enforced approval. People report condition. The trusted service controls release of the preimages. Fiber enforces conditional transfer. The supplier node operator can cancel independently. The app detects an unexpected cancellation and never interprets it as agreement to return physical goods.

- The service stores amounts as decimal integer shannon strings, computes with BigInt and encodes Fiber amounts as hexadecimal. One CKB is 100,000,000 shannons. CKB only, currency Fibd. Each lot has an independent random 32-byte secret, AES-256-GCM ciphertext bound to the hash, and SHA-256 payment hash. Approval writes all bindings before any RPC.
- Arrival checks pinned chain, release, destination, direct channel, funds, pending count and native asset. The lab uses the release’s 125-TLC ceiling and default value limit, with additional checks against available balances. A decoded signed invoice must match amount, hash, payee, expiry, algorithm and currency. The supplier receives only payment_hash at creation. The buyer sends at most one part with max_fee_amount 0. This release supports the lab’s direct zero-fee route only.
- Approval, goods decisions, financial state and audit events are separate. The active SQLite order is the persistent queue. The unique order/lot/hash binding, revision and per-lot intent are committed before remote writes. A per-order lock serializes one application instance. The worker reads both nodes on recovery, never substitutes another invoice and does not automatically resend an ambiguous payer request. Ambiguous evidence stays provisional. Retried closes use only the same hash after fresh observations. Do not run multiple writers or reuse an approval on another network.
- Open is unfunded. Received plus Inflight is held. Paid plus Success counts as paid. Only an observed hold followed by Cancelled or Expired and a failed payer counts as released. Incomplete reservations block receiving and trigger a controlled unwind. An invoice that never held funds contributes no release.
- The application caps holds at ten minutes from arrival or the earlier delivery deadline, reserves three seconds when constructing the invoice and stops authorizing settlement seven seconds before the earliest known limit. Invoice expiry and payer timeout use seconds. Timestamps and pending TLC expiry use milliseconds. The displayed countdown is an upper bound. Clocks should be synchronized. A received invoice on this release remained held past a short invoice deadline in testing. See the [timeout handling in the pinned source](https://github.com/nervosnetwork/fiber/blob/d9b6bbd74faf5b168244e3ddea5b6762a04e0a71/crates/fiber-lib/src/fiber/network.rs#L4435-L4454). The worker actively cancels unresolved holds at cutoff. It never sends a competing cancellation for an ambiguous settlement. Check both node records if a payment remains uncertain. Never create a replacement payment to clear it.

Sessions are HTTP-only, same-site and time-limited, with Secure cookies under HTTPS. Mutations require the configured origin and a custom header, plus a session CSRF token after login. The guest scope expires after one hour. Private sign-ins expire after eight hours. Selected choices remain in session storage during disconnection. Reconnect, recheck and confirm explicitly. No background browser payment queue exists. JPEG, PNG and WebP evidence is limited to 4 MB and 18 MP, decoded, re-encoded as JPEG without input metadata and stored in private SQLite for at most seven days or the sample lifetime. The export excludes photos. Protect the local filesystem, including backups and SQLite WAL files. Use this build for evaluation only. Independent custody review, production key management, high availability, identity administration, operational support and a real pilot remain future work.

## Verification

After starting the public service, run `node scripts/check-host.mjs http://127.0.0.1:4319` with the actual origin. Substitute the public HTTPS origin after deployment. This checks the public mode, API isolation, HTML routes, chapter file, exact video bytes, sanitized results and range requests without making a payment or creating an order.

```powershell
npm run check
npm test
npx playwright install chromium
# Start the private demo on 4317 and the public sample on 4319 first.
$env:PUBLIC_URL="http://127.0.0.1:4319"
$env:BASE_URL="http://127.0.0.1:4317"
npm run e2e
# With a fresh local lab running
npm run integration
npm run scenarios
npm run crash
npm run expiry
node --env-file=.devnet/fiber.env tests/order-live.ts
# Also start npm run fiber in its own terminal.
$env:BASE_URL="http://127.0.0.1:4318"
$env:LIVE_BROWSER="1"
npx playwright test private.spec.ts -g "three sessions"
$env:DEMO_REF="DC 248"
npm run record
```

The live commands use development balances and leave a persistent channel history. Each recording needs an unused order reference. The crash test intentionally exits only its own settlement child process. Screens default to test-results/screens. The browser suite uses synthetic imagery for upload tests. The connected recording contains no photographs or login input.

See the [verification record](docs/Verification.md) and [DC 247 shot list](docs/Shot-list.md).
