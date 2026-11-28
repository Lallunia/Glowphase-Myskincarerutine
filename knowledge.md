# Glowphase — Project Knowledge (for Freebuff / Codebuff)

Place this file at the **root of the project folder** (next to `Glowphasebeta5.0_working/`). Freebuff reads `knowledge.md` automatically. Run `/init` first if it asks, then replace its starter file with this one.

Full notes archive: `Docs/claude_memory_export/` (45 detailed notes from Claude's project memory). Read the relevant note before touching that subsystem.

---

## 1. What this is
**Glowphase** is a skincare routine web app (Korean-skincare inspired). It builds a personalised, phased routine from the products the user **owns**, with a rolling real-dated calendar, safety/conflict checks, weekly + daily skin check-ins, a product library (**398 products**), and a Skin Knowledge page.

- Static site. **No backend, no bundler, no modules, no fetch.** Runs from `file://` or a local server.
- Plain HTML / CSS / JS. English + Thai (i18n).
- Owner goes by **Bow** (speaks Swedish, English, Thai). Keep replies short, clear headings, bold the key numbers.

## 1a. Where we are now (2026-11-28 — verify, don't trust)
**Live:** https://lallunia.github.io/Glowphase-Myskincarerutine/ · repo `Lallunia/Glowphase-Myskincarerutine`, HEAD `f8e9377`, live files byte-identical to `Glowphasebeta5.0_working/` (verified: `products.js` and `script.js` hashes match, every image path returns 200).
**Build:** style.css v291 · script.js v265 · products.js v59 (**398 products / 57 brands / 16 categories**, every one with curated `functionTags`, `safetyTags` and Thai fields) · translations.js v126 · ingredient-library.js v18 (**870 profiles, 32 families, 100% Thai**).

**Shipped recently — older docs don't mention these:**
- **Workbook → `products.js` exporter** (see §4 rule 7). The Excel sheet is now the only source of truth and `products.js` is generated; columns AD–AR mirror the site DB.
- **Tag vocabulary review:** 3 invented function tags dropped (`uv protection`, `gentle cleansing`, `antioxidant support` — sunscreen is already a category, "gentle" is `recovery safe`, antioxidant is `glow support`), and 2 `recovery safe` tags reverted (#393, #404) because their curated flags (fragrance / essential oils / `avoid-damaged-barrier`) contradict them.
- **Quiz V2 is LIVE** in the Routine Builder: 19 questions (`QV`, `qvRender`, `_qvResultHTML`), per-question "how do I know" and "why we ask" explainers, multi-axis profile + engine-phase result screen, `adaptV2Answers()` bridging into the legacy answer shape.
- **Header fix:** nav pills no longer collide with the logo. `.nav-logo-img` is 72px inside the 88px bar (56/48/44px on the 72/64/60px mobile bars) and `.nav-links` uses `justify-content: safe center` + `min-width: 0` so overflow can no longer render the first pill over the logo.

**Known open items (ranked by risk):**
1. *(Done 2026-11-28, shipped in `f8e9377`; routine icons in script.js v266)* **Product images are local, with grid thumbnails** — all 398 photos live in `images/products/` (386 downloaded, 0 fetch failures; the 10 files over 1 MB re-encoded to WebP, 27.1 MB → 0.6 MB, folder 34 MB) and 398 thumbnails in `images/thumbs/` (256px WebP q80, 1.1 MB). `prodEmoji(p)` now renders `thumbnailUrl` **by default**, because every icon it draws sits in a 28–72px box — grid rows, routine step icons (`renderPhase`), morning/evening phases (`renderMorningPhases`), emergency and recommendation cards, picker cards, selection chips. Only `openProductModal()` passes `prodEmoji(p, 'full')` for the full-size `imageUrl`. **Publishing must include both `images/products/` and `images/thumbs/`** with the runtime set.
2. **Quiz V2 is English-only** — no `t()` calls in `qvRender()`; all 19 questions and their explainers are hardcoded EN.
3. **Quiz axes do not feed scoring yet** — `qvProfile()` is consumed by the result screen and `adaptV2Answers()` only; `scoreProductForUser()` still reads legacy answers.
4. **`adaptV2Answers()` still stores translated labels** (`t('o_dry')` …), so the EN↔TH saved-routine bug survives the quiz rebuild; no saved-routine migration exists (`migrate` appears 0 times in script.js).
5. **No local `.git`** — only the GitHub remote clone is versioned. 131 MB sits untriaged in `to delete/`; daily product adds lapsed (last `Logs/daily_product_log` is 2026-10-12).
6. **Four plans need re-verification before anyone builds them:** `PLAN_adaptive_treatment_nights`, `PLAN_phase3_exfoliant_coherence`, `PLAN_phase_aware_barrier`, `PLAN_product_placement` — all written against script.js v236–v245 line numbers; the engine is now v264.
7. **No committed regression harness** — only `Scripts and Tools/weekly_verify.py` and `tests/checkin_test.js`. The 3,239-assertion engine harness lived in a chat session and was never saved.

## 2. Role & hard rules
You are a senior frontend developer, UX designer and skincare product strategist.
- Keep components reusable, mobile-first, responsive.
- **Preserve existing structure and never break working functionality.**
- Clean HTML/CSS/JS only.
- **Engine changes = `script.js` night-planning/scoring core: explain the plan and get Bow's explicit approval BEFORE editing.** Style-only edits: show what changes first.
- Skincare safety is the backbone. Rules decide scheduling; AI never schedules (static app, safety-critical).
- Never report a correct routine as dangerous (false alarms are worse than silence).
- Live testing: free to click/interact in the running site.

## 3. File layout (project root)
```
Glowphasebeta5.0_working/   ← ACTIVE DEV COPY (never reorganise)
  index.html
  products.js               (PRODUCT_DB — 398 products, GENERATED from the workbook — never hand-edit)
  translations.js           (const T EN+TH, let LANG, t(), tFmt())
  ingredient-scores.js      (INGREDIENT_SCORES lookup, generated)
  ingredient-library.js     (INGREDIENT_LIBRARY — 870 researched profiles, Ingredient Library page)
  skin-library.js           (33 skin profiles, generated from Research/Skin/*.md)
  skin-knowledge.js         (Skin Knowledge page, standalone, showPage hook)
  script.js                 (engine + render + app, ~6k+ lines)
  style.css
  Glowphase Hero/Navbar/Footer logo.png
  logo_masters/  start-server.command
Glowphase_github_upload/    ← deploy mirror (runtime files only)
Docs/                       ← all .md docs (ROADMAP_HANDOFF.md = single copy, here only)
Research/                   ← SKINCARE_RESEARCH.md, Ingredients/, Skin/, Ingredients Database.xlsx
Product Data/               ← live product Excel (source of truth for products)
Design Previews/            ← standalone mockups (no dependency on runtime files)
Scripts and Tools/          ← build_products_from_workbook.js, sync_github_upload.sh, python utilities, tests/
_archive/                   ← backups + junk
```

**Script load order in index.html (must stay):** `skin-library.js` → `skin-knowledge.js` → `products.js` → `translations.js` → `ingredient-scores.js` → `ingredient-library.js` → `script.js` → inline script. Classic scripts share global scope, so every data file must define its global before `script.js` runs.

**NEVER move/rename:** the runtime files above, the logos, and these 4 previews that link runtime files by relative path: `builder_redesign_preview.html`, `guide-preview.html`, `modals-showcase.html`, `my_routine_redesign_preview.html`.

**Folder rule:** new files go to the matching folder by type (docs→`Docs/`, scripts→`Scripts and Tools/`, standalone mockups→`Design Previews/`, backups→`_archive/backups/<file>/`). Don't leave loose files at a root. If unsure, ask.

## 4. Workflow rules
1. **Cache-bust:** after editing any runtime file, bump its `?v=N` in `index.html`. Browsers cache `index.html` itself — test with `index.html?cb=N` or hard-refresh.
2. **Backup before big edits** (copy to `_archive/backups/<file>/` with timestamp).
3. **Sync:** after editing runtime files run `bash "Scripts and Tools/sync_github_upload.sh"` (copies the runtime set to `Glowphase_github_upload/`, `node -c` checks, keeps `images/`). The three pack folders (project root: `Glowphase_CLOUD`, `Glowphase_HANDOVER`, `Glowphase_PUSH`) get the same runtime set copied in, their `MANIFEST.md` runtime row + a "Changes in this build" row updated, then the three zips are rebuilt. Sync does NOT publish — see rule 8 below.
4. **Syntax check:** `node --check` every JS file you touch.
5. **Verify with a real harness:** load the REAL `script.js` in a Node `vm` (never a retyped copy). Test against Bow's real exported routine, not only synthetic profiles. Assert on rendered steps, not name-anywhere-in-HTML.
6. **Thai text:** never edit `script.js`/`translations.js` via latin1 read/write — it mangles Thai. Use `\uXXXX` escapes or byte-safe replaces, then verify with `node --check` and print the decoded string.
7. **Products: the workbook is the ONLY source of truth.** Edit `Product Data/skincare_products for web_UPDATED.xlsx`, then run `node "Scripts and Tools/build_products_from_workbook.js"` (writes `products.js`) and bump `products.js?v=` in `index.html`. Never hand-edit `products.js` any more — the exporter rewrites the whole file from the sheet (columns AD–AR are the site-DB mirror of `PRODUCT_DB`). Gates: `--check` reports only and exits 1 on any blocker (missing required field, unknown category/subcategory/tag/intensity value); `--verify` compares sheet vs file without writing. Unknown *field* names are deliberately only loud warnings (`⚠`) — they never block.
   **Publishing:** `--out` regenerates, `--verify` must say `identical: all N products match on every field`, then sync + push.
8. **Publishing (`git push`):** the project folder is not a git repo; push from a throwaway clone, and **clone with `-c core.autocrlf=false`** — cloning first and setting the config afterwards makes `git add -A` rewrite line endings on untouched files (this happened in `c3d3d80` and needed `48b37ff` to undo). Copy the runtime set in, commit as `Lallunia <285929122+Lallunia@users.noreply.github.com>`, push to `Lallunia/Glowphase-Myskincarerutine` using credentials from `git credential fill` (never echo the token). Then confirm Pages serves the new `?v=` and that the downloaded file's hash equals the local one.
9. **Last known versions (verify against index.html — current 2026-11-28):** style.css v291 · script.js v265 · translations.js v126 · products.js v59 · ingredient-scores.js v25 · ingredient-library.js v18 · skin-library.js v3 · skin-knowledge.js v1.
   **Product images:** `imageUrl` = `images/products/<id>.<ext>` (full, up to 1400px) · `thumbnailUrl` = `images/thumbs/<id>.webp` (256px, the default for every small icon). Rebuild the thumbnails with `node "Scripts and Tools/localise_product_images.js" --thumbs --sharp <path to sharp>`; `--optimise` re-encodes any full-size file over 1 MB. Both read/write `Scripts and Tools/_image_localise_report.json`, and `set_product_images_in_workbook.js` writes column U = full, column V = thumb.
10. **Required runtime files — never omit:** `ingredient-library.js`, `skin-library.js` and `skin-knowledge.js` are loaded directly by `index.html` and are required, not optional extras. `ingredient-library.js` renders the Ingredient Library (870 profiles), `skin-library.js` holds the 33 skin profiles and `skin-knowledge.js` runs the Skin Knowledge page. Drop any one of them and that page 404s or renders empty. Upload the full set every time: `index.html`, `style.css`, the seven `.js` files, the 3 logos and `knowledge.md` — 13 files, nothing omitted. There is no shorter list; the old 8-file list that left these three out is obsolete.

## 5. Design system — "Aurora Ice Princess Y2K"
Canonical source: `Docs/GLOWPHASE_DESIGN_SYSTEM.md`. **Run a brand check on every UI change, unprompted** (fonts, colours, glass aesthetic).

- **Look:** glass-skin luxury — frosted glass, soft glow, chrome hairlines. Inspiration: Laneige, Rhode, Medicube, Apple Vision Pro UI. NOT medical/wellness, NOT neon, NOT childish.
- **Colours = ICE + AQUA + PEARL + CHROME, lavender as supporting accent. ZERO PINK anywhere.** Tokens in `style.css :root`: `--gp-ice #DDF4FF`, `--gp-aqua #AEEFFF`, `--gp-mint #DFFFEF`, `--gp-pearl #FAFCFF`, `--gp-rose #8EC8DB` (ice-blue, not pink), chrome `#EEEDF2/#D9D9DE/#9B96A0`, text `--gp-midnight #243142`. Prefer CSS variables over hex.
- **Lavender (~#C7B4FF) rules:** it is a STATE, not a resting colour. In repeating sets (cards, rows) resting = ice/aqua; lavender enters on hover and strengthens when selected. Fills alpha 0.09–0.38, always blended with aqua/ice, never a flat high-alpha wash on a big surface.
- **Opposing glow:** glow is the opposite family to the surface. Ice surface → lavender glow. Lavender surface (hover/selected) → ice/aqua glow.
- **Single background:** `--aurora-bg` on `body::before` (`position:fixed; inset:0; z-index:-1`). Never paint the aurora on a `.page` element.
- **Fonts:** Playfair Display (headings) + DM Sans (body/UI). Logo is a PNG, never a script font.
- **Icon:** ✦ (four-point sparkle) is the brand mark. Phase motifs: 🩵 ❄️ 💧 ✨ 🌙.
- **Buttons:** full pill (`--r-pill`) is the site-wide default. 13px rounded rectangle ONLY for modal/commit CTAs (`.gp-checkin-btn`, `.wsc-btn-submit`, `.sg-btn-*`, `.gp2b-proceed/-unlock`, `.gpg-done`, `.sb-sheet-confirm`). Primary = soft metallic gradient (lavender→ice→aqua with chrome banding baked into the gradient, no white overlay), text midnight. Tertiary = underlined deep-teal text link (`#2F6B7D`).
- **Modals:** reuse the standard modal recipe (pearl→faint lavender→real ice-blue `#B2E3FF` gradient, 26px radius, blur(28px), lavender outer glow). Never use bare `.modal` alone (looks matte).
- **Premium = restraint + crispness:** fine hairline borders, restrained glow, generous spacing. No big sheen blocks, no uniform purple halo blobs.
- **Deliberate exceptions (don't "ice-ify"):** device mode colours mirror the real Medicube Booster Pro LEDs (Booster orange, MC green, Derma Shot red, Air Shot light blue). Status green/amber/red stays warm (safety).
- **When asked "make it look like this":** find the existing selector that renders it and reuse its recipe verbatim. Don't eyeball values. "Doesn't belong" usually means scale (padding/size), not finish.
- **CSS gotcha:** `overflow-x:auto` without explicit `overflow-y` silently clips box-shadows. Add `overflow-y:visible`.

## 6. Engine model (the part that matters most)
Full detail: `Docs/ROADMAP_HANDOFF.md`, `Research/SKINCARE_RESEARCH.md`, `Docs/claude_memory_export/project_glowphase_smart_engine.md`, `..._phase_model.md`, `..._conflict_checker_redesign.md`.

**Core principle:** routines are built from the user's OWNED products. Rotate and match per night/phase. **No artificial caps** on how many products they pick.

**Phases (journey, ends at Maintenance for everyone):** P1 Barrier Repair → P2 Hydration → P3 Active Introduction (ease-in ramp, internal id `pei`) → P4 Treatment (sub-paths Clarity / Even Tone / Texture & Aging; internal `p3`) → P5 Maintenance (internal `p4`; focus barrier/glow/aging). Plus recovery mode. Internal ids differ from display numbers and saved routines persist `p3/p4/p3Focus/p4Focus` — **check the code before renaming anything.**

**Smart engine (shipped, don't regress):**
- Night plan returns an object in DAY_PLANS shape so downstream consumers are unchanged (`_gpNightPlan`).
- Cadence: P1 0 strong actives/wk · P2 0 · ease-in wk1=1, wk2+=2 · Treatment 2 (3 from wk5) · Maintenance 2.
- Two-tier slot: STRONG (exfoliant/retinoid/peel/spot-BHA) counts against the ramp; GENTLE (niacinamide/azelaic/vit C/peptides/TXA) doesn't. Recovery nights use gentlest owned base.
- **Rotation step is 2 (coprime with 7).** Shape week is **Monday-aligned**. Normalise dates to **local noon**. `_gpPrevNightWasActive` back-stop: never two strong actives in a row.
- Scoring: goal-fit normalised to 0–10 per candidate set; hard safety floor `safetyRaw > -6`; pool never empty.
- Barrier gate uses `_wscBarrierScore` (breakouts excluded), suppress at >=5.
- Step budget enforced from the user's complexity choice; drop order: mist → sheet mask → gel cream → toner pad → eye → essence.
- `_getPhaseActives` gates by sub-type: PIE/melasma → calm azelaic only; active acne → no peel. `rd.focusSubtype[focus]` is an **ARRAY**.
- Conflict checker: shelf ≠ schedule. Manual picker = abstract "what if"; Load-my-routine = "does my schedule ever put these on the same night?" Detection stays; only advice is filtered by `_confSchedulable`.
- Detection helpers are validated: `hasStrongVitaminC` (8 real LAA formulas), `hasExfoliantAcid` (47), `hasRetinoid` (22), `isBarrierSafeProduct` (293). Re-run baselines if you touch tagging.

**Check-ins:** WSC weekly (score 0–8, lower = better, history in `rd.wscHistory`), DSC daily (opens only via "Log it", never auto-pop). "Your Journey" panel sits atop WSC: stage Treating→Improving→Controlled→Maintain via `_journeyStage(rd)`. **Progression is always a SUGGESTION, never automatic.**

## 7. Product & research rules
- **Include every real product** regardless of alcohol/fragrance/EO. Never exclude on those grounds — tag honestly (`fragranceFree`, `alcoholFree`, `eoFree`) and add safety notes.
- **Never leave anything blank.** Every product renders a key-ingredient chip; every ingredient gets an individually researched score. Family/batch research cards must be verified per-ingredient; split out anything that isn't truly benign.
- `activeIngredients` uses canonical lowercase tags; extend `ACTIVE_LABELS` in script.js for genuine heroes not yet labelled.
- Verify product images properly (some DB rows were once fictional products).
- Tags: all 368 carry curated `functionTags`/`safetyTags`; `comedone-safe` 240, `oily-safe` 156. Safety scoring reads curated data only.

## 8. Known bug patterns (already hit once)
- `btn.closest('.builder-card')` fails in the builder result view (cards are `.qv-card`). Use `btn.closest('.builder-card,.qv-card')` (Bug #95).
- Date handling: UTC-midnight vs local-day mismatch → always local noon.
- `_mrrReflowOne` early-returns if `.mrr-stepwrap` exists, so use `_mrrSyncStepTicks(card)` for tick updates.
- Rapid calendar clicks could drop the steps card (`healSteps()` self-heal exists).
- `p4Focus` must be stored in `window._glowPhaseData` or `_getPhaseActives` falls back to 'aging' (safety).
- `const T` in translations.js is lexically scoped — read with `vm.runInContext('T.en.key', ctx)`.

## 9. Open work (priority order)
1. **Quiz V2 follow-through** — the quiz is LIVE (19 questions in `QV`, `qvRender`, `_qvResultHTML`; see §1a). What remains of the old Phase B: Thai translation of the 19 questions and their how/why explainers; wiring the axes into `scoreProductForUser`, phase assignment and the exfoliation caps; and switching `adaptV2Answers()` from translated labels to stable answer keys with a one-time saved-routine migration (this is the EN↔TH bug).
2. **#179 Progression engine** — concern lifecycle driven by WSC/DSC, suggest-only.
3. **#176 Multi-concern rotation in P3/P4** — big `script.js` change, needs planning + approval, respects layering rules.
4. **3b-2 serum sub-type bias** — evaluate if goal-scoring already covers it.
5. **Per-step product picker** (swap/pin/why), **#180 end-to-end verification**, regenerate 11 persona test routines, Thai translation of quiz v2, Skin Knowledge page: parse full helps/avoid detail, translate "Showing now" stat.
6. Open data question: AXIS-Y Dark Spot Correcting Glow Serum tagged `bha` but stored INCI has no acid; needs the real INCI, don't guess.

## 10. Where deeper docs live
`Docs/GLOWPHASE_DESIGN_SYSTEM.md` (sole design reference) · `Docs/ROADMAP_HANDOFF.md` · `Docs/QUIZ_ENGINE_REBUILD_PLAN.md` · `Docs/ROUTINE_ENGINE_PROFILE_AUDIT.md` · `Docs/claude_memory_export/` · `Research/SKINCARE_RESEARCH.md` · `Research/Skin/*.md` · `Research/Ingredients/*.md`.
