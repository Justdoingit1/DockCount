# DockCount · Review guide

Creatives Onchain built DockCount for independent grocers and their regular produce suppliers. The owner chooses the people, prices and deadline. Staff inspect the cartons. A disagreement about one carton can leave just its payment on hold.

[Watch the pitch](https://dockcount.netlify.app/pitch/) · [Open DockCount](https://dockcount.netlify.app/) · [Try a delivery](https://dockcount.netlify.app/try) · [Watch with chapters](https://dockcount.netlify.app/review/) · [Full HD recording](https://dockcount.netlify.app/review/dockcount.mp4) · [DC 247 evidence](https://dockcount.netlify.app/review/dc247.json) · [Receipts](https://dockcount.netlify.app/receipts)

The public order uses simulated payments. The 83-second recording shows a separate run on two local Fiber development nodes.

## Open the app

Choose [Try a delivery](https://dockcount.netlify.app/try) and then **Continue as receiver**. You can complete the delivery, switch to the supplier and download the receipt in the same browser. No account or wallet is required.

## Run the public build locally

Use Node 24.13 or later in the 24 series. In the project root run the following commands. On Windows, npm.cmd also works.

```sh
npm ci
npm run build
node start.mjs public
```

Open [the screening page](http://127.0.0.1:4319/review/). A short recording shows the private application on two local Fiber nodes. The interactive exercise is a separate simulator available without a wallet. To use another port in PowerShell set `$env:DOCK_PORT="4420"` before the last command. Substitute that port in the links.

| Start | Look for in the 83-second video |
| --- | --- |
| 0:04 | The owner can approve the delivery without sending a payment. |
| 0:19 | The supplier sees three reserved amounts before unloading. |
| 0:31 | The receiver records the crushed carton. |
| 0:43 | The two accepted lots are already paid. The third is held. |
| 0:50 | The supplier acknowledges the return and the original hold is cancelled. |
| 1:03 | A repeated confirmation is rejected. |
| 1:08 | Two Paid/Success pairs and one Cancelled/Failed pair. |

The video retains seconds 4–75 of the 75-second [connected recording](../public/film/walkthrough.mp4) in sequence, with an introduction, side captions, music and closing totals. It uses three authenticated sessions with fictional trading partners, local CKB balances and FNN 0.10.1. It records the app views and the logged result of the repeat request. The [sanitized event history](evidence/recording-247.json) includes the 409 response and abbreviated references. It is historical evidence, not an independent live query. The separate DC 241 homepage film illustrates the idea with generated imagery.

The inline player uses a silent 720p version with chapter markers. Choose **Full HD with sound** for the 1080p version with instrumental music. Everything needed to follow the order is on screen.

## Exercise the product

1. Open [Try a delivery](http://127.0.0.1:4319/try) in a new browser profile. Continue as receiver and confirm arrival. Wait until all three holds are verified.
2. Accept tomatoes and cucumbers. Flag peppers, use the damage note and review the split. Confirm the 20 CKB payment. Before switching roles, verify that 10 CKB remains held.
3. Continue as supplier and agree to the return. Reopen the receipt, inspect Payment evidence and download the CSV. The result should be 20 paid, 10 released, zero held.
4. Choose Start over and accept all three to see 30 paid. In a third run dispute a flagged lot and verify that both earlier payments stand.
5. Compare [five other recorded deliveries](http://127.0.0.1:4319/receipts) with [verification notes](Verification.md). These records do not change when the public simulator runs.

## Review the implementation

| Question | Start here |
| --- | --- |
| Who can act on an order? | [Session and route checks](../server/main.ts), [allowed actions](../shared/model.ts) |
| How are the amounts and destination enforced? | [Invoice checks and RPC](../server/rail.ts) |
| How does a restart avoid creating another payment? | [Order revisions, persistent intents and recovery](../server/service.ts), [constraints](../server/migrations/001.sql), [crash test](../tests/crash-live.ts) |
| What runs on the public service? | [Simulated rail](../server/sim.ts), [isolation tests](../tests/access.spec.ts), [submission checks](../tests/submission.spec.ts) |
| How can I run the nodes? | [Fresh Windows lab and WSL2 alternative](../README.md#fresh-fiber-lab-on-windows-x64) |

The service is trusted to release secrets. The supplier can independently cancel. A human reports goods condition. If the network records are incomplete the amount stays provisional. No production custody, arbitration or mainnet support is included.

To recreate the edited video, run `node scripts/studio/review.mjs` after npm ci with FFmpeg 7.1 on PATH or the FFMPEG environment variable pointing to the executable. The renderer uses a pinned input digest and checks the stored evidence. It does not start a new payment.
