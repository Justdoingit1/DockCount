# DockCount on Netlify

[Watch the pitch](https://dockcount.netlify.app/pitch/) · [Open the app](https://dockcount.netlify.app/) · [Try a delivery](https://dockcount.netlify.app/try) · [Video and instructions](https://dockcount.netlify.app/review/)

The production site serves the React application, the two DC 247 recordings and five archived receipts. Netlify Functions runs the interactive guest exercise. Its separate PostgreSQL database holds simulated orders, with no Fiber connection or private login details. Production is public. Deploy previews are restricted to team members.

## Build

From the project root use Node 24 and run the following commands. Choose an empty staging directory outside the source tree.

```sh
npm ci
npm run build
node hosting/netlify/build.mjs ../public-netlify https://dockcount.netlify.app
```

The staged directory contains the public assets, a function, its compiled order logic, a PostgreSQL migration, a package manifest and netlify.toml. Only the public subdirectory is the static web root. Deploy the staged project through Netlify's build system so it installs the database adapter and applies the migration before activating the function. Keep the original private service and the submission files off the web host.

The guest API uses the same decision and expiry methods as the local service. A conditional PostgreSQL update checks the visit key, expiry and revision before changing the order or its photos. A visit expires after one hour. Starting over removes the previous visit. New visits clear expired rows in batches. Guest photos are re-encoded in the browser before upload. Use example images for evaluation.

## Live checks

```sh
node scripts/check-host.mjs https://dockcount.netlify.app
node hosting/edge/check-live.mjs https://dockcount.netlify.app
```

The first command reads public links, checks byte ranges and compares both video files with the originals. The second uses Chrome and disposable visits to check photo isolation, replay handling, a return, CSV export, reset, playback and all five receipt pages.

For browser checks set PUBLIC_URL and BASE_URL to the same HTTPS origin without a trailing slash. Run the following after installing Playwright Chromium.

```sh
npx playwright test submission.spec.ts access.spec.ts landing.spec.ts entry.spec.ts pitch.spec.ts -g "public samples|review links|public walkthrough|one delivery scene|Open app reaches|guest links|receipts open|failed delivery load|Pitch plays"
```
