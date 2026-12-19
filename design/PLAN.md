# Brick Store Lebanon • Mobile product plan

Start with the shopper holding a box in ABC Dbayeh. They should be able to check that branch’s price without registering, then save the set, find it elsewhere or ask staff to hold it. A second reason to return is a shelf of their own builds and a short daily game. This is a proposed customer experience. All amounts, inventory, holds, accounts, rewards and service arrangements are examples.

Open gallery.html after extracting the entire folder for a static design gallery. Use boards/ for reviews, screens/ for native implementation and START-HERE.md for the planning prompt. The high-resolution PNGs are the visual reference. No app, production database, SMS service or live store connection is included.

## Decisions for the store

1. Obtain an approved logo, product photographs, translations, branch IDs, hours, currency and tax display policy. Confirm whether the POS offers branch-level price, promotion, on-hand, holds and sale events. Request a sample export with set IDs, multiple package codes and timestamps. Do not infer prices from Instagram.
2. Confirm whether staff can accept holds, the hold deadline, business hours, no-show handling and which channel signals readiness. Pickup and payment at the counter are proposed to avoid assuming an online processor. If holds cannot be honored, ship a saved shopping list and hide reservation actions until operations are ready.
3. Confirm adult account policy, notices, retention, deletion, support and number recovery with the owner. Keep play possible without submitting identity. No child profiles, chat, public leaderboards, GPS or camera uploads. Select an SMS provider only after testing Lebanese routes, sender requirements, latency and cost on both major local networks.
4. Confirm whether English and Arabic both launch. Build localization in from day one. All displayed screens demonstrate English. No real customer data needed for prototype work.

## Screen contract

| Screens | Behavior and completion |
|---|---|
| 01–02 Home, Shop | Remember a manually chosen branch. Expose search by localized name, theme and exact set ID. Show one editorial feature, then a compact shelf. Filter by theme, budget, age and availability. Sort by price or newest. Keep filters and scroll when returning. Empty results offer clear filters. |
| 03–04 Set, stores | Full image, age, pieces, description, branch-specific price and stock. Show sold out and unknown separately. Changing branch rechecks every line, highlights changes and asks before dropping anything. No mixed-branch reservations. |
| 05–06 Scan, price | Center tab opens a single camera. Confirm branch visibly. Successful lookup pauses detection and shows product, currency, freshness and stock together. Add once, open details, favorite, or scan another. Flash only where supported. |
| 07–08 Join, verify | Welcome may be skipped. Default to +961 and allow correction. Explain why SMS is needed. Six digits in one accessible field with autofill, paste and masked destination. Provide edit, countdown, wrong code, expired and rate-limited paths. Resume intended route after success without auto-submitting a hold. |
| 09–11 Bag, review, pickup | Change quantity or remove. Require verified member to reserve. Show reviewed total and time terms. First display Pending while staff picks. Only show Ready and private collection code after staff approval. Include declined, cancelled, collected and expired history. |
| 12 Wishlist | Keep guest saves locally and merge by set ID on sign-in. Opt-in restock per store and item. Only notify once per genuine unavailable-to-available transition. Include unsubscribe. |
| 13–16 Play | Daily challenge, hunt, level and achievements. Include completed, practice, paused and unavailable states. XP is cosmetic and never a discount. |
| 17–18 Me, collection | Reservations, wishlist, language, store, consent, data deletion and sign-out. Add owned sets manually or by scan. User records current bag and total when known, can undo or mark complete. A scan alone never confirms a purchase. |
| 19–20 Lookup recovery | Manual barcode and set number are distinct modes. Recent lookups stay on device, can be cleared and are repriced when reopened. Unknown barcode offers set lookup, switch branch and staff help. Network failure offers retry instead of reporting no match. |

## Game rules

**Brick Match.** Shuffle six distinct pairs into a 3 × 4 board for the Beirut calendar day. One move is two different unmatched tiles. Ignore double taps, lock input during resolution and leave matches visible. For a mismatch reveal both briefly, then hide. Allow an accessible manual continue option. Save position on background, resume or restart. Count moves, with no clock penalty. Award 20 XP on first verified daily completion, then practice. Give each hidden tile a position label and announce the revealed object only when flipped.

**Shelf Hunt.** Staff publish three clues mapped to in-stock sets for a branch. Example clues point to a green dragon, a teal 723-piece off-roader and a sunflower painting. Scan from the game with a separate hunt intent. A correct code advances one clue, a wrong answer offers a hint and another attempt. Manual entry supports camera denial. Never add to the bag. Replace sold-out targets, or pause the hunt if the branch lacks suitable inventory. Save progress by campaign and branch. Give 30 XP once per completed campaign. A barcode cannot prove physical presence. Keep prizes cosmetic and avoid speed incentives in aisles.

**Progress.** Award first-match, first-clue and full-hunt badges once each. Proposed level thresholds are 0, 100, 250 and 500 XP. Server validates events against issued sessions and enforces unique grants. Guests play locally without uploading personal data. No paid boosts or streak loss.

## Technical design

Use apps/mobile for Expo Router and React Native, apps/api for NestJS on Node.js, packages/contracts for validated DTOs and fixtures. Use a MySQL InnoDB database behind the API, Prisma migrations under review, a worker for expiry and import, object storage for approved photos. A small authenticated staff screen or existing POS integration must own pickup transitions. Keep staff authorization separate from customer SMS login. Start with a single API deployment and one worker, with a local fixture adapter for each external service.

### Scanner data flow

- Request camera access only on Scan. Mount expo-camera CameraView only on focused screen and release on blur. Decode EAN-13, EAN-8 and UPC-A where supported. Test platform variations, preserve leading zeros and validate length and check digit before normalized GTIN lookup. Keep raw identifiers as strings. A retail barcode identifies a product. It carries no reliable store selling price.
- Lock on first valid reading until explicit rescan. Cancel outstanding requests on branch change. Send only normalized code and branch. Separate set-number query from barcode. Never open arbitrary scanned URLs.
- Branch POS or approved price feed is authoritative. Return integer minor units, currency, applicable offer interval, stock status, observedAt and version. Cache by branch, identifier and currency. On outage, display last-known data with timestamp and block holds. If feed freshness exceeds the owner-approved limit, suppress current-price claims and offer staff confirmation.
- Demo test: show DEMO-BARCODE.svg on another device, scan 2000000422275 or enter 42227 in set mode. Dbayeh should show USD 79, Achrafieh low stock and Verdun sold out using demo.json. It is a synthetic code for testing only. Replace all fixture data before rollout.

### Authentication and session handling

Normalize numbers server-side to E.164 with a maintained phone library. Start a provider-managed verification and return a short-lived opaque challenge ID. Give a neutral response for returning and new numbers. Apply per-phone, device and IP limits plus provider fraud controls and a spend ceiling. Proposed retry begins after 30 seconds with backoff and a five-attempt cap, aligned with provider rules. Bind challenge to number, action and session. On provider approval consume challenge once and atomically upsert the unique verified member. Never store raw codes or log full phones. Keep SMS credentials server-side. Use TLS, short access sessions and revocable rotated refresh tokens in device SecureStore. Revoke on logout or deletion. Require fresh verification and protected recovery for number changes. SMS alone is insufficient for staff privileges. Keep marketing consent separate.

### Data and API sketch

| Tables | Key constraints |
|---|---|
| stores, sets, set_text, barcodes | unique store slug and set number, translations keyed by set and locale, unique normalized GTIN mapping many packaging codes to one set |
| branch_offers, inventory | primary key (store_id, set_id), price_minor BIGINT, currency CHAR(3), valid window, updated_at, source_version, on_hand, reserved, nonnegative counts |
| members, challenges, sessions | unique phone lookup, protected phone value, verified_at, provider reference, expires_at, consumed_at, revocable session digest |
| wishes, alerts, builds | owner and set indexes, alerts unique per member/store/set, progress bounded by total |
| reservations, reservation_lines, events | unique (member_id, request_key), status and deadline index, price and currency snapshots, one line per set, staff audit history |
| campaigns, clues, game_sessions, xp_ledger | campaign/store/date index, sequence, session progress and unique (member_id, award_key) |

Public GET /v1/stores, /sets?store=&q=&cursor=, /sets/{number}?store=, /lookup?store=&gtin=. Return 404 for unknown, 200 with unavailable status for known sold-out items, 503 for unavailable authority. Never convert unknown to a zero price. POST /auth/start and /auth/verify, /auth/refresh and /auth/logout. Protected /me, /me/wishes, /me/builds and /me/alerts scope every query to the authenticated member. POST /reservations accepts branch, set quantities, offer versions and Idempotency-Key. GET /reservations/{id} and POST /reservations/{id}/cancel enforce ownership. Separate staff routes enforce branch access. POST /games/sessions and /games/sessions/{id}/events accept sequenced moves or answers, never client-supplied XP.

**Last unit race.** With authoritative local stock, lock inventory rows in stable set order inside one transaction. Reprice, validate branch and quantities, reserve only if sufficient, write snapshots and event together. Return 409 with changed lines for review. Repeated request keys return the original result. Release stock exactly once on cancellation, decline or expiry. Confirm collection once and reconcile the sale. With an external POS, use its own idempotent hold operation, reconciliation and compensating release. A local database lock alone cannot prevent an in-store sale. Never mark ready before confirmation. Proposed expiry is 24 hours after readiness with a separate pending timeout. Store UTC and display Asia/Beirut time.

## Visual implementation

Use 390 × 844 logical points as a reference. PNGs are exported at 2×. Use safe-area insets, scrollable content and native system status bars. Allow labels to wrap and avoid fixed-height cards at large text sizes. Use 20-point gutters, 12-point grid gap, 14–22 point radii and 48-point minimum tap areas. DM Sans regular/bold, Barlow Condensed bold italic for feature copy and the concept wordmark. Use a tested Arabic family such as IBM Plex Sans Arabic with native RTL, mirrored back arrows and LTR isolation of phone numbers, codes and set IDs. Use #FFDA14 for display panels, #DB251E for actions, #171A20 for text, #F3F4F4 for shelf wells and #08704B for positive status. Pair status colors with labels. Keep product colors accurate on neutral wells. Respect reduced motion, screen reader order and font scaling. The mascot and stud texture belong mainly in club and play views.

## Delivery sequence and release gates

1. Build tokens, routing and fixture-backed price scan first. Demonstrate manual fallback, no duplicate result from repeated frames, loss of network and switching branches. Compare iPhone and Android screenshots at 360, 390 and 430 widths.
2. Connect a sandbox price feed, catalog search, branch picker, product details, wishlist and bag. Reject duplicate barcode imports, report missing photos and reconcile sample shelf prices against staff records.
3. Add verified membership with fake provider in tests, then authorized carrier trials. Test wrong/expired codes, replay, spend limits, account merging and logout. Exclude development shortcuts from release builds.
4. Add holds and staff workflow behind a flag. Test concurrent last-item requests, stale quotes, duplicate taps, expired holds, branch isolation and notification retry. Pilot at one branch with staff before expanding.
5. Add collection, games and alerts. Test midnight in Beirut, duplicate XP, keyboard and screen reader operation, reduced motion and Arabic. Run unit tests for parsers and game reducers, API integration tests against disposable MySQL, native Maestro flows and physical camera tests in glare and dim light. Keep logs free of codes, phone numbers and camera images. Track aggregate lookup success, no-match rate, quote age, hold fulfillment and SMS cost.
