# Verification record

## Public deployment · 17 December 2026

[Watch the pitch](https://dockcount.netlify.app/pitch/) · [Open DockCount](https://dockcount.netlify.app/) · [Try a delivery](https://dockcount.netlify.app/try) · [Watch with chapters](https://dockcount.netlify.app/review/) · [Full HD recording](https://dockcount.netlify.app/review/dockcount.mp4) · [DC 247 evidence](https://dockcount.netlify.app/review/dc247.json) · [Receipts](https://dockcount.netlify.app/receipts)

The narrated pitch is a 155.6-second, 1920 × 1080 edit at 25 frames per second. The master decodes to 3,890 frames. Its integrated loudness measured −16.0 LUFS and true peak measured −1.5 dBTP. The web encode retains the same dimensions and runtime. The signed-out browser check loaded 50 English caption cues, sought forward and back across the business model and Fiber demonstration, and navigated between both videos. The public MP4 matched the local web encode by SHA-256. The first-month plan and pricing are proposals. The grocery counts refer to employer establishments.

The public site runs the React build with a guest-only Netlify Function and PostgreSQL. The guest service has no private sign-in or Fiber connection. The earlier DC 247 recording and its redacted event log are served unchanged. No new Fiber transaction was initiated during publication.

Both video URLs support range requests. Chrome played the 1080p and 720p versions directly and sought to 68 seconds in each. Full-file SHA-256 checks matched both originals. A photo of the public cover image was visible only in the correct test visit. An attempted replay returned HTTP 409, the CSV included the damage note and starting over removed access to the photo.

All five targeted Playwright tests passed against the public URL. They covered desktop and mobile homepage playback, guest isolation, chapter navigation and both the split and fully accepted receipts. Chrome also opened DC 241 through DC 245 individually. These checks used fresh browser contexts without a wallet or account. The screening page made no DockCount API calls and set no cookies during the signed-out check.

Run `node scripts/check-host.mjs https://dockcount.netlify.app` to verify the public links without creating an order. See [the hosting notes](../hosting/netlify/README.md) for the disposable-session tests.

## Local submission build · 17 December 2026

All [22 browser tests](evidence/submission-suite.txt) passed in one run against the public service and a fresh private simulation database. The [extracted hosting package](evidence/submission-boot.txt) also ran on a separate local port with production dependencies only. It served both versions of the recording, the illustrated homepage and the DC 241 exercise. The public flag overrode a conflicting mode setting. The private orders route returned 404 and a second process on the occupied port exited with an error.

The [review guide](Judging.md) uses the earlier DC 247 recording. This revision did not create a new Fiber payment. The [focused browser run](evidence/submission-browser.txt) checks guest isolation, video chapters, the evidence JSON, the 20 paid / 10 released result after reload and a second run paying all 30. The interactive public route uses simulation in each case.

During review the mobile instructions overlapped the last chapter buttons, preventing a click. A separate playback check stalled at 68 seconds with the full-HD file. The revised grid leaves 33 CSS pixels between those sections on both 320 and 390 pixel screens. The inline player now uses a silent 720p cut with a keyframe at each chapter. The separate 1080p download has music. The final test checked playback after seeking forward to 68 seconds and back to 19 seconds. FFmpeg decoded both files to 2,075 frames at 25 fps apiece.

The TypeScript check, production build and [13 service tests](evidence/submission-unit.txt) passed. The [local public service checks](evidence/submission-web.txt) include media ranges, the complete MP4 digest and rejection of private order queries. An occupied port previously produced a misleading startup message. A listener error now exits unsuccessfully. Production dependencies were installed separately from the lockfile using the local npm cache. The original checks above used local addresses. See the public deployment results above for independent HTTPS checks.

## Earlier development and connected testing

Tested on Windows x64, 16 December 2026. The local development chain used CKB 0.202.0 and two FNN 0.10.1 release binaries at d9b6bbd. Results apply to the private direct channel with development balances. No real CKB moved.

## Recorded delivery

DC 241 was entered through the private application under three distinct authenticated accounts. Its [sanitized action history](evidence/recording.json) includes the hold observations, HTTP 409 replay and final paired states. Amounts in JSON and logs are integer shannons. References are truncated payment hashes, not transaction IDs for a public explorer.

| Lot | Reference | Arrival | Supplier / buyer outcome | Test CKB |
| --- | --- | --- | --- | ---: |
| Tomatoes | 0x2a5ba8bd0fd7 | Received / Inflight | Paid / Success | 10 paid |
| Cucumbers | 0x4a4b4143f842 | Received / Inflight | Paid / Success | 10 paid |
| Peppers | 0x93ca5187fe23 | Received / Inflight | Cancelled / Failed | 10 released |

Authorized 30, paid 20, released 10, held 0, pending 0. Routing fees were 0. Failed on the cancelled lot means the original payer attempt failed after cancellation. There was no refund payment.

## Delivery receipts in the app

The [five recorded deliveries](../client/receipts.json) comprise 13 independent lots. The verification script matched the supplier and owner views, compared the stored lot bindings with both local nodes, and checked that a second read left the published snapshot unchanged. [Results by delivery](evidence/curated.txt) include only synthetic goods and fictional buyers.

| Order | Decision | Authorized | Paid | Released | Held |
| --- | --- | ---: | ---: | ---: | ---: |
| DC 241 | Agreed return of damaged carton | 30 | 20 | 10 | 0 |
| DC 242 | All accepted | 28 | 28 | 0 | 0 |
| DC 243 | Shortage confirmed | 23 | 15 | 8 | 0 |
| DC 244 | Substitution disputed, then accepted by both parties | 26 | 26 | 0 | 0 |
| DC 245 | Both lots returned | 22 | 0 | 22 | 0 |
| Total CKB | | 129 | 89 | 40 | 0 |

When the first return in DC 245 changed the order revision, an immediate second response was rejected with HTTP 409. The runner waited for reconciliation and resumed the same order. The interface now waits while the close is being confirmed. Tests cover the full return flow and verify that Enter in the response field cannot approve a return.

The 75-second video preserves the earlier interface in a separate run, [DC 247](evidence/recording-247.json), using the same terms as DC 241. It also ended with two Paid/Success pairs and one Cancelled/Failed pair. Retrying the confirmation received HTTP 409. It is excluded from the five-order totals. The [previous recording evidence](evidence/recording-246.json) is retained separately.

## Homepage and playback

The [DC 241 film](Film.md) uses generated stills and animated graphics to show the damage, acceptance, payment and physical return. The receiver accepted tomatoes and cucumbers. The supplier received 20 CKB before agreeing to the pepper return. Cancelling the last hold released 10 CKB. The film checks the names, amounts and paired outcomes against the saved receipt before rendering. The homepage uses that same receipt. It creates no guest order.

The browser checks include a single autoplaying video, one network label, playback near the end of the loop, pausing as the scene leaves view, a manual pause across orientation changes, reduced motion, fallback when MP4 is blocked, and a usable still if neither format loads. The primary action and explanation fit the initial viewport at 320 × 568, 375 × 667, 635 × 669 and 760 × 740. The animated payment shot and all six other cuts were inspected at reduced size.

FFmpeg decoded the master, both web MP4s and the WebM rendition. Each has 490 frames at 25 fps, for a duration of 19.6 seconds. The 1920 × 1080 master has SHA-256 digest `1DB360E9712C0D163DC6079FA7E8E37EEA2AF3897066EB9333E8DD83F1527682`.

The homepage revision used the existing authenticated receipts. No new Fiber payments were attempted during this revision. The connected results below come from earlier runs.

## Other tests

- [Eight live scenarios](evidence/scenarios.txt) passed. All accepted paid 30. All declined released 30. A disputed third lot stayed held while the first two were paid, then two parties agreed to release. Unequal amounts produced 8.15000001 paid and 3 released. An independent supplier cancellation blocked unloading and released the group. An injected stop before creating the third invoice left 20 released and 10 never funded. A dropped RPC result was reconciled after reopening SQLite. An unresolved lot at the application cutoff was cancelled with the goods dispute still open.
- [Process interruption](evidence/crash.txt) passed. The child exited immediately after the supplier settlement call, before local acknowledgement. Recovery found that lot settled and called settle only for the second lot. Both ended Paid/Success.
- [Short deadline](evidence/expiry.txt) passed with explicit cancellation. The first passive 25-second probe did not reach Expired/Failed in 100 polls. It stayed Received/Inflight until an explicit cancellation, then reconciled as Cancelled/Failed. The revised probe checks for actual terminal evidence and requests cancellation if the hold remains present past the cutoff. No passive release guarantee is inferred.
- [Connected browser test](evidence/browser-live.txt) passed with owner, receiver and supplier in isolated contexts, including upload, approved evidence access, replay rejection and persisted receipt matching in all three sessions.
- [Thirteen service tests](evidence/unit.txt) passed with deterministic simulation, including stale data, integer arithmetic, expiry before arrival, tamper rejection, unresolved network states, concurrent confirmation, role limits, revision invalidation, guest window renewal and CSV neutralization.
- [Nineteen of twenty browser tests](evidence/browser.txt) passed on the first full run for this edit. The recorded deliveries test reached its 100-second timeout while the accessibility checker was opening a new browser page. That same test [passed on its own](evidence/browser-recheck.txt) in 9.4 seconds with the same assertions and timeout. All 20 cases passed across the two runs. They exercised layouts at 1440, 1024, 390 and 360 CSS pixels, large prices, longer names, stale-action feedback, offline recovery, a delayed request, explicit role transitions, mutual agreement, print CSS and CSV download, session separation, CSRF and account authorization. Additional checks covered search by reference, filtering open and completed orders, expired guest sessions, a single homepage label, its absence across the delivery and receipt screens, recorded transactions, available space for goods names, navigation and read-only CSV downloads. Targeted axe checks covered contrast, button names, labels, links and alternative text. Keyboard focus was checked on the first navigation control. These checks are not an accessibility certification.
- In the earlier build, clean offline npm ci from the lockfile, TypeScript check, production build, seed and the 12 service tests succeeded in a separate folder. The supplied font, license and brand files were copied intact.

The device checks used Playwright Chromium. Camera cancellation was exercised at the file-picker boundary and a 34 px bottom safe area was emulated using Chromium. No physical iPhone, hardware camera permission prompt, printer, WSL2 host or Docker daemon was tested. The public site uses the Netlify configuration. The Node hosting ZIP was tested locally. No pilot, price validation or outreach has occurred.
