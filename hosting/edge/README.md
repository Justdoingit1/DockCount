# Alternative Worker build

[Visit DockCount](https://dockcount.netlify.app/) · [Review the recording](https://dockcount.netlify.app/review/)

The alternate Worker build serves the React application, the DC 247 video and event log, and five read-only receipts. Each interactive visit uses an isolated simulation. The Worker has no RPC client, private account database, Fiber secrets or ability to transfer funds.

The build takes the action, reconciliation and expiry methods from `server/service.ts` and supplies them with a per-visit simulated rail. A D1 update succeeds only for the revision originally read, including when two tabs issue actions concurrently. The browser holds an HTTP-only guest cookie. The database holds its digest, a separate CSRF token, order state and optional guest evidence. Visits expire after one hour. New visits clear expired records in batches. Reset removes the previous visit and cascades to its photos. Use demo photos only. A guest JPEG is resized and re-encoded by the browser before upload.

## Reproduce the Worker build

Use the Node version and lockfile from the main README. From the project root run `npm ci`, then `npm run build`. Use a dedicated staging directory containing the registered site's `.openai/hosting.json`. Keep that project identity out of the public client files. Copy `hosting/edge/drizzle` to the staging root as `drizzle`. The migration and metadata are checked in. Run the following with the path to that staging directory and the intended HTTPS origin.

```sh
node hosting/edge/build.mjs ../guest-build https://guest.example
node hosting/edge/check.mjs ../guest-build
```

The Worker exports `fetch` in `dist/server/index.js`. Assets are in `dist/client`. The Worker handles byte ranges at the video links because direct static hosting served the whole MP4 even for a single segment. Publish the staged output and migration through Sites with the DB binding. The Node hosting ZIP is a separate standalone option.

The live service uses [Netlify](../netlify/README.md).

## Recheck the live service

```sh
node scripts/check-host.mjs https://dockcount.netlify.app
node hosting/edge/check-live.mjs https://dockcount.netlify.app
```

The first command verifies HTTP responses and both recording checksums. The second uses Chrome with fresh browser contexts and creates disposable sample orders. It checks photo access using the public cover image, a repeated confirmation, CSV export, a return and reset. It also plays and seeks both videos and opens all five receipt links. For the Playwright suite set PUBLIC_URL and BASE_URL to the HTTPS origin without a trailing slash, then run the following.

```sh
npx playwright test submission.spec.ts access.spec.ts landing.spec.ts -g "public samples|review links|public walkthrough|one delivery scene"
```
