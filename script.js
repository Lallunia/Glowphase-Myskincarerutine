/* ═══════════════════════════════════════════════
   CATEGORY + ICON NORMALIZATION (Glowphase safety layer)
   - Detects sunscreens by name even when category is wrong
   - Provides a single source of truth for category icons
   - Guarantees no "undefined" ever renders in routine cards
═══════════════════════════════════════════════ */
const CAT_EMOJI = {
  'cleanser': '🧼',
  'cleansing balm': '🫧',
  'cleansing oil': '🫧',
  'cleansing water': '🫧',
  'toner': '💧',
  'toner pad': '🩹',
  'essence': '✨',
  'serum': '✨',
  'ampoule': '✨',
  'moisturizer': '🧴',
  'gel cream': '💦',
  'cream': '🧴',
  'sunscreen': '☀️',
  'spf': '☀️',
  'eye': '👁️',
  'eye cream': '👁️',
  'eye serum': '👁️',
  'exfoliant': '🍑',
  'peeling gel': '🍑',
  'acne': '🎯',
  'acne treatment': '🎯',
  'spot treatment': '🎯',
  'device gel': '💎',
  'oil cleanser': '🫧',
  'mist': '💦',
  'emulsion': '🥛',
  'wash-off mask': '🌿',
  'occlusive': '🛡️',
  'balm': '🛡️',
  'barrier cream': '🧴',
  'lightweight cream': '🧴',
  'rich cream': '🧴',
  'sleeping cream': '🌙',
  'lip care': '💋',
  'treatment': '🌿',
  'mask': '🌿',
  'sheet mask': '🎭',
  'sleeping mask': '🌙',
  'sleeping pack': '🌙',
  'other': '🧴'
};

// Detect a sunscreen via product name (even if category is wrong in raw data)
function isSunscreenProduct(p) {
  if (!p) return false;
  if (p.category === 'sunscreen' || p.category === 'spf') return true;
  const name = (p.name || '').toLowerCase();
  // Matches: sunscreen, sun cream, sun gel, sun stick, sun fluid, sun milk,
  // sun balm, sun lotion, sun serum, sunblock, SPF, UVMune, UV Lock, "UV" as word, tone-up sunscreen
  if (/\b(sunscreen|sunblock|spf|uvmune|uvlock)\b/i.test(name)) return true;
  if (/\bsun\s+(cream|gel|stick|fluid|milk|balm|lotion|serum)\b/i.test(name)) return true;
  if (/\buv\b/i.test(name) && /(serum|fluid|cream|lotion|gel|stick|defense|defence|protect|shield)/i.test(name)) return true;
  return false;
}

// Normalize category at read time — fixes mislabeled entries without mutating data
function normalizedCategory(p) {
  if (!p) return 'other';
  if (isSunscreenProduct(p)) return 'sunscreen';
  // Name-based overrides — catch mislabeled products before falling back to p.category
  const _n = (p.name || '').toLowerCase();
  const _sub = (p.subcategory || '').toLowerCase();
  // Toner Pad — must resolve BEFORE toner check so pads don't collapse into toner
  // Includes all pad subcategory variants: calming, hydrating, exfoliating, brightening
  if (/toner\s*pad|calming\s*pad|peeling\s*pad|daily\s*pad|hydrating\s*pad|exfoliating\s*pad|brightening\s*pad|moisturizing\s*pad|pore\s*pad|ampoule\s*pad|\bpads?\b/.test(_n) ||
      /toner\s*pad|calming\s*pad|peeling\s*pad|daily\s*pad|hydrating\s*pad|exfoliating\s*pad|brightening\s*pad|moisturizing\s*pad|pore\s*pad|ampoule\s*pad|\bpads?\b/.test(_sub)) return 'toner pad';
  // Wash-Off Mask — must resolve BEFORE sheet mask / sleeping mask
  if (/wash[\s-]*off\s*mask|rinse[\s-]*off\s*mask|clay\s*mask|mud\s*mask/.test(_n) ||
      /wash[\s-]*off\s*mask|rinse[\s-]*off\s*mask|clay\s*mask|mud\s*mask/.test(_sub) ||
      _sub === 'wash-off mask') return 'wash-off mask';
  // Sheet Mask — must resolve BEFORE treatment/mask to avoid wrong bucket
  if (/sheet\s*mask|mask\s*pack/.test(_n) || /sheet\s*mask|mask\s*pack/.test(_sub)) return 'sheet mask';
  // Lip care — NON-FACIAL product. Must resolve BEFORE sleeping mask so that
  // "Lip Sleeping Mask" cannot be slotted into a facial routine step.
  if (/\blips?\b/.test(_n) || /\blips?\b/.test(_sub) || _sub === 'lip care') return 'lip care';
  // Sleeping Mask / Sleeping Pack
  if (/sleeping\s*mask|overnight\s*mask/.test(_n) ||
      /sleeping\s*mask|overnight\s*mask/.test(_sub)) return 'sleeping mask';
  // Peeling Gel — must resolve BEFORE exfoliant so subcategory stays accurate
  if (/peeling\s*gel|peel\s*gel|gommage/.test(_n) ||
      /peeling\s*gel|peel\s*gel|gommage/.test(_sub)) return 'peeling gel';
  // Ampoule — concentrated treatment; check name and subcategory
  if (/\bampoule\b|\bampule\b/.test(_n) || /\bampoule\b|\bampule\b/.test(_sub) ||
      _sub === 'ampoule') return 'ampoule';
  // Emulsion — lightweight lotion-type moisturizer
  if (/\bemulsion\b/.test(_n) || /\bemulsion\b/.test(_sub) ||
      _sub === 'emulsion') return 'emulsion';
  // Spot Treatment — promote from subcategory to top-level category
  if (_sub === 'spot treatment' || /spot\s*treatment|blemish\s*treatment/.test(_sub)) return 'spot treatment';
  // Occlusive / Balm — sealing layer products
  if (/\bocclusive\b/.test(_n) || /\bocclusive\b/.test(_sub) ||
      _sub === 'occlusive' || _sub === 'balm') return 'occlusive';
  // Gel Cream (subcategory under moisturizer)
  if (/gel\s*cream|water\s*cream/.test(_n) ||
      /gel\s*cream|water\s*cream/.test(_sub)) return 'gel cream';
  return p.category || 'other';
}

/* ═══════════════════════════════════════════════
   GLOWPHASE PRODUCT SCHEMA v2.0
   Canonical reference for all valid categories, subcategories, and fields.
   Used by importProductDB() for validation.
═══════════════════════════════════════════════ */
const GLOWPHASE_SCHEMA = {
  // ── Top-level categories (value of p.category) ──────────────────────────
  categories: [
    'cleanser',       // face wash
    'toner',          // includes toner pads (resolved by normalizedCategory)
    'essence',
    'ampoule',        // high-concentration treatment
    'serum',
    'emulsion',       // lightweight lotion
    'moisturizer',    // cream / lotion
    'eye',            // eye cream / serum
    'sunscreen',
    'exfoliant',
    'mist',
    'treatment',      // masks, multi-step treatments
    'spot treatment', // blemish / acne spot products
    'wash-off mask',  // rinse-off masks (clay, mud, etc.)
    'occlusive',      // balms, occlusives, sealing layers
    'oil cleanser',
    'lip care',      // NON-FACIAL — excluded from face routine steps
    'other'
  ],
  // ── Subcategory values (value of p.subcategory) ──────────────────────────
  subcategories: {
    cleanser:       ['cleansing balm', 'cleansing oil', 'cleansing water', 'foam cleanser', 'gel cleanser'],
    'oil cleanser': ['cleansing balm', 'cleansing oil', 'cleansing water'],
    toner:          ['calming pad', 'hydrating pad', 'exfoliating pad', 'brightening pad', 'toner pad'],
    essence:        ['essence'],
    ampoule:        ['ampoule'],
    serum:          [],
    emulsion:       ['emulsion'],
    moisturizer:    ['gel cream', 'barrier cream', 'lightweight cream', 'rich cream', 'sleeping cream'],
    eye:            ['eye cream', 'eye serum'],
    mist:           ['hydrating mist', 'milky mist', 'barrier mist', 'glow mist', 'soothing mist', 'setting mist'],
    treatment:      ['sheet mask', 'sleeping mask'],
    'spot treatment': ['spot treatment'],
    'wash-off mask':  ['clay mask', 'mud mask'],
    occlusive:      ['balm', 'occlusive'],
    exfoliant:      ['peeling gel', 'chemical exfoliant', 'physical exfoliant'],
    sunscreen:      [],
    'lip care':     ['lip balm', 'lip mask', 'lip serum']
  },
  // ── Texture tags (stored as array on p.texture) ───────────────────────
  // Describes the physical feel / weight of the product
  textureTags: [
    'watery',         // very thin, water-like consistency
    'milky',          // opaque, lotion-like but fluid
    'gel',            // gel or jelly texture
    'lightweight',    // light feel, absorbs quickly
    'medium-weight',  // moderate thickness
    'rich',           // thick, emollient
    'occlusive',      // sealing, film-forming
    'sticky',         // tacky finish
    'fast-absorbing', // sinks in within seconds
    'makeup-friendly',// sits well under makeup without pilling
    'non-pilling'     // does not pill when layered
  ],
  // ── Finish tags (stored as array on p.finish) ────────────────────────
  // Describes how the skin looks after the product absorbs
  finishTags: [
    'glowy',          // lit-from-within radiance
    'dewy',           // moist, fresh sheen
    'matte',          // no shine
    'satin',          // soft sheen, between dewy and matte
    'glass-skin'      // ultra-smooth, reflective, poreless look
  ],
  // ── Function tags (stored as array on p.functionTags) ────────────────
  // Internal intelligence tags for scoring engine and routine logic
  functionTags: [
    'barrier support',     // helps restore/maintain skin barrier
    'calming',             // soothes irritation, redness, or sensitivity
    'redness support',     // specifically targets redness / rosacea-prone skin
    'hydration support',   // primary role is delivering/retaining moisture
    'glow support',        // brightening, radiance-boosting
    'acne-safe',           // formulated to be non-comedogenic / acne-friendly
    'pore care',           // targets pore appearance or congestion
    'overnight repair',    // designed for nighttime regeneration
    'elasticity support',  // supports collagen / skin firmness over time
    'firming',             // immediate or cumulative lifting/tightening effect
    'makeup prep',         // optimised as a base layer under makeup
    'recovery safe',       // gentle enough for compromised/post-treatment skin
    'device recovery safe' // safe to use after RF/LED/microcurrent device sessions
  ],
  // ── Retinoid intensity (stored as single string on p.retinoidIntensity) ──
  // Only set on products that contain a retinoid active. Omit entirely if no retinoid.
  // Used by scoring engine to match product strength to user tolerance.
  retinoidIntensity: [
    'beginner retinoid',  // low-strength: bakuchiol, low-% retinyl esters, HPR ≤0.1%
    'moderate retinoid',  // mid-strength: retinol 0.1–0.5%, retinal 0.05–0.1%, HPR ≤0.5%
    'advanced retinoid'   // high-strength: retinol ≥0.5%, retinal ≥0.1%, prescription tretinoin/adapalene
  ],
  // ── Exfoliation intensity (stored as single string on p.exfoliationIntensity) ──
  // Only set on products that deliver chemical or physical exfoliation. Omit if none.
  exfoliationIntensity: [
    'barrier-safe exfoliant', // PHA (gluconolactone, lactobionic), enzyme-only, very low irritation — safe in recovery phase
    'gentle exfoliant',       // low-% lactic acid (≤5%), mild mandelic, very fine physical
    'moderate exfoliant',     // AHA 5–10%, BHA ≤2%, mild glycolic, peeling gels
    'aggressive exfoliant'    // AHA >10%, high-% glycolic, TCA, strong BHA, prescription-grade
  ],
  // ── Safety tags (stored as array on p.safetyTags) ────────────────────
  // Layering and contraindication flags — support routine logic and conflict detection
  safetyTags: [
    'avoid-damaged-barrier',  // contains actives that worsen a compromised barrier
    'recovery-safe',          // safe and beneficial during barrier repair / post-procedure
    'sensitive-skin-safe',    // formulated for reactive, redness-prone, or allergy-prone skin
    'not-device-safe',        // should not be used on same day as RF/LED/microcurrent devices
    'fungal-acne-safe',       // free from fatty acids, esters, and other fungal-acne feeding ingredients
    'comedone-safe',          // no rating-2+ comedogenic ingredient in a meaningful position on the INCI list (soft signal, not a guarantee — see E-5, 2026-09-19)
    'oily-safe'               // comedone-safe AND a light/non-occlusive texture for its product type (soft signal, not a guarantee — see G-1b, 2026-09-19)
  ],
  // ── Required fields ────────────────────────────────────────────────────
  required: ['id', 'brand', 'name', 'category'],
  // ── Optional fields ────────────────────────────────────────────────────
  optional: [
    'subcategory', 'texture', 'finish', 'functionTags', 'ingredientResearchNote', 'isExfoliant', 'isFaceProduct',
    'retinoidIntensity', 'exfoliationIntensity', 'safetyTags',
    'ingredients', 'fragranceFree', 'alcoholFree', 'eoFree',
    'activeIngredients', 'description', 'descriptionTH', 'bestFor', 'bestForTH',
    'howOften', 'howOftenTH', 'doNotCombine', 'doNotCombineTH',
    'medicubeMode', 'imageUrl', 'thumbnailUrl', 'daytimeOnly', 'makeupPrep', 'sourceUrl'
  ]
};

// Classify a mist product into functional subtype for placement logic
// Returns: 'setting' | 'barrier' | 'milky' | 'soothing' | 'glow' | 'hydrating'
function mistSubtype(p) {
  if (!p || normalizedCategory(p) !== 'mist') return null;
  const _all = ((p.name||'') + ' ' + (p.subcategory||'') + ' ' + (p.description||'')).toLowerCase();
  if (/setting|fix\b|finish|fixer/.test(_all)) return 'setting';
  if (/barrier|repair|shield|protect/.test(_all)) return 'barrier';
  if (/milk|milky|cream/.test(_all)) return 'milky';
  if (/sooth|calm|cica|centella/.test(_all)) return 'soothing';
  if (/glow|radianc|brighten/.test(_all)) return 'glow';
  return 'hydrating'; // default — most mists are hydrating
}

// Pretty label for UI display — never "undefined"
function displayCategory(p) {
  return normalizedCategory(p) || 'Product';
}

// Fallback icon lookup by category string
function getCategoryIcon(category) {
  if (!category) return '🧴';
  const c = String(category).toLowerCase();
  return CAT_EMOJI[c] || '🧴';
}

// ═══════════════════════════════════════════════
//   INGREDIENT SAFETY HELPERS (Glowphase barrier protection system)
// ═══════════════════════════════════════════════

// Detect retinoids: retinol, retinal, tretinoin, adapalene
function hasRetinoid(p) {
  if (!p) return false;
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  if (ai.some(a => ['retinal','retinol','tretinoin','adapalene'].includes(a))) return true;
  const ing = (p.ingredients || '').toLowerCase();
  return /\b(retinal(?:dehyde)?|retinol|retinyl|tretinoin|adapalene|retinoic acid|hydroxypinacolone retinoate)\b/.test(ing);
}

// Detect exfoliating acids: AHA, BHA, PHA, LHA or exfoliant category
function hasExfoliantAcid(p) {
  if (!p) return false;
  // Explicit per-product opt-out: corrects barrier/moisturizer creams whose INCI contains a
  // non-functional acid (e.g. a lactic/glycolic copolymer, or trace lactic acid in a urea/NMF
  // buffer) that the keyword fallback below would otherwise mis-read as an exfoliant.
  if (p.isExfoliant === false) return false;
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  if (ai.some(a => ['aha','bha','pha','lha'].includes(a))) return true;
  if (p.category === 'exfoliant') return true;
  if (p.subcategory === 'chemical exfoliant') return true;
  // Trust the curated exfoliation tag — covers genuine PHA/enzyme exfoliants by intent, not ingredient guessing.
  if (p.exfoliationIntensity) return true;
  // Azelaic is a legitimate tag-less active in some products (routes through the treatment/active slot) — keep it.
  if (hasAzelaicAcid(p)) return true;
  // NO generic AHA/BHA ingredient-guessing. Verified across the DB (2026-07-06): every genuine AHA/BHA/PHA
  // exfoliant carries a curated tag (activeIngredients / category / subcategory / exfoliationIntensity),
  // while the raw INCI keywords only ever matched TRACE pH-buffer acids — e.g. "lactic acid" in a hydrating
  // essence / sunscreen / retinal serum, or "salicylic acid" in a cleanser — mis-flagging non-exfoliants.
  // If a future product is a real exfoliant, tag it (or set exfoliationIntensity) rather than relying on INCI.
  return false;
}

// Classify a leave-on exfoliant's primary acid type for sub-path routing: 'bha' | 'aha' | 'pha' | null.
// Trusts curated activeIngredients tags first, then INCI keywords. BHA (salicylic) wins over PHA when both
// present (e.g. an SA product with gluconolactone), since salicylic is the active exfoliant.
function _acidType(p) {
  if (!p) return null;
  if (p.isExfoliant === false) return null; // honor the per-product exfoliant opt-out
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  // Azelaic is its own active (acne + PIH + redness) — check first so it isn't mis-typed as BHA/AHA.
  if (ai.includes('azelaic') || /azelaic/.test((p.name || '').toLowerCase()) || /\bazelaic acid\b/.test((p.ingredients || '').toLowerCase())) return 'azelaic';
  if (ai.includes('bha')) return 'bha';
  if (ai.includes('aha')) return 'aha';
  if (ai.includes('pha')) return 'pha';
  const ing = (p.ingredients || '').toLowerCase();
  if (/\b(salicylic acid|capryloyl salicylic|beta hydroxy)\b/.test(ing)) return 'bha';
  if (/\b(glycolic acid|lactic acid|mandelic acid|alpha hydroxy)\b/.test(ing)) return 'aha';
  if (/\b(gluconolactone|lactobionic|poly hydroxy)\b/.test(ing)) return 'pha';
  return null;
}

// Detect PHA specifically (barrier-safe exfoliants)
function hasPHA(p) {
  if (!p) return false;
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  if (ai.includes('pha')) return true;
  const ing = (p.ingredients || '').toLowerCase();
  return /\b(gluconolactone|lactobionic|maltobionic|galactose|poly.?hydroxy)\b/.test(ing);
}

// Detect BHA / salicylic acid
function hasBHA(p) {
  if (!p) return false;
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  if (ai.includes('bha') || ai.includes('salicylic acid')) return true;
  const ing = (p.ingredients || '').toLowerCase();
  return /\b(salicylic acid|beta hydroxy|capryloyl salicylic|lha)\b/.test(ing);
}

// Detect azelaic acid
function hasAzelaicAcid(p) {
  if (!p) return false;
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  if (ai.includes('azelaic acid')) return true;
  const ing = (p.ingredients || '').toLowerCase();
  return /\bazelaic acid\b/.test(ing);
}

// Detect benzoyl peroxide
function hasBenzoylPeroxide(p) {
  if (!p) return false;
  const ing = (p.ingredients || '').toLowerCase();
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  return ai.includes('benzoyl peroxide') || /benzoyl peroxide/.test(ing);
}

// Detect strong Vitamin C (L-ascorbic acid only — MAP/SAP are gentler)
/* Derivative forms — ascorbyl-*, 3-O-ethyl ascorbic acid, ascorbate salts,
   ascorbyl glucoside/palmitate. Research/Ingredients/A03-Vitamin-C.md gives every
   one of these "Avoid: no hard conflicts (stable, gentle)" and recommends them
   specifically FOR reactive skin. Only L-ascorbic acid carries the clash:
   "if reactive, don't stack same-time with retinoids or strong AHA/BHA". */
const _VITC_DERIVATIVE = /ascorbyl|ethyl\s+ascorbic|ascorbate|glucoside|palmitate/i;

/* Split an INCI string into ordered ingredient tokens.
   ─────────────────────────────────────────────────────────────────────────────
   Shared helper for any rule that cares about INCI POSITION (order = descending
   concentration above 1%). A naive split on commas-and-periods gets this wrong
   twice, both verified against the live DB on 2026-07-25:
     · 177 products contain numeric commas — "1,2-Hexanediol", "3,000ppb" — which
       a plain comma split shreds into fake tokens, inflating every later position
     · 6 products (La Roche-Posay imports) separate with "●"/"•" instead of commas,
       so a comma split returns 1–5 tokens for a 700-character INCI and every
       ingredient lands in the top slots
   Use this instead of splitting inline. */
function _inciList(p) {
  let s = (p && p.ingredients) || '';
  if (!s) return [];
  s = s.replace(/(\d),(\d)/g, '$1 $2');            // shield numeric commas
  return s.split(/[,;|●•·]+\s*|\.\s+/)
          .map(t => t.replace(/ /g, ',').trim())
          .filter(t => t && !/^[\d\s%().-]+$/.test(t));  // drop bare numbers
}

/* Strong (conflict-carrying) vitamin C = L-ascorbic acid at an ACTIVE dose.
   ─────────────────────────────────────────────────────────────────────────────
   2026-07-25 rewrite. The old version returned true on an `activeIngredients`
   tag of 'vitamin c' OR any mention of "ascorbic acid" anywhere in the INCI.
   Measured against the live DB that flagged 38 products, of which only 5 are
   actually LAA formulas:
     · 11 hits were 3-O-Ethyl Ascorbic Acid — a gentle derivative with no conflicts
     · 16 more were plain ascorbate at INCI slot 12–56, i.e. trace antioxidant
     · results included Niacinamide 20% Treatment (ascorbate = LAST ingredient),
       Retinal 0.2% Emulsion, Lip Sleeping Mask Berry, Birch Moisturizing Cream
   This matters well beyond the Conflict Checker: 10 call sites read this, so the
   routine engine was applying day penalties, scoring deductions and emergency-
   routine "harsh" flags to plain moisturizers. Fixing it moved the barrier-safe
   pool 183 → 210 and can-conflict 82 → 55.

   Why INCI position is the right signal: INCI is ordered by descending
   concentration down to 1%. A03 puts active LAA at 10–20%, which lands in the
   first few slots — the live data agrees (real vitamin C serums sit at slot 2–5;
   trace uses start at slot 12 with a clean gap between). Below 1% the order is
   arbitrary, so a tail-end ascorbate says nothing about dose.

   Deliberately NOT fixed by editing activeIngredients tags on the ~20 mislabelled
   products: new products are added daily, so a hand-corrected tag would re-break,
   while a rule reading the INCI maintains itself. */
function hasStrongVitaminC(p) {
  if (!p) return false;
  const list = _inciList(p);
  const slot = list.findIndex(s => /\bascorbic acid\b/i.test(s) && !_VITC_DERIVATIVE.test(s));
  if (slot === -1) return false;          // derivative-only or no vitamin C at all
  if (slot < 8) return true;              // top of the INCI = treatment dose
  // Long multi-form INCIs can bury LAA even in a product genuinely sold as a
  // vitamin C treatment (e.g. capsule creams). Trust the name in that case only.
  return /vitamin\s*c\b|vita\s*c\b|ascorbic/.test((p.name || '').toLowerCase());
}

/* Dosed copper peptides = GHK-Cu / Copper Tripeptide-1 at a treatment level.
   ─────────────────────────────────────────────────────────────────────────────
   §B-1, 2026-09-20. Of the 886 `avoid` entries in Research/ingredients.json, 716
   say "no conflict" and 114 name a skin type rather than an ingredient; the
   copper-peptide cards carry the ONLY ingredient-pair conflict in that file the
   twelve hand-written rules below don't already cover — "strong acids & high-dose
   vitamin C in the SAME layer (destabilise the copper) — separate them AM/PM".
   Detected by INCI POSITION, deliberately: copper peptides are a marketing
   headline that gets sprinkled at trace level. 21 of the 368 products name one in
   their INCI, but 20 sit at slot 15–75 (numbuzin No.9 eye cream: slot 75); only
   The Ordinary Multi-Peptide + Copper Peptides 1% carries it at a dose (slot 3).
   Flagging all 21 would repeat the hasStrongVitaminC bug this file already fixed
   once (38 flagged, 5 real): a conflict that isn't real is worse than useless,
   because it pushes the user to "fix" something that isn't broken. */
const _CU_PEPTIDE = /^\s*(copper tripeptide-?\s?1|ghk-?cu|copper gluconate|tripeptide-?\s?1 copper)\b/i;
function hasDosedCopperPeptide(p) {
  if (!p) return false;
  const slot = _inciList(p).findIndex(s => _CU_PEPTIDE.test(s));
  if (slot === -1) return false;
  if (slot < 8) return true;                              // top of the INCI = treatment dose
  return /copper\s*peptide|ghk-?cu/i.test(p.name || ''); // name fallback, same shape as hasStrongVitaminC
}

// Combined: any "strong active" that requires cautious layering
function isStrongActive(p) {
  return hasRetinoid(p) || hasExfoliantAcid(p) || hasBenzoylPeroxide(p);
}

// Safe for barrier repair / recovery: no retinoids, no exfoliant acids, no BP, no strong vitC
function isBarrierSafeProduct(p) {
  if (!p) return false;
  return !hasRetinoid(p) && !hasExfoliantAcid(p) && !hasBenzoylPeroxide(p) && !hasStrongVitaminC(p);
}

// Actively supports barrier: contains ceramides, panthenol, centella, HA, etc.
function isBarrierSupportProduct(p) {
  if (!p) return false;
  const ing = (p.ingredients || '').toLowerCase();
  const ai = (p.activeIngredients || []).map(a => a.toLowerCase());
  const barrierIngredients = [
    'ceramide','panthenol','centella','madecassoside','beta-glucan','beta glucan',
    'allantoin','hyaluronic acid','sodium hyaluronate','glycerin','squalane',
    'cholesterol','oat','mugwort','heartleaf','green tea','propolis','rice',
    'cica','asiaticoside','asiatic acid','madecassic acid'
  ];
  return barrierIngredients.some(bi => ing.includes(bi)) ||
    ai.some(a => ['ceramide','panthenol','centella','ha','beta-glucan'].includes(a));
}

// ─── Rotation memory ─────────────────────────────────────────────────────────
// Tracks recently used products across sessions so selectBestForDay() can penalise
// over-used picks and encourage weekly variety. Stored in localStorage with a 7-day TTL;
// entries older than 7 days are pruned on every read.
const _GP_ROT_KEY = '_gpRot';
const _GP_ROT_TTL = 7 * 24 * 60 * 60 * 1000;
function _gpRotLoad() {
  try {
    const raw = localStorage.getItem(_GP_ROT_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    const now = Date.now();
    Object.keys(data).forEach(k => { if (now - (data[k].last || 0) > _GP_ROT_TTL) delete data[k]; });
    return data;
  } catch(e) { return {}; }
}
function _gpRotSave(rot) {
  try { localStorage.setItem(_GP_ROT_KEY, JSON.stringify(rot)); } catch(e) {}
}
// Record a product as used today — call after routine is built/rendered.
function _gpRotMarkUsed(p) {
  if (!p || !p.id) return;
  const rot = _gpRotLoad();
  const entry = rot[p.id] || { count: 0, days: [] };
  const today = Math.floor(Date.now() / 86400000);
  if (!entry.days.includes(today)) { entry.days.push(today); entry.count = (entry.count || 0) + 1; }
  entry.last = Date.now();
  rot[p.id] = entry;
  _gpRotSave(rot);
}
// Returns recency penalty: 0 (not used recently) → up to -5 (used every day this week).
function _gpRotPenalty(p, rot) {
  if (!p || !p.id || !rot) return 0;
  const entry = rot[p.id];
  if (!entry) return 0;
  const today = Math.floor(Date.now() / 86400000);
  const recentDays = (entry.days || []).filter(d => today - d < 7);
  return -Math.min(recentDays.length, 5);
}

// ── D-0: journey week index — drives weekly product variety ──────────────────
// Week 0 = the routine's first week. Anchored to phaseStartedAt||createdAt so it
// lines up with the user's own journey (and, later, the calendar). A missing/invalid
// date returns 0, so older routines behave EXACTLY as before. This is the only new
// signal D-0 introduces: selectBestForDay() adds it to the per-day pick index so the
// week's product assignments rotate one slot forward each real week — bounded to the
// already-suitable candidate tier, so safety/suitability are never affected.
// Local calendar-day number for a timestamp — normalizes away time-of-day + timezone
// so journey-week boundaries are stable no matter WHEN of day the routine was created.
function _gpDayNum(ms){ const off = new Date(ms).getTimezoneOffset()*60000; return Math.floor((ms - off)/86400000); }
// Journey week index for ANY date (whole-day based). Shared by D-0 (today) and D-1 (any date).
function _gpWeekIndexForDate(rd, whenMs){
  const anchor = rd && (rd.phaseStartedAt || rd.createdAt);
  if(!anchor) return 0;
  const t = new Date(anchor).getTime();
  if(!t || isNaN(t)) return 0;
  const days = _gpDayNum(whenMs) - _gpDayNum(t);
  return days < 0 ? 0 : Math.floor(days / 7);
}
function _gpWeekIndex(rd){ return rd ? _gpWeekIndexForDate(rd, Date.now()) : 0; }

// ─── Debug helpers ────────────────────────────────────────────────────────────
// DEV ONLY — never shown to normal users. Zero runtime cost when disabled.
//
// Enable (session):   window._gpDebug = true
// Enable (persist):   localStorage.setItem('gpDebug','1')
// Disable:            window._gpDebug = false  |  localStorage.removeItem('gpDebug')
//
// After generating a routine:
//   _gpDebugReport()       — pretty console.table grouped by day/slot
//   _gpDebugHelp()         — print all dev commands + score priority map
//   _gpResetRotation()     — wipe rotation memory (force fresh picks)
//   _gpDebugClear()        — clear _gpScoreLog without regenerating
//   window._gpScoreLog     — raw array of all scored entries
function _gpDebugOn() {
  return !!(window._gpDebug || (typeof localStorage !== 'undefined' && localStorage.getItem('gpDebug') === '1'));
}

// Phase-compatibility label for a product — used in debug output only.
function _phaseCompat(p, phaseType) {
  if (!p) return '—';
  const sTags = Array.isArray(p.safetyTags)   ? p.safetyTags   : [];
  const fTags = Array.isArray(p.functionTags) ? p.functionTags : [];
  const isRec = phaseType === 'recovery' || phaseType === 'barrier';
  if (isRec) {
    if (sTags.includes('avoid-damaged-barrier'))                                          return '⚠ avoid-recovery';
    if (sTags.includes('recovery-safe') || fTags.includes('recovery safe'))              return '✔ recovery-safe';
    if (p.retinoidIntensity === 'advanced retinoid')                                     return '⚠ too-intense (advanced retinoid)';
    if (p.exfoliationIntensity === 'aggressive exfoliant')                               return '⚠ too-intense (aggressive exfoliant)';
    if (p.exfoliationIntensity === 'barrier-safe exfoliant')                             return '✔ barrier-safe exfoliant (PHA/enzyme)';
    return 'neutral';
  }
  if (phaseType === 'device') {
    if (sTags.includes('not-device-safe'))                                               return '✘ not-device-safe';
    if (fTags.includes('device recovery safe'))                                          return '✔ device-safe';
    return 'neutral';
  }
  if (phaseType === 'active') {
    if (p.retinoidIntensity || p.exfoliationIntensity)                                  return '✔ active-phase product';
    return 'neutral';
  }
  return 'neutral';
}

// Core debug logger — called once per candidate per selectBestForDay() call.
// Writes a grouped collapsible console entry with full score breakdown.
function _gpDbg(entry) {
  if (!_gpDebugOn()) return;
  if (!window._gpScoreLog) window._gpScoreLog = [];
  window._gpScoreLog.push(entry);

  const p   = entry.product  || {};
  const bd  = entry.breakdown || {};
  const sel = entry.selected;
  const sfx = (bd.safetyScore || 0) <= -6;          // hard safety-filtered
  const icon= sel ? '✅' : sfx ? '🚫' : '⬜';
  const sgn = v => (v == null ? '—' : (v >= 0 ? '+' : '') + v);
  const css = sel
    ? 'color:#2e7d32;font-weight:bold'
    : sfx ? 'color:#c62828;font-weight:bold' : 'color:#666';

  console.groupCollapsed(
    `%c[GP] ${icon} #${p.id||'?'} ${p.brand||''} ${p.name||'?'} ` +
    `| total=${sgn(entry.score)}  user=${sgn(bd.userScore)}  phase=${sgn(bd.phaseScore)}  rot=${sgn(bd.rotPen)}`,
    css
  );

  // Reason ──────────────────────────────────────────────────────────────────
  console.log('%c→ ' + (entry.reason || ''), sel ? 'color:#2e7d32' : sfx ? 'color:#c62828' : '');

  // Score totals ────────────────────────────────────────────────────────────
  console.log('%cScores', 'font-weight:bold', {
    total: sgn(entry.score), user: sgn(bd.userScore),
    phase: sgn(bd.phaseScore), rotation: sgn(bd.rotPen),
  });

  // Phase sub-score breakdown ───────────────────────────────────────────────
  console.log('%cPhase sub-scores', 'font-weight:bold', {
    '1 safety':      sgn(bd.safetyScore),
    '2 intensity':   sgn(bd.intensityScore),
    '3 phaseBase':   sgn(bd.phaseBaseScore),
    '4 complexity':  sgn(bd.complexityPen),
    '5 dayConflict': sgn(bd.dayConflict),
    '6 dupFunc':     sgn(bd.dupFunc),
    '7 texLayer':    sgn(bd.texLayer),
  });

  // Tags ────────────────────────────────────────────────────────────────────
  const deviceSafe = !(p.safetyTags||[]).includes('not-device-safe');
  console.log('%cTags', 'font-weight:bold', {
    texture:              (p.texture        ||[]).join(', ') || '—',
    finish:               (p.finish         ||[]).join(', ') || '—',
    functionTags:         (p.functionTags   ||[]).join(', ') || '—',
    safetyTags:           (p.safetyTags     ||[]).join(', ') || '—',
    retinoidIntensity:    p.retinoidIntensity    || '—',
    exfoliationIntensity: p.exfoliationIntensity || '—',
    deviceCompatible:     deviceSafe ? '✔' : '✘ not-device-safe',
    safetyGated:          sfx ? `⚠ score=${sgn(bd.safetyScore)}` : 'ok',
  });

  // Role + phase compatibility ───────────────────────────────────────────────
  console.log('%cRole & phase', 'font-weight:bold', {
    funcRole:     bd.role      || '—',
    texWeight:    bd.texWeight || '—',
    phaseType:    bd.phaseType || '—',
    category:     bd.category  || '—',
    phaseCompat:  _phaseCompat(p, bd.phaseType || ''),
  });

  // Rotation & tier ─────────────────────────────────────────────────────────
  const tierStr = bd.inTier
    ? `yes — within top-${bd.tierGap}pt window`
    : `no  — ${sgn((entry.score||0) - (bd.topScore||0))} from top`;
  console.log('%cRotation & tier', 'font-weight:bold', {
    rotPen:      sgn(bd.rotPen),
    recentDays:  bd.recentDays || 0,
    inTier:      tierStr,
    tierGap:     bd.tierGap,
    tierRank:    `${bd.tierRank != null ? bd.tierRank + 1 : '?'} / ${bd.totalCandidates || '?'}`,
    dayIndex:    bd.dayIndex,
    varietySeed: bd.varietySeed,
  });

  console.groupEnd();
}

// ─── Dev console API ─────────────────────────────────────────────────────────
// All functions below are dev-only utilities. They are no-ops or no-output
// when debug is off, and are never referenced by the normal UI code path.

// Print a formatted scoring table grouped by day/slot.
// Call from DevTools after generating a routine with debug enabled.
// eslint-disable-next-line no-unused-vars
function _gpDebugReport() {
  const log = window._gpScoreLog || [];
  if (!log.length) {
    console.log('%c[GlowPhase Debug] No score log — generate a routine first (with window._gpDebug = true).', 'color:#c62828');
    return;
  }
  console.log(`%c[GlowPhase Debug] Score report — ${log.length} scored entries`, 'font-size:13px;font-weight:bold;color:#880e4f');

  // Group by dayIndex + phaseType + category
  const groups = {};
  log.forEach(e => {
    const bd  = e.breakdown || {};
    const key = `day=${bd.dayIndex??'?'} | phase=${bd.phaseType||'?'} | cat=${bd.category||'?'}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(e);
  });

  Object.entries(groups).forEach(([key, entries]) => {
    const sel = entries.find(e => e.selected);
    const picked = sel ? `${(sel.product||{}).brand||''} ${(sel.product||{}).name||'?'}`.trim() : 'none';
    console.groupCollapsed(`%c${key}  →  picked: ${picked}`, 'font-weight:bold;color:#1565c0');

    const sgn = v => (v == null ? '—' : (v>=0?'+':'')+v);
    const rows = entries.map(e => {
      const p  = e.product  || {};
      const bd = e.breakdown || {};
      return {
        '':                 e.selected ? '✅' : ((bd.safetyScore||0) <= -6 ? '🚫' : ''),
        'brand + name':     `${p.brand||''} ${p.name||'?'}`.trim(),
        'total':            sgn(e.score),
        'user':             sgn(bd.userScore),
        'phase':            sgn(bd.phaseScore),
        'rot':              sgn(bd.rotPen),
        'safety':           sgn(bd.safetyScore),
        'intensity':        sgn(bd.intensityScore),
        'phaseBase':        sgn(bd.phaseBaseScore),
        'complexity':       sgn(bd.complexityPen),
        'funcRole':         bd.role || '—',
        'texWeight':        bd.texWeight || '—',
        'functionTags':     (p.functionTags||[]).join(', ')||'—',
        'safetyTags':       (p.safetyTags||[]).join(', ')||'—',
        'retinoidInt':      p.retinoidIntensity    || '—',
        'exfInt':           p.exfoliationIntensity || '—',
        'phaseCompat':      _phaseCompat(p, bd.phaseType||''),
        'inTier':           bd.inTier ? '✔' : '',
        'tierRank':         bd.tierRank != null ? bd.tierRank + 1 : '—',
        'recentDays':       bd.recentDays || 0,
      };
    });
    console.table(rows);
    console.groupEnd();
  });

  // Summary footer
  const picked  = log.filter(e => e.selected).length;
  const gated   = log.filter(e => (e.breakdown||{}).safetyScore <= -6).length;
  const skipped = log.filter(e => !e.selected && !e.safetyFiltered).length;
  console.log(`%cSummary: ${picked} selected, ${gated} safety-filtered 🚫, ${skipped} scored-out ⬜`, 'color:#555');
}

// Print usage guide for the debug console API.
// eslint-disable-next-line no-unused-vars
function _gpDebugHelp() {
  console.log('%c[GlowPhase Debug API]', 'font-size:13px;font-weight:bold;color:#880e4f');
  /* eslint-disable no-console */
  console.log([
    '',
    '  ENABLE / DISABLE',
    '  ─────────────────────────────────────────────────────',
    '  window._gpDebug = true          (session only)',
    '  localStorage.setItem("gpDebug","1")   (persistent)',
    '  window._gpDebug = false         (disable session)',
    '  localStorage.removeItem("gpDebug")    (clear persist)',
    '',
    '  AFTER GENERATING A ROUTINE',
    '  ─────────────────────────────────────────────────────',
    '  _gpDebugReport()           pretty table grouped by day/slot',
    '  _gpScoreLog                raw array of all scored entries',
    '  _gpScoreLog.filter(e=>e.selected)              picked products only',
    '  _gpScoreLog.filter(e=>(e.breakdown?.safetyScore??0)<=-6)  gated products',
    '',
    '  UTILITIES',
    '  ─────────────────────────────────────────────────────',
    '  _gpResetRotation()         wipe rotation memory → force fresh picks',
    '  _gpDebugClear()            clear _gpScoreLog without re-generating',
    '',
    '  SCORE PRIORITY ORDER',
    '  ─────────────────────────────────────────────────────',
    '  1. Safety tags        _safetyTagScore        -8 to +3',
    '  2. Active intensity   _activeIntensityScore  -10 to 0',
    '  3. Concern match      scoreProductForUser    ingredient + functionTag bonuses',
    '  4. Function tags      _functionTagScore      +1 to +3 per goal match',
    '  5. Phase match        scoreProductForPhase   phase-type bonuses',
    '  6. Finish/texture     _finishTagBonus        ±1 per preference match',
    '  7. Complexity         _complexityPenalty     barrier × sens condition',
    '  8. Day context        conflict + dupRole + texOrder penalties',
    '  9. Rotation           _gpRotPenalty          0 to -5 by recency',
    '',
    '  SAFETY FLAGS (automatic score gates)',
    '  ─────────────────────────────────────────────────────',
    '  avoid-damaged-barrier → -8 in recovery/barrier phases',
    '  not-device-safe       → -8 in device phase',
    '  avoid-damaged-barrier → -4 for sensitive/weak skin in any phase',
    '',
  ].join('\n'));
  /* eslint-enable no-console */
}

// Clear the score log (does not regenerate the routine).
// eslint-disable-next-line no-unused-vars
function _gpDebugClear() {
  window._gpScoreLog = [];
  console.log('%c[GlowPhase] Score log cleared.', 'color:#555');
}

// Wipe rotation memory so the engine picks as if the user has no history.
// Useful when testing variety logic.
// eslint-disable-next-line no-unused-vars
function _gpResetRotation() {
  try {
    localStorage.removeItem(_GP_ROT_KEY);
    console.log('%c[GlowPhase] Rotation memory cleared — regenerate your routine to see fresh picks.', 'color:#555');
  } catch(e) { /* no-op */ }
}

// ─── Texture weight ───────────────────────────────────────────────────────────
// Returns a texture weight 1 (most watery) → 5 (most occlusive).
// Used to detect light-over-heavy layering violations (routine goes lightest → heaviest).
function _texWeight(p) {
  if (!p) return 3;
  // ── Tag-based: use explicit texture tags when populated ──────────────────
  const txTags = Array.isArray(p.texture) ? p.texture : [];
  if (txTags.length) {
    if (txTags.includes('occlusive'))                                    return 5;
    if (txTags.includes('rich'))                                         return 4.5;
    if (txTags.includes('sticky'))                                       return 4;
    if (txTags.includes('medium-weight'))                                return 3.5;
    if (txTags.includes('gel'))                                          return 3;
    if (txTags.includes('milky'))                                        return 2.5;
    if (txTags.includes('lightweight') || txTags.includes('fast-absorbing')) return 2;
    if (txTags.includes('watery'))                                       return 1;
  }
  // ── Heuristic fallback (for products without texture tags) ───────────────
  const tx = ((p.name || '') + ' ' + (p.description || '') + ' ' + (p.subcategory || '')).toLowerCase();
  const cat = normalizedCategory(p);
  if (/mist|spray|setting spray/.test(tx) || cat === 'mist') return 1;
  if (cat === 'toner' || cat === 'essence') return 2;
  if (/toner|essence|lotion\b/.test(tx)) return 2;
  if (cat === 'serum' || /serum|ampoule|ampule|booster/.test(tx)) return 3;
  if (/lotion|emulsion|fluid/.test(tx)) return 3;
  if (cat === 'moisturizer' || /cream|moisturizer|moisturiser/.test(tx)) return 4;
  if (/balm|butter|ointment|occlusive|\boil\b|sleeping.?mask|sleeping.?pack/.test(tx)) return 5;
  return 3;
}

// ─── Function role ────────────────────────────────────────────────────────────
// Returns the primary functional role of a product as a string.
// Centralises the role-detection logic previously duplicated inside selectBestForDay().
/* E-2 C: functionTags is populated on ZERO of the 348 catalogue products, so every
   fTags.includes(...) bonus in the phase scorer and _functionTagScore was dead code - the
   night's PURPOSE contributed almost nothing to which product got picked. Derive the tags from
   ingredients so the phase logic works now; curating real tags in the DB can follow separately
   and will simply take precedence. Memoised - this runs for every candidate on every slot.
   Deliberately NOT used by _safetyTagScore: safety scoring stays driven by curated safetyTags,
   never by inference. */
const _GP_FT_CACHE=new Map();
function _gpFunctionTags(p){
  if(!p) return [];
  if(Array.isArray(p.functionTags)&&p.functionTags.length) return p.functionTags;
  const key=p.id!=null?p.id:p;
  if(_GP_FT_CACHE.has(key)) return _GP_FT_CACHE.get(key);
  const tx=((p.ingredients||'')+' '+((p.activeIngredients||[]).join(' '))+' '+(p.description||'')).toLowerCase();
  const T=[];
  const has=(re)=>re.test(tx);
  if(has(/ceramide|cholesterol|fatty.?acid|squalane|linoleic|shea|lipid/))               T.push('barrier support');
  if(has(/centella|cica|madecassoside|madecassic|asiaticoside|panthenol|allantoin|mugwort|artemisia|heartleaf|houttuynia|beta.?glucan|oat|colloidal oatmeal/)) T.push('calming');
  if(has(/centella|madecassoside|azelaic|licorice|glycyrrhiza|green tea|camellia|mugwort/)) T.push('redness support');
  if(has(/hyaluronic|sodium hyaluronate|glycerin|polyglutamic|tremella|betaine|trehalose|beta.?glucan/)) T.push('hydration support');
  if(has(/peptide|matrixyl|palmitoyl|argireline|oligopeptide|adenosine|collagen/))       T.push('elasticity support');
  if(has(/niacinamide|vitamin.?c|ascorb|galactomyces|arbutin|tranexamic|glutathione/))   T.push('glow support');
  if(has(/adenosine|egf|growth.?factor|panthenol|ceramide|bakuchiol|pdrn/))              T.push('overnight repair');
  if(has(/salicylic|\bbha\b|zinc|clay|pore/))                                            T.push('pore care');
  if(typeof isBarrierSafeProduct==='function'&&isBarrierSafeProduct(p)&&!has(/fragrance|parfum/)) T.push('recovery safe');
  if(T.indexOf('recovery safe')!==-1&&T.indexOf('calming')!==-1)                          T.push('device recovery safe');
  if(_GP_FT_CACHE.size>1200)_GP_FT_CACHE.clear();
  _GP_FT_CACHE.set(key,T);
  return T;
}
function _funcRole(p) {
  if (!p) return 'general';
  // ── Tag-based: functionTags → unambiguous role when present ─────────────
  const fTags = Array.isArray(p.functionTags) ? p.functionTags : [];
  if (fTags.includes('barrier support'))      return 'barrier_lipid';
  if (fTags.includes('calming') || fTags.includes('redness support')) return 'calming';
  if (fTags.includes('hydration support'))    return 'deep_hydration';
  if (fTags.includes('elasticity support') || fTags.includes('firming')) return 'peptide';
  if (fTags.includes('glow support'))         return 'vitamin_c';
  if (fTags.includes('overnight repair'))     return 'renewal';
  // pore care, acne-safe, makeup prep, recovery safe, device recovery safe → ingredient fallback
  // (these are modifier tags, not primary role selectors)
  // ── Ingredient fallback (for products without relevant functionTags) ─────
  const tx = ((p.ingredients || '') + ' ' + (p.activeIngredients || []).join(' ') + ' ' + (p.description || '') + ' ' + (p.name || '')).toLowerCase();
  if (/peptide|matrixyl|palmitoyl|argireline|copper.?peptide|oligopeptide/.test(tx)) return 'peptide';
  if (/niacinamide|vitamin.?b3/.test(tx))                                             return 'niacinamide';
  if (/vitamin.?c|ascorbic|ascorbyl|magnesium.?ascorbyl/.test(tx))                  return 'vitamin_c';
  if (/ceramide|squalane|fatty.?acid|cholesterol|linoleic/.test(tx))                return 'barrier_lipid';
  if (/centella|cica|madecassoside|panthenol|beta.?glucan|mugwort|heartleaf/.test(tx)) return 'calming';
  if (/hyaluronic|sodium.?hyaluronate|polyglutamic|tremella/.test(tx))              return 'deep_hydration';
  if (/adenosine|egf|growth.?factor|bakuchiol/.test(tx))                            return 'renewal';
  if (/salicylic|bha|beta.?hydroxy/.test(tx))                                       return 'bha_exfoliant';
  if (/glycolic|lactic|mandelic|\baha\b|alpha.?hydroxy/.test(tx))                   return 'aha_exfoliant';
  if (/retinol|retinal|retinoid|tretinoin/.test(tx))                                return 'retinoid';
  return 'general';
}

// ─── Ingredient conflict penalty ──────────────────────────────────────────────
// Returns a scoring penalty when two products would create a known ingredient conflict.
// Penalises probability rather than hard-blocking (hard blocks are in renderPhase logic).
function _ingredientConflictPenalty(pA, pB) {
  if (!pA || !pB) return 0;
  const txA = ((pA.ingredients || '') + ' ' + (pA.activeIngredients || []).join(' ')).toLowerCase();
  const txB = ((pB.ingredients || '') + ' ' + (pB.activeIngredients || []).join(' ')).toLowerCase();
  let pen = 0;
  const hasVitC = tx => /l-ascorbic|ethyl ascorbic|ascorbyl/.test(tx) && !/magnesium.?ascorbyl.?phosphate/.test(tx);
  const hasNiac = tx => /niacinamide/.test(tx);
  const hasAHA  = tx => /glycolic|lactic|mandelic|\baha\b/.test(tx);
  const hasBHA  = tx => /salicylic/.test(tx);
  const hasRet  = tx => /retinol|retinal|tretinoin/.test(tx);
  // Vitamin C (pure) + niacinamide: mild, debated conflict
  if ((hasVitC(txA) && hasNiac(txB)) || (hasVitC(txB) && hasNiac(txA))) pen -= 2;
  // AHA/BHA + retinoid: pH/irritation stacking
  if ((hasAHA(txA) || hasBHA(txA)) && hasRet(txB)) pen -= 4;
  if ((hasAHA(txB) || hasBHA(txB)) && hasRet(txA)) pen -= 4;
  // Double exfoliant (AHA + BHA or same type × 2 serums)
  if ((hasAHA(txA) || hasBHA(txA)) && (hasAHA(txB) || hasBHA(txB))) pen -= 3;
  // Vitamin C + AHA/BHA: pH competition
  if (hasVitC(txA) && (hasAHA(txB) || hasBHA(txB))) pen -= 2;
  if (hasVitC(txB) && (hasAHA(txA) || hasBHA(txA))) pen -= 2;
  return pen;
}
// Aggregate ingredient conflict penalty: candidate p vs all already-selected day products.
function _dayConflictPenalty(p, alreadySelected) {
  if (!alreadySelected || !alreadySelected.length) return 0;
  return alreadySelected.reduce((sum, sel) => sum + _ingredientConflictPenalty(p, sel), 0);
}

// ─── Duplicate function penalty ───────────────────────────────────────────────
// Penalises adding a product whose primary functional role is already covered by
// another product selected for the same day. Stackable roles (general/calming/hydration)
// are exempt because layering multiple hydrating or calming products is harmless.
const _STACKABLE_ROLES = new Set(['general', 'calming', 'deep_hydration']);
function _dupFuncPenalty(p, alreadySelected) {
  if (!alreadySelected || !alreadySelected.length) return 0;
  const role = _funcRole(p);
  if (_STACKABLE_ROLES.has(role)) return 0;
  const overlaps = alreadySelected.filter(sel => _funcRole(sel) === role).length;
  if (overlaps === 0) return 0;
  return overlaps === 1 ? -2 : -4;
}

// ─── Texture layer penalty ────────────────────────────────────────────────────
// Penalises selecting a lighter product when a significantly heavier product is
// already slotted for the same day (heavier products should go on last).
function _texLayerPenalty(p, alreadySelected) {
  if (!alreadySelected || !alreadySelected.length) return 0;
  const myWeight = _texWeight(p);
  let pen = 0;
  alreadySelected.forEach(sel => {
    // If an already-selected product is 2+ weights heavier, it would wrongly precede this lighter one
    if (_texWeight(sel) - myWeight >= 2) pen -= 2;
  });
  return pen;
}

// ─── Complexity penalty ───────────────────────────────────────────────────────
// Reduces score for products that add inappropriate complexity given phase type
// and the user's skin condition — reinforces safe routine construction.
function _complexityPenalty(p, phaseType, a) {
  if (!p || !a) return 0;
  let pen = 0;
  const ing = ((p.ingredients || '') + ' ' + (p.activeIngredients || []).join(' ')).toLowerCase();
  const isRec  = phaseType === 'recovery' || phaseType === 'barrier';
  const isSens = a.sensitivity === t('o_high') || (a.skinTypes || []).some(s => s === t('o_sensitive'));
  const isWeak = a.barrierCondition === t('o_very_damaged') || a.barrierCondition === t('o_slightly');
  if (isRec) {
    // Anti-double-count: skip binary penalty when _activeIntensityScore will handle it via tag
    if (!p.exfoliationIntensity && hasExfoliantAcid(p)) pen -= 5;
    if (!p.retinoidIntensity    && hasRetinoid(p))      pen -= 5;
    if (hasStrongVitaminC(p))                           pen -= 3;
  }
  // Skip binary exfoliant/retinoid penalties for sens+weak when tags will score instead
  if (isSens && isWeak && hasStrongVitaminC(p))                                               pen -= 3;
  if ((isSens || isWeak) && /denatured alcohol|alcohol denat/.test(ing))                      pen -= 3;
  if (isSens && /\bfragrance\b|\bparfum\b/.test(ing) && !/fragrance.?free/.test(ing))        pen -= 2;
  return pen;
}

// ─── Safety tag score ─────────────────────────────────────────────────────────
// Priority 1 — safety violations dominate all other signals.
// Returns large negatives when a product is unsafe for current skin state,
// and small positives when it is explicitly safe/beneficial.
// Fragile barrier profile — broad safety predicate (shared by scoring + the Phase 3 retinal warning).
// True when the barrier is compromised or the skin is reactive/rosacea/very sensitive/red.
function _isFragileProfile(a) {
  if (!a) return false;
  const st = a.skinTypes || [];
  return a.barrierCondition === t('o_slightly') || a.barrierCondition === t('o_very_damaged')
    || a.sensitivity === t('o_high') || a.redness === t('o_high')
    || st.some(s => s === t('o_barrier') || s === t('o_reactive') || s === t('o_rosacea'));
}

function _safetyTagScore(p, phaseType, a) {
  if (!p) return 0;
  const sTags = Array.isArray(p.safetyTags) ? p.safetyTags : [];
  const fTags = Array.isArray(p.functionTags) ? p.functionTags : [];
  if (!sTags.length && !fTags.includes('device recovery safe')) return 0;
  let s = 0;
  const isRec    = phaseType === 'recovery' || phaseType === 'barrier';
  const isSens   = a && (a.sensitivity === t('o_high') || (a.skinTypes || []).some(st => st === t('o_sensitive')));
  const isWeak   = a && (a.barrierCondition === t('o_very_damaged') || a.barrierCondition === t('o_slightly'));
  const isDevice = phaseType === 'device';

  // Hard-negative: product explicitly marked as not safe for current condition
  if (isRec   && sTags.includes('avoid-damaged-barrier')) s -= 8;
  if (isDevice && sTags.includes('not-device-safe'))      s -= 8;
  if ((isSens || isWeak) && sTags.includes('avoid-damaged-barrier')) s -= 4;

  // Positive: product is explicitly safe/beneficial for current state
  if (isRec  && sTags.includes('recovery-safe'))          s += 3;
  if (isRec  && fTags.includes('device recovery safe'))   s += 2;  // lives in functionTags
  if ((isSens || isWeak) && sTags.includes('sensitive-skin-safe')) s += 2;
  if (isDevice && !sTags.includes('not-device-safe'))     s += 1;  // implicitly device-compatible

  return s;
}

// ─── Active intensity score ───────────────────────────────────────────────────
// Priority 2 — graduated penalty replacing binary hasRetinoid/hasExfoliantAcid checks.
// Only fires when p.retinoidIntensity or p.exfoliationIntensity tags are present;
// falls back to _complexityPenalty's binary checks otherwise (anti-double-count).
function _activeIntensityScore(p, phaseType, a) {
  if (!p) return 0;
  const isRec  = phaseType === 'recovery' || phaseType === 'barrier';
  // Broadened: fragile = compromised barrier OR reactive/rosacea/high-sensitivity/high-redness.
  const fragile = _isFragileProfile(a);
  let s = 0;

  // Retinoid intensity — only fires when tag is present
  if (p.retinoidIntensity) {
    if (isRec) {
      if (p.retinoidIntensity === 'advanced retinoid') s -= 10;
      else if (p.retinoidIntensity === 'moderate retinoid') s -= 7;
      else /* beginner */ s -= 4;
    } else if (fragile) {
      // Strengthened: fragile barriers should steer away from ALL retinoid strengths,
      // including beginner (was previously unpenalised). Strong down-rank, not a hard block.
      if (p.retinoidIntensity === 'advanced retinoid') s -= 10;
      else if (p.retinoidIntensity === 'moderate retinoid') s -= 7;
      else /* beginner */ s -= 4;
    }
  }

  // Exfoliation intensity — only fires when tag is present
  if (p.exfoliationIntensity) {
    if (isRec) {
      if (p.exfoliationIntensity === 'aggressive exfoliant')   s -= 10;
      else if (p.exfoliationIntensity === 'moderate exfoliant') s -= 7;
      else if (p.exfoliationIntensity === 'gentle exfoliant')   s -= 3;
      // barrier-safe exfoliant (PHA/enzyme): no penalty in recovery phase — actually beneficial
      else if (p.exfoliationIntensity === 'barrier-safe exfoliant') s += 1;
    } else if (fragile) {
      if (p.exfoliationIntensity === 'aggressive exfoliant')   s -= 6;
      else if (p.exfoliationIntensity === 'moderate exfoliant') s -= 3;
      // gentle + barrier-safe: no penalty for sensitive/weak skin
    }
  }

  return s;
}

// ─── Function tag score ───────────────────────────────────────────────────────
// Priority 3 — personalization bonus: match product function tags to user goals.
// Rewards products whose declared functions align with what the user is trying to achieve.
function _functionTagScore(p, a) {
  if (!p || !a) return 0;
  const fTags = (typeof _gpFunctionTags==='function') ? _gpFunctionTags(p) : (Array.isArray(p.functionTags)?p.functionTags:[]);
  if (!fTags.length) return 0;
  const goals     = a.goals || [];
  const skinTypes = a.skinTypes || [];
  const isSens    = a.sensitivity === t('o_high') || skinTypes.some(s => s === t('o_sensitive'));
  const isWeak    = a.barrierCondition === t('o_very_damaged') || a.barrierCondition === t('o_slightly');
  let s = 0;

  // Map user goals → relevant functionTags
  if (goals.includes(t('g_barrier')) || skinTypes.includes(t('o_barrier')) || isWeak) {
    if (fTags.includes('barrier support')) s += 3;
    if (fTags.includes('recovery safe'))   s += 2;
  }
  if (goals.includes(t('g_calm')) || isSens) {
    if (fTags.includes('calming'))         s += 3;
    if (fTags.includes('redness support')) s += 2;
  }
  if (goals.includes(t('g_hydration')) || skinTypes.includes(t('o_dehydrated'))) {
    if (fTags.includes('hydration support')) s += 2;
  }
  if (goals.includes(t('g_glow')) || goals.includes(t('g_glass'))) {
    if (fTags.includes('glow support'))    s += 2;
    if (fTags.includes('makeup prep'))     s += 1;
  }
  if (goals.includes(t('g_acne')) || skinTypes.includes(t('o_acneprone'))) {
    if (fTags.includes('acne-safe'))       s += 2;
    if (fTags.includes('pore care'))       s += 2;
  }
  if (goals.includes(t('g_elasticity'))) {
    if (fTags.includes('elasticity support')) s += 3;
    if (fTags.includes('firming'))            s += 2;
    if (fTags.includes('overnight repair'))   s += 1;
  }
  if (goals.includes(t('g_texture'))) {
    if (fTags.includes('pore care'))       s += 2;
    if (fTags.includes('glow support'))    s += 1;
  }

  return s;
}

// ─── Finish tag bonus ─────────────────────────────────────────────────────────
// Priority 5 — texture/finish preference: reward finishes that match skin type + goals.
function _finishTagBonus(p, a) {
  if (!p || !a) return 0;
  const finTags = Array.isArray(p.finish) ? p.finish : [];
  if (!finTags.length) return 0;
  const goals     = a.goals || [];
  const skinTypes = a.skinTypes || [];
  let s = 0;

  // Oily/combo/acne-prone → prefer matte/satin
  if (skinTypes.some(st => st === t('o_oily') || st === t('o_acneprone') || st === t('o_combo'))) {
    if (finTags.includes('matte'))  s += 1;
    if (finTags.includes('satin')) s += 1;
    if (finTags.includes('glowy') || finTags.includes('dewy')) s -= 1;
  }
  // Dry/mature → prefer dewy/glowy
  if (skinTypes.some(st => st === t('o_dry') || st === t('o_mature'))) {
    if (finTags.includes('dewy') || finTags.includes('glowy')) s += 1;
  }
  // Glow/glass goals → reward glowy/dewy/glass-skin
  if (goals.includes(t('g_glow')) || goals.includes(t('g_glass'))) {
    if (finTags.includes('glass-skin')) s += 2;
    if (finTags.includes('glowy'))      s += 1;
    if (finTags.includes('dewy'))       s += 1;
  }
  // Makeup prep flag + finish
  if (p.makeupPrep && finTags.includes('satin')) s += 1;

  return s;
}

// Score a product's fitness against user answers — higher = better match for their goals/skin.
// Enhanced: more granular concern matching, description bonuses, texture fit, phase goal bonuses.
function scoreProductForUser(p, a) {
  if (!p || !a) return 0;
  let score = 0;
  const goals    = a.goals || [];
  const skinTypes = a.skinTypes || [];
  const ing  = ((p.ingredients || '') + ' ' + (p.activeIngredients || []).join(' ')).toLowerCase();
  const _desc = (p.description || '').toLowerCase();

  // ── Skin concern scoring ──────────────────────────────────────────────────
  if (goals.includes(t('g_barrier')) || skinTypes.includes(t('o_barrier'))) {
    if (/ceramide|madecassoside|madecassic|centella|cica|panthenol|beta.?glucan|squalane|snail|mucin|oat/.test(ing)) score += 3;
    if (/barrier|repair|shield|strengthen/.test(_desc)) score += 1;
  }
  if (goals.includes(t('g_hydration')) || skinTypes.includes(t('o_dehydrated'))) {
    if (/hyaluronic|sodium hyaluronate|glycerin|beta.?glucan|polyglutamic|aloe/.test(ing)) score += 2;
    if (/hydrat|moisture|plump/.test(_desc)) score += 1;
  }
  if (goals.includes(t('g_calm'))) {
    if (hasCalmingIngredient(p)) score += 3;
    if (/calm|sooth|redness|sensitiv/.test(_desc)) score += 1;
  }
  if (goals.includes(t('g_pih')) || goals.includes(t('g_hyperpig'))) {
    if (/niacinamide/.test(ing))                                         score += 3;
    if (/vitamin.?c|ascorbic|arbutin|tranexamic|kojic/.test(ing))       score += 2;
    if (hasAzelaicAcid(p))                                               score += 2; // azelaic acid fades PIH + anti-inflammatory
    if (/bright|fade|dark spot|pigment/.test(_desc))                     score += 1;
  }
  if (goals.includes(t('g_acne')) || skinTypes.includes(t('o_acneprone'))) {
    if (/niacinamide/.test(ing))             score += 2;
    if (/salicylic|centella|cica/.test(ing)) score += 2;
    if (/acne|blemish|pore/.test(_desc))     score += 1;
  }
  if (goals.includes(t('g_comedones')) || skinTypes.includes(t('o_congested'))) {
    if (hasBHA(p))                                           score += 4; // BHA penetrates pore lining — best for comedones
    if (hasPHA(p))                                           score += 2; // PHA gently loosens congestion, barrier-safe
    if (hasAzelaicAcid(p))                                   score += 3; // anti-comedone + anti-inflammatory
    if (/niacinamide/.test(ing))                             score += 2; // pore-tightening, sebum regulation
    if (/salicylic|beta.?hydroxy|capryloyl/.test(ing))       score += 2; // additional BHA detection
    if (/\blha\b|capryloyl salicylic/.test(ing))             score += 2; // LHA — gentler BHA derivative
    if ((p.safetyTags || []).includes('fungal-acne-safe'))   score += 1; // safe formulation for congestion
    if (/pore|comedone|blackhead|congested|clog/.test(_desc)) score += 1;
  }
  if (goals.includes(t('g_elasticity'))) {
    if (/peptide|adenosine|egf|growth factor/.test(ing))  score += 3;
    if (/collagen|firm|lift|elasticit/.test(ing))         score += 2;
    if (/firm|lift|anti.?ag(e|ing)/.test(_desc))          score += 1;
  }
  if (goals.includes(t('g_glow')) || goals.includes(t('g_glass'))) {
    if (/niacinamide|galactomyces|vitamin.?c|ascorbic/.test(ing)) score += 2;
    if (/glow|radianc|glass|luminous/.test(_desc))                score += 1;
  }
  if (goals.includes(t('g_texture'))) {
    if (/niacinamide|pha|polyhydroxy/.test(ing)) score += 2;
    if (/texture|smooth|pore|refin/.test(_desc)) score += 1;
  }

  // ── Barrier condition safety ───────────────────────────────────────────────
  if (a.barrierCondition === t('o_very_damaged') || a.barrierCondition === t('o_slightly') || a.sensitivity === t('o_high')) {
    if (isBarrierSafeProduct(p))  score += 2;
    if (hasCalmingIngredient(p))  score += 1;
    // Anti-double-count: skip binary penalties when intensity tags will score via _activeIntensityScore
    if (!p.exfoliationIntensity && hasExfoliantAcid(p)) score -= 4;
    if (!p.retinoidIntensity    && hasRetinoid(p))      score -= 3;
    if (hasStrongVitaminC(p))     score -= 2;
  }
  if (goals.includes(t('g_barrier')) || skinTypes.includes(t('o_barrier')) || a.barrierCondition === t('o_slightly') || a.barrierCondition === t('o_very_damaged')) {
    if (isBarrierSupportProduct(p)) score += 2;
  }

  // ── Function tags + finish bonus (tag-based personalization) ──────────────
  score += _functionTagScore(p, a);
  score += _finishTagBonus(p, a);

  // ── Skin type texture match ────────────────────────────────────────────────
  const _st = skinTypes;
  if (_st.some(s => s === t('o_oily') || s === t('o_acneprone') || s === t('o_combo'))) {
    if (/gel|lightweight|light weight|oil.?free|water.?based|watery|fluid|matte/.test(_desc)) score += 2;
    if (/rich|heavy|occlusive|thick|balm|butter|ointment|intensive/.test(_desc))              score -= 1;
  }
  if (_st.some(s => s === t('o_dry'))) {
    if (/rich|cream|intensive|nourishing|barrier|occlusive|thick/.test(_desc)) score += 2;
    if (/gel|oil.?free|watery/.test(_desc))                                    score -= 1;
  }
  if (_st.some(s => s === t('o_sensitive')) || a.sensitivity === t('o_high')) {
    if (/fragrance.?free|unscented|gentle|soothing|calming/.test(_desc))                   score += 2;
    if (/fragrance|parfum/.test(ing) && !/fragrance.?free/.test(ing))                      score -= 2;
    if (/denatured alcohol|alcohol denat/.test(ing))                                        score -= 2;
  }
  if (_st.some(s => s === t('o_mature'))) {
    if (/peptide|adenosine|collagen|egf|growth factor|bakuchiol/.test(ing)) score += 2;
    if (/anti.?ag(e|ing)|firm|lift/.test(_desc))                            score += 1;
  }

  // ── Ownership bonus ────────────────────────────────────────────────────────
  // All candidates passed to selectBestForDay() are owned products; this +1 marks
  // them as "user owns" vs catalogue in debug score breakdowns.
  score += 1;

  return score;
}

// Score bonus for a product's fitness to a specific phase type and product category.
// Now accepts optional _dayContext = { alreadySelected: [] } for day-level penalties
// (ingredient conflicts, duplicate functions, texture order violations).
// phaseType: 'recovery' | 'barrier' | 'active' | 'device' | 'normal'
// category:  'toner' | 'essence' | 'serum'
function scoreProductForPhase(p, phaseType, category, a, _dayContext) {
  if (!p) return 0;
  let s = 0;
  const ing    = ((p.ingredients || '') + ' ' + (p.activeIngredients || []).join(' ')).toLowerCase();
  const already = (_dayContext && _dayContext.alreadySelected) || [];
  const fTags  = (typeof _gpFunctionTags==='function') ? _gpFunctionTags(p) : (Array.isArray(p.functionTags)?p.functionTags:[]);

  // ── Priority 1: Safety tag score (dominates — large negatives override everything) ─
  s += _safetyTagScore(p, phaseType, a);

  // ── Priority 2: Active intensity score (graduated; anti-double-counts _complexityPenalty) ─
  s += _activeIntensityScore(p, phaseType, a);

  if (phaseType === 'recovery' || phaseType === 'barrier') {
    // Recovery / barrier repair: strongly prefer calming, barrier-safe products
    if (isBarrierSafeProduct(p))    s += 3;
    if (hasCalmingIngredient(p))    s += 2;
    if (isBarrierSupportProduct(p)) s += 2;
    // functionTag bonuses for recovery phase
    if (fTags.includes('recovery safe'))          s += 3;
    if (fTags.includes('barrier support'))        s += 2;
    if (fTags.includes('calming'))                s += 2;
    if (fTags.includes('redness support'))        s += 1;
    if (fTags.includes('overnight repair'))       s += 1;
    if (fTags.includes('device recovery safe'))   s += 1;
    if (category === 'serum') {
      if (!p.daytimeOnly)           s += 1;
      if (isNightSuitableSerum(p))  s += 2;
    }
    // Binary ingredient penalties only when NO intensity tag (anti-double-count)
    if (!p.exfoliationIntensity && hasExfoliantAcid(p)) s -= 6;
    if (!p.retinoidIntensity    && hasRetinoid(p))      s -= 6;
    if (hasStrongVitaminC(p)) s -= 3;
  } else if (phaseType === 'active') {
    // Active nights: pair with calming, barrier-supporting layers
    if (hasCalmingIngredient(p))    s += 2;
    if (isBarrierSafeProduct(p))    s += 2;
    // functionTag bonuses for active phase (supporting cast)
    if (fTags.includes('calming'))              s += 2;
    if (fTags.includes('barrier support'))      s += 1;
    if (fTags.includes('hydration support'))    s += 1;
    if (category === 'serum') {
      if (!p.daytimeOnly)           s += 1;
      if (isNightSuitableSerum(p))  s += 2;
    }
    // Avoid stacking extra actives — binary penalty only when no intensity tag
    if (!p.exfoliationIntensity && hasExfoliantAcid(p)) s -= 4;
  } else if (phaseType === 'device') {
    // Device nights: hydration-boosting ingredients work best with device amplification
    if (/hyaluronic|sodium hyaluronate|glycerin|beta.?glucan|polyglutamic/.test(ing)) s += 2;
    if (hasCalmingIngredient(p))    s += 1;
    // functionTag bonuses for device phase
    if (fTags.includes('hydration support'))    s += 2;
    if (fTags.includes('device recovery safe')) s += 2;
    if (fTags.includes('calming'))              s += 1;
    if (fTags.includes('barrier support'))      s += 1;
    if (category === 'serum') {
      if (!p.daytimeOnly)           s += 1;
      if (isNightSuitableSerum(p))  s += 1;
    }
  } else {
    // Normal nights: light preference for calming and night-suitable layers
    if (hasCalmingIngredient(p))    s += 1;
    if (fTags.includes('overnight repair'))  s += 1;
    if (fTags.includes('hydration support')) s += 1;
    if (category === 'serum') {
      if (!p.daytimeOnly)           s += 1;
      if (isNightSuitableSerum(p))  s += 1;
    }
  }

  // Day-context-aware penalties (only applied when sibling products for the same day are known)
  if (already.length) {
    s += _dayConflictPenalty(p, already);
    s += _dupFuncPenalty(p, already);
    s += _texLayerPenalty(p, already);
  }
  // Complexity penalty (phase × skin condition — defers to intensity tags via anti-double-count)
  s += _complexityPenalty(p, phaseType, a);

  return s;
}

// Select the best product for a specific day with ingredient-role diversity rotation.
// — Scores each candidate by goal-fit + phase-fit + day-context penalties.
// — Rotation memory penalty discourages using the same product every night.
// — Week-seed ensures Monday's pick varies week-to-week (not just day-to-day).
// — Tier window: narrow (2 pts) for recovery/barrier/active; wider (4 pts) for normal/device.
// — Within tier, products are interleaved by functional role, shifted by varietySeed.
// — Debug: full breakdown logged to window._gpScoreLog when _gpDebug is truthy.
function selectBestForDay(candidates, a, dayIndex, phaseType, category, _dayContext) {
  if (!candidates || !candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  const rot = _gpRotLoad();
  // weekSeed changes every 7 days; varietySeed shifts role-rotation start weekly per day-slot
  const weekSeed    = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  const varietySeed = (weekSeed ^ (dayIndex * 31)) & 0xff;
  // D-0: journey week index (passed via _dayContext.weekIndex; 0 when absent → prior behavior).
  // Added to the per-day pick index so each week of the journey rotates the whole week's
  // assignments one slot forward through the suitable tier below.
  const weekIndex   = (_dayContext && _dayContext.weekIndex) || 0;

  // E-2 A: scoreProductForUser is additive across every goal bucket, so its scale grows with how
  // many goals the user picked - 4..3 for a one-goal user, 39..13 for an eleven-goal user. The tier
  // window below was a FIXED number, so being thorough in the quiz silently collapsed the rotation
  // pool to one or two products. Normalise goal-fit to a 0-10 band relative to this candidate set,
  // which makes the window mean the same thing for everyone. The phase score is deliberately left
  // RAW: on a 0-10 scale its positives now actually move the ranking, and its safety negatives
  // (down to -10) stay decisively disqualifying.
  const _raw = candidates.map(p => ({
    p,
    userRaw:    scoreProductForUser(p, a),
    phaseScore: scoreProductForPhase(p, phaseType, category, a, _dayContext),
    rotPen:     _gpRotPenalty(p, rot),
    safetyRaw:  _safetyTagScore(p, phaseType, a) + _activeIntensityScore(p, phaseType, a)
  }));
  const _maxUser = _raw.reduce((m, x) => Math.max(m, x.userRaw), 0);
  const _uNorm   = v => (_maxUser > 0 ? (v / _maxUser) * 10 : 0);
  const scored = _raw.map(x => Object.assign(x, {
    userScore: x.userRaw,
    s: _uNorm(x.userRaw) + x.phaseScore + x.rotPen
  })).sort((x, y) => y.s - x.s);

  const topScore = scored[0].s;
  // Window is now on the normalised scale. Still tighter on high-load nights than on quiet ones.
  const tierGap  = (phaseType === 'recovery' || phaseType === 'barrier' || phaseType === 'active') ? 2.5 : 4;
  // E-2 B: an explicit safety floor. Suitability decides the window; safety is never negotiable,
  // so a product the safety/intensity scorers marked down hard can never enter the pool no matter
  // how the window falls. Never return an empty pool - the best candidate always survives.
  let tier = scored.filter(x => x.s >= topScore - tierGap && x.safetyRaw > -6);
  if (!tier.length) tier = [scored[0]];

  // Role order list — varietySeed offsets the start position each week so the same role
  // does not always land on Monday. Products rotate through roles Mon → Sun.
  const _roleList = ['peptide','niacinamide','vitamin_c','barrier_lipid','calming','deep_hydration','renewal','bha_exfoliant','aha_exfoliant','retinoid','general'];
  const _roleOrder = r => { const i = _roleList.indexOf(r); return i === -1 ? _roleList.length : i; };

  const byRole = [...tier].sort((x, y) => {
    const rx = (_roleOrder(_funcRole(x.p)) + varietySeed) % (_roleList.length + 1);
    const ry = (_roleOrder(_funcRole(y.p)) + varietySeed) % (_roleList.length + 1);
    const rd = rx - ry;
    return rd !== 0 ? rd : y.s - x.s;
  });

  const pick = byRole[(dayIndex + weekIndex) % byRole.length].p;

  // Debug logging — DEV ONLY, zero cost when disabled
  if (_gpDebugOn()) {
    const _dbgAlready = (_dayContext && _dayContext.alreadySelected) || [];
    const _dbgToday   = Math.floor(Date.now() / 86400000);
    scored.forEach(({ p, s, userScore, phaseScore, rotPen }) => {
      const chosen         = p === pick;
      const inTier         = s >= topScore - tierGap;
      const tierRank       = inTier ? byRole.findIndex(x => x.p === p) : -1;
      const safetyScore    = _safetyTagScore(p, phaseType, a);
      const intensityScore = _activeIntensityScore(p, phaseType, a);
      const complexityPen  = _complexityPenalty(p, phaseType, a);
      const dayConflict    = _dbgAlready.length ? _dayConflictPenalty(p, _dbgAlready) : 0;
      const dupFunc        = _dbgAlready.length ? _dupFuncPenalty(p, _dbgAlready)     : 0;
      const texLayer       = _dbgAlready.length ? _texLayerPenalty(p, _dbgAlready)    : 0;
      const phaseBaseScore = phaseScore - safetyScore - intensityScore - complexityPen - dayConflict - dupFunc - texLayer;
      const _rotEntry      = rot[p.id];
      const recentDays     = _rotEntry ? (_rotEntry.days || []).filter(d => _dbgToday - d < 7).length : 0;
      let reason;
      if (chosen) {
        reason = `✅ selected — role=${_funcRole(p)}, tierRank=${tierRank}, dayIndex=${dayIndex}, weekIndex=${weekIndex}, varietySeed=${varietySeed}`;
      } else if (safetyScore <= -8 || intensityScore <= -8) {
        reason = `🚫 safety-filtered — safetyScore=${safetyScore}, intensityScore=${intensityScore}`;
      } else if (!inTier) {
        reason = `❌ below tier — score=${s}, top=${topScore}, gap=${tierGap}`;
      } else {
        reason = `⏭ in tier, not chosen this day — role=${_funcRole(p)}, tierRank=${tierRank}`;
      }
      _gpDbg({
        product: p,
        score: s,
        selected: chosen,
        breakdown: {
          userScore, phaseScore, rotPen,
          safetyScore, intensityScore, phaseBaseScore,
          complexityPen, dayConflict, dupFunc, texLayer,
          role: _funcRole(p), texWeight: _texWeight(p),
          phaseType, category,
          dayIndex, weekIndex, varietySeed, tierGap,
          tierRank, totalCandidates: scored.length, inTier,
          recentDays, topScore
        },
        reason
      });
    });
  }

  return pick;
}

// Calming/barrier-repair ingredient check — used for smart night serum selection.
// Only counts meaningful barrier markers; excludes common humectants (HA, glycerin, allantoin)
// so daytime glow serums with trace soothing ingredients are NOT counted as "night serums".
function hasCalmingIngredient(p){
  if(!p)return false;
  const text=((p.ingredients||'')+' '+(p.description||'')).toLowerCase();
  return /centella|cica|madecassoside|madecassic|asiaticoside|panthenol|ceramide|beta.?glucan|heartleaf|houttuynia|mugwort|propolis|squalane/.test(text);
}

// Returns false for serums whose primary purpose is daytime glow/makeup-prep
// and that lack meaningful calming/barrier benefit.
// Prevents e.g. ABC Glow Whipped Serum from appearing in barrier or treatment nights.
function isNightSuitableSerum(p){
  if(!p)return false;
  // Explicitly daytime-only products (e.g. glow/makeup-prep serums) must not
  // appear in any evening or night routine phase.
  if(p.daytimeOnly)return false;
  if(p.makeupPrep&&!hasCalmingIngredient(p))return false;
  return true;
}

// Returns true for truly heavy/occlusive moisturizers (petrolatum ointments,
// sleeping packs, thick rich-night creams) — used to prevent over-layering
// with heavy serums on barrier-phase nights.
// Lightweight lotions/gels that happen to contain trace petrolatum are excluded.
function isHeavyMoisturizer(p){
  if(!p)return false;
  // Only moisturizer-class products can be "heavy" — serums, toners, essences,
  // cleansers, and SPFs never qualify regardless of their ingredient list.
  // (Some products list "Petrolatum" under a "Formulated without:" disclaimer,
  //  which would otherwise cause a false positive on the ingredient scan.)
  const cat=normalizedCategory(p);
  if(!['moisturizer','treatment','barrier cream','sleeping mask','sleeping pack'].includes(cat))return false;
  const desc=(p.description||'').toLowerCase();
  // Exclude products whose *description* calls them lightweight / gel-cream / jelly —
  // trace petrolatum in a lightweight lotion does not make it occlusive
  if(/\b(lightweight|light lotion|light cream|gel.?cream|jelly)\b/.test(desc))return false;
  const text=(desc+' '+(p.ingredients||'').toLowerCase());
  return /\b(petrolatum|ointment|sleeping pack|sleeping mask|night pack|night balm)\b/.test(text)
      || /\bthick,?\s*(intensely|deeply|very)\b/.test(text);
}

// Returns true for ampoule-weight serums (explicitly labelled ampoules, or
// growth-factor concentrates) that would feel redundant under a heavy occlusive.
// Deliberately narrow — only products whose *name or description* lead with
// "ampoule" or "growth factor" qualify. Serums that merely contain an oil as
// one ingredient among many do NOT qualify, so lightweight serums stay visible.
function isAmpouleWeightSerum(p){
  if(!p)return false;
  const nameDesc=((p.name||'')+' '+(p.description||'')).toLowerCase();
  return /\bampoule\b/.test(nameDesc)||/\bgrowth.?factor\b/.test(nameDesc);
}

// ═══════════════════════════════════════════════
// ─── ROUTINE LOAD INDICATOR ──────────────────────────────────────────────────
// Computes a per-night "intensity score" from active signals.
// Returns { score, level, signals } where level 0=none, 2=moderate, 3=high, 4=intense.

function computeDayLoad(isRet, isAHA, isBHA, isPeel, isDev, isHighSens, isDamagedBarrier) {
  let score = 0;
  const signals = [];

  if (isRet)  { score += 3; signals.push('retinal'); }
  if (isAHA)  { score += 2; signals.push('aha'); }
  if (isBHA)  { score += 1; signals.push('bha'); }
  if (isPeel) { score += 2; signals.push('peel'); }
  if (isDev)  { score += 1; signals.push('device'); }

  // Stacking combos — increase load beyond individual scores
  if (isRet && isDev)  { score += 2; signals.push('retinal+device'); }
  if (isAHA && isDev)  { score += 1; signals.push('aha+device'); }
  if (isPeel && isDev) { score += 1; signals.push('peel+device'); }

  // Skin condition modifiers — sensitive/barrier skin feels more load from same actives
  const hasActiveNight = isRet || isAHA || isPeel;
  if (isHighSens && hasActiveNight)    { score += 1; signals.push('sensitive'); }
  if (isDamagedBarrier && hasActiveNight) { score += 1; signals.push('barrier'); }

  let level;
  if (score <= 1)      level = 0; // light — don't show strip
  else if (score <= 3) level = 2; // moderate
  else if (score <= 5) level = 3; // high
  else                 level = 4; // intense

  return { score, level, signals };
}

// Renders the load indicator strip HTML. Returns '' when level is 0 (no display).
function renderLoadStrip(isRet, isAHA, isBHA, isPeel, isDev, isHighSens, isDamagedBarrier) {
  const { level, signals } = computeDayLoad(isRet, isAHA, isBHA, isPeel, isDev, isHighSens, isDamagedBarrier);
  if (level === 0) return '';

  // Dots — 3 total; fill based on level
  const cls = `lv${level}`;
  const filled = level - 1; // lv2→1, lv3→2, lv4→3
  const dots = [1, 2, 3].map(i =>
    `<div class="load-dot${i <= filled ? ` filled ${cls}` : ''}"></div>`
  ).join('');

  // Label
  const label = level === 2 ? t('load_label_moderate')
              : level === 3 ? t('load_label_high')
              :               t('load_label_intense');

  // Message — most specific signal wins
  let msg;
  if (signals.includes('retinal+device'))   msg = t('load_msg_retinal_device');
  else if (signals.includes('barrier'))     msg = t('load_msg_barrier_active');
  else if (signals.includes('retinal'))     msg = level >= 3 ? t('load_msg_high') : t('load_msg_retinal');
  else if (signals.includes('aha') || signals.includes('peel')) msg = level >= 3 ? t('load_msg_high') : t('load_msg_aha');
  else if (signals.includes('bha'))         msg = t('load_msg_bha');
  else if (signals.includes('device'))      msg = t('load_msg_device');
  else                                      msg = t('load_msg_high');
  if (level === 4 && !signals.includes('retinal+device') && !signals.includes('barrier'))
    msg = t('load_msg_intense');

  // Optional tip — one contextual suggestion
  let tip = '';
  if (signals.includes('retinal+device'))            tip = t('load_tip_retinal_device');
  else if (signals.includes('sensitive') && (signals.includes('aha') || signals.includes('peel')))
    tip = t('load_tip_sensitive_exf');
  else if (signals.includes('barrier'))              tip = t('load_tip_barrier_active');

  return `<div class="load-strip load-lv${level}">
    <div class="load-dots">${dots}</div>
    <div class="load-content">
      <div class="load-label">${label}</div>
      <div class="load-msg">${msg}</div>
      ${tip ? `<div class="load-tip">${tip}</div>` : ''}
    </div>
  </div>`;
}

// ═══════════════════════════════════════════════

/* ─── CATEGORY PLACEHOLDER SVG ───────────────────────────────────────────
   Returns a data: URI SVG icon for the given skincare category.
   Used when p.image is absent OR fails to load — never shows broken icon.
   The SVG has a transparent background so container gradients show through. */
function _gph(cat) {
  var c = (cat || '').toLowerCase();
  var col = '#9B7080';  // warm dusty rose — visible on all container backgrounds
  var s = 'stroke="' + col + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  var icon;

  if (/toner/.test(c)) {
    // Water droplet
    icon = '<path ' + s + ' d="M12 4c0 0-5.5 6-5.5 9.5a5.5 5.5 0 0 0 11 0C17.5 10 12 4 12 4z"/>';
  } else if (/serum|ampoule|ampule|vial/.test(c)) {
    // Dropper bottle
    icon = '<rect ' + s + ' x="10" y="3" width="4" height="8" rx="2"/>'
         + '<path ' + s + ' d="M10 11q-2 2-2 4a4 4 0 0 0 8 0q0-2-2-4"/>'
         + '<line ' + s + ' x1="10" y1="6" x2="14" y2="6"/>';
  } else if (/moisturizer|cream|lotion|balm/.test(c)) {
    // Cream jar with lid
    icon = '<rect ' + s + ' x="5" y="10" width="14" height="9" rx="2"/>'
         + '<path ' + s + ' d="M7 10V8a5 5 0 0 1 10 0v2"/>'
         + '<line ' + s + ' x1="8" y1="14" x2="16" y2="14"/>';
  } else if (/sun|spf|sunscreen/.test(c)) {
    // Sun with rays
    icon = '<circle ' + s + ' cx="12" cy="12" r="4"/>'
         + '<line ' + s + ' x1="12" y1="2" x2="12" y2="5"/>'
         + '<line ' + s + ' x1="12" y1="19" x2="12" y2="22"/>'
         + '<line ' + s + ' x1="2" y1="12" x2="5" y2="12"/>'
         + '<line ' + s + ' x1="19" y1="12" x2="22" y2="12"/>'
         + '<line ' + s + ' x1="5.6" y1="5.6" x2="7.8" y2="7.8"/>'
         + '<line ' + s + ' x1="16.2" y1="16.2" x2="18.4" y2="18.4"/>'
         + '<line ' + s + ' x1="5.6" y1="18.4" x2="7.8" y2="16.2"/>'
         + '<line ' + s + ' x1="16.2" y1="7.8" x2="18.4" y2="5.6"/>';
  } else if (/eye/.test(c)) {
    // Eye outline
    icon = '<path ' + s + ' d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/>'
         + '<circle ' + s + ' cx="12" cy="12" r="2.5"/>';
  } else if (/exfoliant|aha|bha|pha|peel|peeling/.test(c)) {
    // Dot sparkle pattern
    icon = '<circle fill="' + col + '" cx="7.5" cy="7.5" r="1.5"/>'
         + '<circle fill="' + col + '" cx="16.5" cy="7.5" r="1.5"/>'
         + '<circle fill="' + col + '" cx="12" cy="12" r="2"/>'
         + '<circle fill="' + col + '" cx="7.5" cy="16.5" r="1.5"/>'
         + '<circle fill="' + col + '" cx="16.5" cy="16.5" r="1.5"/>';
  } else if (/mask|sheet/.test(c)) {
    // Face / sheet mask
    icon = '<rect ' + s + ' x="6" y="3" width="12" height="18" rx="6"/>'
         + '<circle fill="' + col + '" cx="9.5" cy="10" r="1.2"/>'
         + '<circle fill="' + col + '" cx="14.5" cy="10" r="1.2"/>'
         + '<path ' + s + ' d="M9 15q3 2 6 0"/>';
  } else if (/sleeping|sleep|overnight/.test(c)) {
    // Crescent moon
    icon = '<path ' + s + ' d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  } else if (/mist|spray/.test(c)) {
    // Spray mist
    icon = '<path ' + s + ' d="M8 4h6v8H8z" rx="1"/>'
         + '<path ' + s + ' d="M11 12v3"/>'
         + '<line ' + s + ' x1="16" y1="5" x2="18" y2="3"/>'
         + '<line ' + s + ' x1="16" y1="8" x2="19" y2="8"/>'
         + '<line ' + s + ' x1="16" y1="11" x2="18" y2="13"/>'
         + '<circle ' + s + ' cx="11" cy="17" r="2"/>';
  } else if (/cleansing oil|oil clean/.test(c)) {
    // Teardrop (oil)
    icon = '<path ' + s + ' d="M12 3c0 0-6 6.5-6 10.5a6 6 0 0 0 12 0C18 9.5 12 3 12 3z"/>'
         + '<path stroke="' + col + '" stroke-width="1" fill="none" opacity="0.45" d="M10 12.5q1.5-2 4 0"/>';
  } else if (/cleanser|foam|wash/.test(c)) {
    // Foam bubbles
    icon = '<circle ' + s + ' cx="9" cy="15" r="3"/>'
         + '<circle ' + s + ' cx="15" cy="15" r="3"/>'
         + '<circle ' + s + ' cx="12" cy="10" r="3"/>';
  } else if (/essence/.test(c)) {
    // Small round bottle
    icon = '<rect ' + s + ' x="10" y="4" width="4" height="12" rx="2"/>'
         + '<path ' + s + ' d="M9 16q-2 2-2 3h10q0-1-2-3"/>';
  } else if (/lip/.test(c)) {
    // Lips
    icon = '<path ' + s + ' d="M7 10q5-4 10 0 0 6-5 7-5-1-5-7z"/>'
         + '<path ' + s + ' d="M9 10q3 3 6 0"/>';
  } else {
    // Generic bottle (fallback)
    icon = '<path ' + s + ' d="M9 2h6l1 4H8L9 2z"/>'
         + '<rect ' + s + ' x="7" y="6" width="10" height="15" rx="2"/>'
         + '<line ' + s + ' x1="10" y1="11" x2="14" y2="11"/>'
         + '<line ' + s + ' x1="10" y1="14" x2="14" y2="14"/>';
  }

  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' + icon + '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Single safe accessor for product display icon — used everywhere
// Priority: imageUrl (from Excel) > image (legacy) > icon > SVG placeholder
function prodEmoji(p, size) {
  if (!p) return '<img src="' + _gph('other') + '" class="prod-img-fallback" alt="">';
  var cat = normalizedCategory(p);
  // Every icon this renders sits in a 28–72px box (grid rows, routine steps, picker, chips),
  // so the 256px grid thumbnail is what we want by default — it keeps the library and the
  // routine views from downloading full-size photos for postage stamps. Pass 'full' for
  // the one place that shows the photo large (the product modal).
  var imgSrc = (size === 'full')
    ? (p.imageUrl || p.image || null)
    : (p.thumbnailUrl || p.imageUrl || p.image || null);
  if (imgSrc) {
    // Real product image — lazy load, fall back to category SVG if broken
    return '<img src="' + imgSrc + '" alt="' + (p.name||'').replace(/"/g,'&quot;') + '" class="prod-img-real" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=_gph(\'' + cat + '\');this.className=\'prod-img-fallback\'">';
  }
  if (p.icon) return p.icon;  // explicit emoji icon (e.g. "🌙") — still honoured
  // No image at all — render SVG placeholder directly (never triggers broken icon)
  return '<img src="' + _gph(cat) + '" class="prod-img-fallback" alt="">';
}

'use strict';
/* ═══════════════════════════════════════════════
   TRANSLATIONS (EN / TH)
═══════════════════════════════════════════════ */
/* Translate a DAY_PLANS goal string (English canonical) into the current LANG.
   Returns the input untouched if no mapping is found. */
const _DPGOAL_MAP = {
  'Deep hydration + barrier sealing':'dpgoal_deep_hyd_barrier',
  'Device-boosted hydration':'dpgoal_device_hydration',
  'Rest + deep repair overnight':'dpgoal_rest_repair',
  'Hydration + soothing':'dpgoal_hyd_soothing',
  'Booster mode hydration infusion':'dpgoal_booster_hyd',
  'Skin reset + moisture lock':'dpgoal_reset_lock',
  'Full recovery + week prep':'dpgoal_full_recovery',
  'Hydration + spot acne control':'dpgoal_hyd_spot_acne',
  'PDRN device treatment for PIH':'dpgoal_pdrn_pih',
  'Recovery from device treatment':'dpgoal_recovery_device',
  'Glow boost + hydration':'dpgoal_glow_hyd',
  'Booster + PDRN treatment':'dpgoal_booster_pdrn',
  'Deep moisture + skin reset':'dpgoal_deep_moist_reset',
  'Gentle prep for next week':'dpgoal_gentle_prep',
  'Hydration + spot acne':'dpgoal_hyd_spot',
  'Retinal introduction — eye area only':'dpgoal_retinal_intro',
  'Recovery after retinal':'dpgoal_recovery_retinal',
  'PDRN device + optional peel':'dpgoal_pdrn_peel',
  'Second retinal night':'dpgoal_second_retinal',
  'Spot acne + glow':'dpgoal_spot_glow',
  'Full recovery night':'dpgoal_full_recovery_night',
  'Peptide + anti-aging hydration':'dpgoal_peptide_aa',
  'Retinal maintenance':'dpgoal_retinal_maint',
  'Recovery + barrier maintenance':'dpgoal_recovery_barrier',
  'Anti-aging device treatment':'dpgoal_aa_device',
  'AHA texture refinement':'dpgoal_aha_refine',
  'Collagen support recovery':'dpgoal_collagen_recovery',
  'Full moisturize + week prep':'dpgoal_full_moist',
  'Barrier protection + deep hydration':'dpgoal_barrier_hyd',
  'Booster mode — hydration infusion':'dpgoal_barrier_device',
  'Barrier banking + recovery':'dpgoal_barrier_bank',
  'Calming hydration':'dpgoal_barrier_calm',
  'Gentle radiance + moisture seal':'dpgoal_barrier_glow',
  'Clarity + spot control':'dpgoal_glow_spot',
  'PDRN device — PIH + radiance':'dpgoal_glow_device',
  'AHA texture refinement + glow':'dpgoal_glow_aha',
  'Booster + glow treatment':'dpgoal_glow_device2',
  'Radiance prep + hydration':'dpgoal_glow_radiance',
  'Leave-on BHA exfoliation':'dpgoal_clarity_bha_exf',
  'Calm + spot control':'dpgoal_calm_spot',
  'PDRN device treatment':'dpgoal_device_only',
  'Peeling gel exfoliation':'dpgoal_peel_night',
  /* E-1: the ramp generates recovery nights, so this string is now user-facing far more often */
  'Recovery + repair':'dpgoal_recovery_repair'
};
function tDayGoal(s){ const k=_DPGOAL_MAP[s]; return k?t(k):s; }
function tDayName(code){ return t('dayname_'+code) || code; }
function setLang(lang,btn){
  LANG=lang;localStorage.setItem('gp_lang',lang);
  document.querySelectorAll('.lang-btn').forEach(b=>b.classList.remove('active'));
  if(btn)btn.classList.add('active');
  applyTranslations();renderCurrentPage();
}
function applyTranslations(){
  const _dn=(typeof PRODUCT_DB!=='undefined'&&PRODUCT_DB.length)?PRODUCT_DB.length:'';
  const _db=(typeof PRODUCT_DB!=='undefined'&&PRODUCT_DB.length)?new Set(PRODUCT_DB.map(p=>p.brand)).size:'';
  const _dfmt=x=>String(x).split('{prodCount}').join(_dn).split('{brandCount}').join(_db);
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const k=el.dataset.i18n;let v=t(k);
    if(!v||v===k)return;
    v=_dfmt(v);
    if(/[<&]/.test(v))el.innerHTML=v;else el.textContent=v;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{
    const k=el.dataset.i18nPlaceholder;const v=t(k);
    if(v&&v!==k)el.placeholder=v;
  });
}
function renderCurrentPage(){
  const a=document.querySelector('.page.active');if(!a)return;
  const id=a.id.replace('page-','');
  if(id==='library')renderLibrary();
  if(id==='builder')initBuilder();
  if(id==='myroutine')renderMyRoutines();
  if(id==='conflict')renderConflictGrid();
  if(id==='ingredients')renderIngredientLibrary();
  if(id==='home'){renderHomePhaseWidget();applyTranslations();}
}

/* ═══════════════════════════════════════════════
   PRODUCT DATABASE
═══════════════════════════════════════════════ */

// ── Schema validation helper ─────────────────────────────────────────────
function _validateProductDB(data){
  if(!Array.isArray(data)) return {ok:false,errors:['Data must be an array'],warnings:[]};
  const errors=[],warnings=[];
  const validCats=new Set(GLOWPHASE_SCHEMA.categories);
  data.forEach((p,i)=>{
    const ref=`[${i}] id=${p.id||'?'} "${p.name||'?'}"`;
    GLOWPHASE_SCHEMA.required.forEach(f=>{ if(p[f]==null||p[f]==='') errors.push(`${ref}: missing required field "${f}"`); });
    if(p.category && !validCats.has(p.category)) warnings.push(`${ref}: unknown category "${p.category}" (will use normalizedCategory)`);
    if(p.id!=null && (typeof p.id!=='number'||p.id<1)) warnings.push(`${ref}: id should be a positive integer`);
    if(p.texture!=null){
      if(!Array.isArray(p.texture)) warnings.push(`${ref}: "texture" should be an array`);
      else { const validTex=new Set(GLOWPHASE_SCHEMA.textureTags); p.texture.forEach(t=>{ if(!validTex.has(t)) warnings.push(`${ref}: unknown texture tag "${t}"`); }); }
    }
    if(p.finish!=null){
      if(!Array.isArray(p.finish)) warnings.push(`${ref}: "finish" should be an array`);
      else { const validFin=new Set(GLOWPHASE_SCHEMA.finishTags); p.finish.forEach(f=>{ if(!validFin.has(f)) warnings.push(`${ref}: unknown finish tag "${f}"`); }); }
    }
    if(p.functionTags!=null){
      if(!Array.isArray(p.functionTags)) warnings.push(`${ref}: "functionTags" should be an array`);
      else { const validFn=new Set(GLOWPHASE_SCHEMA.functionTags); p.functionTags.forEach(f=>{ if(!validFn.has(f)) warnings.push(`${ref}: unknown functionTag "${f}"`); }); }
    }
    if(p.retinoidIntensity!=null){
      if(typeof p.retinoidIntensity!=='string') warnings.push(`${ref}: "retinoidIntensity" should be a string`);
      else if(!GLOWPHASE_SCHEMA.retinoidIntensity.includes(p.retinoidIntensity)) warnings.push(`${ref}: unknown retinoidIntensity "${p.retinoidIntensity}"`);
    }
    if(p.exfoliationIntensity!=null){
      if(typeof p.exfoliationIntensity!=='string') warnings.push(`${ref}: "exfoliationIntensity" should be a string`);
      else if(!GLOWPHASE_SCHEMA.exfoliationIntensity.includes(p.exfoliationIntensity)) warnings.push(`${ref}: unknown exfoliationIntensity "${p.exfoliationIntensity}"`);
    }
    if(p.safetyTags!=null){
      if(!Array.isArray(p.safetyTags)) warnings.push(`${ref}: "safetyTags" should be an array`);
      else { const validSafe=new Set(GLOWPHASE_SCHEMA.safetyTags); p.safetyTags.forEach(t=>{ if(!validSafe.has(t)) warnings.push(`${ref}: unknown safetyTag "${t}"`); }); }
    }
  });
  return {ok:errors.length===0,errors,warnings};
}

function loadProductDB(data){
  if(!Array.isArray(data)) return;
  const {ok,errors,warnings}=_validateProductDB(data);
  if(!ok){ alert('Product DB import failed:\n'+errors.slice(0,5).join('\n')+(errors.length>5?`\n…and ${errors.length-5} more`:'')); return; }
  if(warnings.length) console.warn('[Glowphase] Product DB import warnings:\n'+warnings.join('\n'));
  PRODUCT_DB=data;
  renderLibrary(); renderConflictGrid();
  document.getElementById('lib-data-notice').innerHTML=tFmt('db_custom_loaded',{n:data.length});
}
function loadProductDBFromJSON(j){ try{loadProductDB(JSON.parse(j));}catch(e){alert('Invalid JSON: '+e.message);} }

// ── Product DB export: JSON ──────────────────────────────────────────────
function exportProductDB(){
  const json=JSON.stringify(PRODUCT_DB,null,2);
  const blob=new Blob([json],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='glowphase_products.json'; a.click(); URL.revokeObjectURL(a.href);
}

// ── Product DB export: CSV ───────────────────────────────────────────────
function exportProductDBCSV(){
  const cols=['id','brand','name','category','subcategory','texture','finish','functionTags',
    'retinoidIntensity','exfoliationIntensity','safetyTags',
    'fragranceFree','alcoholFree','eoFree',
    'activeIngredients','ingredients','description','descriptionTH','bestFor','bestForTH',
    'howOften','howOftenTH','doNotCombine','doNotCombineTH',
    'medicubeMode','imageUrl','thumbnailUrl','daytimeOnly','makeupPrep','sourceUrl'];
  const esc=v=>{ if(v==null)return ''; const s=Array.isArray(v)?v.join('|'):String(v); return s.includes(',')||s.includes('"')||s.includes('\n')?`"${s.replace(/"/g,'""')}"`  :s; };
  const rows=[cols.join(','),...PRODUCT_DB.map(p=>cols.map(c=>esc(p[c])).join(','))];
  const blob=new Blob([rows.join('\n')],{type:'text/csv'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='glowphase_products.csv'; a.click(); URL.revokeObjectURL(a.href);
}

// ── Product DB import: trigger file picker ───────────────────────────────
function importProductDB(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json';
  inp.onchange=e=>{ const f=e.target.files[0]; if(!f)return; const r=new FileReader();
    r.onload=ev=>loadProductDBFromJSON(ev.target.result); r.readAsText(f); };
  inp.click();
}

window.Glowphase={
  loadProductDB,loadProductDBFromJSON,
  exportProductDB,exportProductDBCSV,importProductDB,
  get PRODUCT_DB(){return PRODUCT_DB},
  get SCHEMA(){return GLOWPHASE_SCHEMA}
};

/* ═══ FILTERS ═══ */
let activeFilters={category:[],concern:[],formula:[],active:[]};
let conflictSelected=[];
function toggleChip(btn){ const f=btn.dataset.filter,v=btn.dataset.value,arr=activeFilters[f],i=arr.indexOf(v); if(i===-1){arr.push(v);btn.classList.add('active');}else{arr.splice(i,1);btn.classList.remove('active');} renderLibrary(); }
function resetLibrary(){ activeFilters={category:[],concern:[],formula:[],active:[]}; document.querySelectorAll('.chip').forEach(c=>c.classList.remove('active')); document.getElementById('lib-search').value=''; renderLibrary(); }

/* ═══ INGREDIENT LIBRARY (§C / Learn hub track, 2026-09-19) ═══════════════
   Reuses the Product Library's proven glass accordion (.brand-group /
   .brand-header / .brand-arrow / .brand-name / .brand-count / .brand-products)
   and product-row chip classes (.prod-flag / .prod-concern / .prod-emoji-sm /
   etc) instead of writing new CSS for a second page — same ice Crystal-Chrome
   look, and avoids re-deriving the several rounds of override layers those
   classes have picked up over past design passes (safer than a partial copy).
   Data comes from ingredient-library.js (generated by
   Research/build_ingredient_library_js.py from Research/ingredients.json —
   870 profiles, 32 families, A/B/C tier). Families default COLLAPSED (unlike
   Product Library's brands, which default open) since one family alone
   ("Botanical Extracts") holds 365 of the 870 entries. */
var ingFilters={part:[]};
function toggleIngChip(btn){
  const f=btn.dataset.ingFilter,v=btn.dataset.value,arr=ingFilters[f],i=arr.indexOf(v);
  if(i===-1){arr.push(v);btn.classList.add('active');}else{arr.splice(i,1);btn.classList.remove('active');}
  renderIngredientLibrary();
}
function resetIngredientLibrary(){
  ingFilters={part:[]};
  document.querySelectorAll('#ing-tier-row .chip').forEach(c=>c.classList.remove('active'));
  const s=document.getElementById('ing-search'); if(s)s.value='';
  renderIngredientLibrary();
}
function _ingScoreClass(n){ if(n==null)return''; if(n<=3)return'safe'; if(n<=6)return'warn'; return'danger'; }
function _ingComedoClass(str){
  const n=parseInt(String(str||''),10);
  if(isNaN(n))return'';
  if(n<=1)return'safe'; if(n<=3)return'warn'; return'danger';
}
function _ingEmoji(ing){ return ing.part==='A'?'⚡':(ing.part==='B'?'✨':'🧴'); }
function _ingDisplayName(ing){
  // Grouped family entries (e.g. every "Matrixyl"-family peptide bundled into
  // one profile) carry a very long combined INCI string as their name — show
  // the readable lead-in before the em dash/parenthesis instead of the whole
  // list, so the row reads as a labelled GROUP, never as one specific ingredient.
  if(!ing.isGrouped)return ing.inci;
  const cut=ing.inci.search(/\s[—(]/);
  return cut>8?ing.inci.slice(0,cut):ing.inci;
}
function _ingUpdateHero(shownCount){
  const totalEl=document.getElementById('ing-hero-total'),famEl=document.getElementById('ing-hero-families'),shownEl=document.getElementById('ing-hero-shown');
  if(typeof INGREDIENT_LIBRARY==='undefined')return;
  if(totalEl)totalEl.textContent=INGREDIENT_LIBRARY.length;
  if(famEl)famEl.textContent=new Set(INGREDIENT_LIBRARY.map(i=>i.family)).size;
  if(shownEl)shownEl.textContent=shownCount;
}
function renderIngredientLibrary(){
  const content=document.getElementById('ingredient-library-content');
  if(!content)return;
  if(typeof INGREDIENT_LIBRARY==='undefined'){content.innerHTML='';return;}
  const q=(document.getElementById('ing-search')||{}).value||'';
  const qn=q.trim().toLowerCase();
  const parts=ingFilters.part;
  const filtered=INGREDIENT_LIBRARY.filter(ing=>{
    if(parts.length&&!parts.includes(ing.part))return false;
    if(!qn)return true;
    const hay=[ing.inci,ing.family,...(ing.synonyms||[])].join(' ').toLowerCase();
    return hay.includes(qn);
  });
  const countEl=document.getElementById('ing-count');
  if(countEl){
    countEl.style.display=(parts.length||qn)?'block':'none';
    countEl.textContent=`Showing ${filtered.length} of ${INGREDIENT_LIBRARY.length} ingredients`;
  }
  _ingUpdateHero(filtered.length);
  if(!filtered.length){content.innerHTML=`<div class="empty-lib"><div class="empty-lib-icon">🔍</div><div>${t('lib_empty')||'No ingredients match your search.'}</div></div>`;return;}
  const families={};
  filtered.forEach(ing=>{ if(!families[ing.family])families[ing.family]=[]; families[ing.family].push(ing); });
  content.innerHTML=Object.entries(families).sort((a,b)=>a[0].localeCompare(b[0])).map(([family,ings])=>{
    const rows=ings.map(ing=>{
      const s=ing.scores||{};
      const scoreChips=[
        s.acne!=null?`<span class="prod-flag ${_ingScoreClass(s.acne)}">Acne ${s.acne}</span>`:'',
        s.irritation!=null?`<span class="prod-flag ${_ingScoreClass(s.irritation)}">Irritation ${s.irritation}</span>`:'',
        s.barrier!=null?`<span class="prod-flag ${_ingScoreClass(s.barrier)}">Barrier ${s.barrier}</span>`:''
      ].filter(Boolean).join('');
      const factChips=[
        ing.comedogenic?`<span class="prod-flag ${_ingComedoClass(ing.comedogenic)}">Comedogenic ${ing.comedogenic}</span>`:'',
        ing.fungalAcneSafe==='Yes'?`<span class="prod-flag safe">Fungal-acne safe</span>`:'',
        ing.isGrouped?`<span class="prod-flag device">Ingredient group</span>`:''
      ].filter(Boolean).join('');
      const concernChips=(ing.concerns||[]).slice(0,4).map(c=>`<span class="prod-concern">${c}</span>`).join('');
      const pairsLine=(ing.pairsWith&&ing.pairsWith.length)?`<div class="device-desc" style="margin:6px 0 0">Pairs with: ${ing.pairsWith.join(', ')}</div>`:'';
      const avoidLine=(ing.avoid&&ing.avoid.length)?`<div class="device-avoid-text">⛔ Avoid: ${ing.avoid.join(', ')}</div>`:'';
      return `
      <div class="product-row" data-ing-id="${ing.id}" role="button" tabindex="0" aria-label="${_ingDisplayName(ing)}" onclick="openIngredientModal('${ing.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openIngredientModal('${ing.id}');}">
        <div class="prod-emoji-sm">${_ingEmoji(ing)}</div>
        <div class="prod-info">
          <div class="prod-name-row"><span class="prod-name-sm">${_ingDisplayName(ing)}</span><span class="prod-cat-tag">${ing.part}</span></div>
          <div class="prod-flags">${factChips}</div>
          ${concernChips?`<div class="prod-concerns">${concernChips}</div>`:''}
          ${pairsLine}${avoidLine}
        </div>
        <div class="prod-ratings-sm">${scoreChips}</div>
      </div>`;
    }).join('');
    return `<div class="brand-group"><div class="brand-header" tabindex="0" role="button" aria-expanded="false" onclick="toggleBrand(this)"><span class="brand-name">${family}</span><span class="brand-count">${ings.length} ingredient${ings.length===1?'':'s'}</span><span class="brand-arrow">▼</span></div><div class="brand-products">${rows}</div></div>`;
  }).join('');
}

/* ═══ INGREDIENT LIBRARY DETAIL MODAL (2026-09-19) ═══
   Bow: "i want to be able to click in and see more facts and details about
   the ingredients" + "i want to have detail panel to be a modal like in the
   product library." Reuses the exact same #product-modal / #modal-box
   overlay and .modal-hero / .modal-body / .modal-sec / .modal-sec-title /
   .modal-text CSS as openProductModal() below — zero new CSS needed for the
   shell. Content is the 7 researched prose fields + Sources that
   Research/parse_ingredients.py bakes into each INGREDIENT_LIBRARY row (see
   that script's PROSE_FIELDS + ingredient-library.js's own header comment).
   Bilingual lookup mirrors the exact p.descriptionTH pattern openProductModal
   already uses for products — same isThai-then-fallback shape, just generalized
   into one _ingPick() helper since there are 7 fields instead of 4. */

// Minimal markdown → HTML for the researched prose fields, which retain raw
// **bold** / [text](url) markdown straight from the source .md files (that's
// the parser's own design, not an oversight — see PROSE_FIELDS in
// Research/parse_ingredients.py). Only handles the two constructs actually
// used in that source data; this is not a general markdown parser.
function _mdLite(str){
  if(!str) return '';
  return String(str)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
}

function openIngredientModal(id){
  const ing = (typeof INGREDIENT_LIBRARY!=='undefined') ? INGREDIENT_LIBRARY.find(x=>x.id===id) : null;
  if(!ing){console.warn('Ingredient not found:',id);return;}

  const isThai = (typeof LANG !== 'undefined' && LANG === 'th');
  // Same bilingual-with-fallback shape as openProductModal's description/
  // bestFor/howOften/doNotCombine lookups, generalized across the 7 prose
  // fields: use the *TH sibling only if Thai is active AND that field has
  // actually been translated yet (Task #21/#22, in progress family-by-family
  // — see ROADMAP_HANDOFF.md) — otherwise fall back to the English original
  // rather than showing a blank section.
  const pick = (base) => (isThai && ing[base+'TH']) ? ing[base+'TH'] : (ing[base]||'');

  const whatItIs = pick('whatItIs');
  const howItWorks = pick('howItWorks');
  const typicalPct = pick('typicalPct');
  const howItsUsed = pick('howItsUsed');
  const benefits = pick('benefits');
  const weaknesses = pick('weaknesses');
  const whoShouldAvoid = pick('whoShouldAvoid');
  const sourcesText = ing.sourcesText || ''; // no TH sibling by design — citations stay in original form

  const s = ing.scores||{};
  // Score meter — moved into the hero's empty second column (2026-09-19,
  // Bow: "i want the safety score to appear in this empty space to the
  // right of the picture... i want it to be a meter line", explicitly NOT
  // the Product Library's circular Formula Score rings). Reuses
  // .fsc-hero-block's exact layout recipe (flex:1, left divider, stretch
  // to match .modal-emoji's height) via .ing-meter-block so the two hero
  // side-columns behave identically, but renders horizontal fill bars
  // instead of rings. Colors are deliberately cool (teal/steel/plum,
  // matching the mockup Bow approved as "Option B") rather than the warm
  // sage/honey/coral STATUS family in :root — see the CSS comment above
  // .ing-meter-block for why this component alone diverges from that rule.
  const meterRows = [
    {label:'Acne', val:s.acne},
    {label:'Irritation', val:s.irritation},
    {label:'Barrier', val:s.barrier}
  ].filter(r=>r.val!=null).map(r=>{
    const cls=_ingScoreClass(r.val);
    return `<div class="ing-meter-row">
      <div class="ing-meter-top"><span class="ing-meter-label">${r.label}</span><span class="ing-meter-val ${cls}">${r.val}/10</span></div>
      <div class="ing-meter-track"><div class="ing-meter-fill ${cls}" style="width:${r.val*10}%"></div></div>
    </div>`;
  }).join('');
  const ingMeterBlock = meterRows ? `<div class="ing-meter-block">
      <div class="fsc-hdr"><span class="fsc-spark">✦</span><span class="fsc-title">${t('ing_modal_scores')}</span></div>
      ${meterRows}
    </div>` : '';
  const factChips = [
    ing.comedogenic?`<span class="modal-tag warn-t">Comedogenic ${ing.comedogenic}</span>`:'',
    ing.fungalAcneSafe==='Yes'?`<span class="modal-tag ff">Fungal-acne safe</span>`:'',
    ing.isGrouped?`<span class="modal-tag cat">${t('ing_modal_group')}</span>`:''
  ].filter(Boolean).join('');

  const partLabel = (typeof INGREDIENT_LIBRARY_PART_LABELS!=='undefined' && INGREDIENT_LIBRARY_PART_LABELS[ing.part]) || ing.part;
  const synonymsLine = (ing.synonyms&&ing.synonyms.length) ? `<div class="modal-text" style="margin-top:8px;font-size:0.72rem;color:var(--m-ink-3)">${t('ing_modal_also')} ${ing.synonyms.join(', ')}</div>` : '';

  const prose = (labelKey, val) => val ? `<div class="modal-sec"><div class="modal-sec-title">${t(labelKey)}</div><div class="modal-text">${_mdLite(val)}</div></div>` : '';
  const chipSec = (labelKey, chipClass, arr) => (arr&&arr.length) ? `<div class="modal-sec"><div class="modal-sec-title">${t(labelKey)}</div><div class="${chipClass==='concern'?'modal-concern-row':'modal-active-row'}">${arr.map(x=>`<span class="${chipClass==='concern'?'modal-concern-chip':'modal-active-chip'}">${x}</span>`).join('')}</div></div>` : '';

  const modalHTML = `
    <div class="modal-hero">
      <button class="modal-close" onclick="closeModal()" aria-label="Close">✕</button>
      <div class="modal-hero-title">
        <div class="modal-brand-sm"><span class="modal-brand-star">✦</span>${ing.family||''}</div>
        <div class="modal-name-row">
          <div class="modal-name-lg">${_ingDisplayName(ing)}</div>
          <div class="modal-tag-row">
            <span class="modal-tag cat">${partLabel}</span>
            ${factChips}
          </div>
        </div>
        ${synonymsLine}
      </div>
      <div class="modal-hero-cols">
        <div class="modal-emoji">${_ingEmoji(ing)}</div>
        ${ingMeterBlock}
      </div>
    </div>
    <div class="modal-body">
      ${prose('ing_modal_what_it_is',whatItIs)}
      ${prose('ing_modal_how_it_works',howItWorks)}
      ${prose('ing_modal_typical_pct',typicalPct)}
      ${prose('ing_modal_how_used',howItsUsed)}
      ${prose('ing_modal_benefits',benefits)}
      ${prose('ing_modal_weaknesses',weaknesses)}
      ${prose('ing_modal_who_avoid',whoShouldAvoid)}

      ${chipSec('ing_modal_concerns','active',ing.concerns)}
      ${chipSec('ing_modal_pairs','active',ing.pairsWith)}
      ${chipSec('ing_modal_avoid','concern',ing.avoid)}

      ${sourcesText?`<div class="modal-sec"><div class="modal-sec-title">${t('ing_modal_sources')}</div><div class="modal-text" style="font-size:0.72rem;color:var(--m-ink-3)">${_mdLite(sourcesText)}</div></div>`:''}

      <div style="text-align:center;padding-top:8px"><button class="btn btn-rose" onclick="closeModal()">${t('modal_close')}</button></div>
    </div>`;

  try {
    const box = document.getElementById('modal-box');
    if(!box){console.warn('modal-box element missing');return;}
    box.innerHTML = modalHTML;
    const modal = document.getElementById('product-modal');
    if(modal){
      modal.classList.add('open');
      modal.scrollTop = 0;
      const inner = modal.querySelector('.modal');
      if(inner) inner.scrollTop = 0;
    }
  } catch(err) {
    console.error('Ingredient modal render error:',err);
  }
}

/* ═══ LIBRARY HERO PANEL (§A-1 redesign, 2026-07-19) ═══
   Stat tiles + the Formula/Active "refine" disclosure. Kept as small,
   independent functions so the redesign doesn't entangle with the core
   filter/render logic above. */
function _libUpdateHero(shownCount){
  const totalEl=document.getElementById('lib-hero-total'),brandsEl=document.getElementById('lib-hero-brands'),shownEl=document.getElementById('lib-hero-shown'),badge=document.getElementById('lib-refine-badge');
  if(totalEl)totalEl.textContent=PRODUCT_DB.length;
  if(brandsEl)brandsEl.textContent=new Set(PRODUCT_DB.map(p=>p.brand)).size;
  if(shownEl)shownEl.textContent=shownCount;
  if(badge){
    const n=activeFilters.formula.length+activeFilters.active.length;
    badge.style.display=n?'inline-block':'none';
    badge.textContent=n;
  }
}
function toggleLibRefine(){
  const toggle=document.getElementById('lib-refine-toggle'),panel=document.getElementById('lib-refine-panel');
  if(!toggle||!panel)return;
  const open=toggle.classList.toggle('open');
  panel.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',open?'true':'false');
}

/* ═══ LIBRARY RENDER ═══ */
function filterProducts(){
  const q=(document.getElementById('lib-search')||{}).value||''; const ql=q.toLowerCase();
  return PRODUCT_DB.filter(p=>{
    if(activeFilters.category.length){const catMatch=activeFilters.category.some(f=>normalizedCategory(p)===f);if(!catMatch)return false;}
    if(activeFilters.concern.length&&!activeFilters.concern.some(c=>prodConcernTags(p).includes(c)))return false;
    if(activeFilters.formula.length){ for(const f of activeFilters.formula){ if(f==='fragrance-free'&&!p.fragranceFree)return false; if(f==='alcohol-free'&&!p.alcoholFree)return false; if(f==='eo-free'&&!p.eoFree)return false; } }
    if(activeFilters.active.length&&!activeFilters.active.some(a=>p.activeIngredients&&p.activeIngredients.includes(a)))return false;
    if(ql){ const s=[p.brand,p.name,p.category,...(p.concerns||[]),...(p.keyIngredients||[]),...(p.activeIngredients||[]),...(p.formula||[])].join(' ').toLowerCase(); if(!s.includes(ql))return false; }
    return true;
  });
}
/* ═══ INGREDIENT INTELLIGENCE — derived from actual data ═══ */
const ACTIVE_LABELS = {
  'hyaluronic acid':'💧 Hyaluronic Acid','niacinamide':'✨ Niacinamide','ceramides':'🛡 Ceramides',
  'centella':'🌿 Centella','retinol':'🕰 Retinol','vitamin c':'🍊 Vitamin C',
  'peptides':'💪 Peptides','pdrn':'🧬 PDRN','azelaic acid':'🎯 Azelaic Acid',
  'bha':'🔬 BHA','aha':'🔬 AHA','pha':'🔬 PHA','arbutin':'🌓 Arbutin','tranexamic acid':'🎨 Tranexamic Acid','retinal':'🕰 Retinal','panthenol':'💦 Panthenol',
  'bakuchiol':'🌱 Bakuchiol','collagen':'🧵 Collagen','beta-glucan':'🌾 Beta-Glucan','glutathione':'🤍 Glutathione',
  'galactomyces':'🍶 Galactomyces','ectoin':'🌊 Ectoin','green tea':'🍵 Green Tea','tea tree':'🌿 Tea Tree',
  'licorice':'🍯 Licorice','kojic acid':'🟡 Kojic Acid','squalane':'🫧 Squalane','oat extract':'🌰 Oat',
  'houttuynia':'🍃 Heartleaf','coenzyme q10':'⚡ Coenzyme Q10','vitamin e':'🥜 Vitamin E','turmeric':'🟠 Turmeric',
  'guaiazulene':'🔵 Azulene','calamine':'🌸 Calamine',
  'rice':'🍚 Rice','honey':'🐝 Honey','cucumber':'🥒 Cucumber','soy':'🫘 Soy','aloe':'🌵 Aloe',
  'papaya':'🍈 Papaya','astragalus':'🪴 Astragalus','sea water':'🧂 Sea Water','zinc':'🩹 Zinc',
  'petrolatum':'🧴 Petrolatum','glycerin':'💧 Glycerin','octisalate':'☀️ UV Filter','octinoxate':'☀️ UV Filter'
};
function prodActiveTags(p){
  return (p.activeIngredients||[]).filter(a=>ACTIVE_LABELS[a]).map(a=>ACTIVE_LABELS[a]);
}
function prodConcernTags(p){
  // Derive concern tags from bestFor text
  const txt = (p.bestFor||'').toLowerCase();
  const tags = [];
  if(/sensitive|reactive/.test(txt)) tags.push('Sensitive');
  if(/acne|breakout|blemish/.test(txt)) tags.push('Acne-Prone');
  if(/mature|aging|fine line|wrinkle/.test(txt)) tags.push('Mature');
  if(/dry|dehydrat/.test(txt)) tags.push('Dry');
  if(/oily|combination/.test(txt)) tags.push('Oily');
  if(/barrier|eczema|atopic|compromised|damaged/.test(txt)) tags.push('Barrier');
  if(/redness|rosacea|inflamed/.test(txt)) tags.push('Redness');
  if(/hyperpig|dark spot|pih|post.?acne mark|dull/.test(txt)) tags.push('Brightening');
  return tags;
}
function renderLibrary(){
  const filtered=filterProducts(),countEl=document.getElementById('lib-count'),content=document.getElementById('library-content');
  if(countEl)countEl.textContent=tFmt('lib_count',{shown:filtered.length,total:PRODUCT_DB.length});
  _libUpdateHero(filtered.length);
  if(!content)return;
  if(!filtered.length){content.innerHTML=`<div class="empty-lib"><div class="empty-lib-icon">🔍</div><div>${t('lib_empty')}</div></div>`;return;}
  const brands={};filtered.forEach(p=>{if(!brands[p.brand])brands[p.brand]=[];brands[p.brand].push(p);});
  content.innerHTML=Object.entries(brands).map(([brand,prods])=>{
    const prodHTML=prods.map(p=>{
      const actives=prodActiveTags(p).slice(0,3);
      // Consolidated, verified-only suitability tags, grounded entirely in
      // the real ingredient database (same source as the Formula Score
      // rings — see prodDbSuitability). Replaces the old loose bestFor-text
      // concern tags, which could show unverified/conflicting claims next
      // to these grounded ones. No grading: a product either genuinely
      // qualifies or the tag doesn't show. Oily intentionally excluded —
      // no texture/comedogenicity data exists yet to ground it.
      // (2026-07-15, expanded 2026-07-19)
      const suit=prodDbSuitability(p);
      const suitTags=[
        suit.sensitiveSafe?t('label_sensitive'):null,
        suit.barrierSafe?t('label_barrier'):null,
        suit.agingSupport?t('label_aging'):null,
        suit.acneActiveSupport?t('label_acne'):null,
        suit.brighteningSupport?t('label_brightening'):null,
        suit.drySupport?t('label_dry'):null,
        suit.rednessSupport?t('label_redness'):null
      ].filter(Boolean);
      return `
      <div class="product-row" data-product-id="${p.id}" role="button" tabindex="0" aria-label="View details for ${p.brand} ${p.name}">
        <div class="prod-emoji-sm">${prodEmoji(p)}</div>
        <div class="prod-info">
          <div class="prod-name-row"><span class="prod-name-sm">${p.name}</span><span class="prod-cat-tag">${displayCategory(p)}</span></div>
          <div class="prod-flags">
            ${p.fragranceFree?`<span class="prod-flag safe">${t('flag_fragrance_free')}</span>`:`<span class="prod-flag danger">${t('flag_has_fragrance')}</span>`}
            ${p.alcoholFree?'':`<span class="prod-flag warn">${t('flag_has_alcohol')}</span>`}
            ${p.eoFree?'':`<span class="prod-flag warn">${t('flag_has_eo')}</span>`}
            ${p.medicubeMode&&p.medicubeMode!=='None'?`<span class="prod-flag device">💡 ${p.medicubeMode}</span>`:''}
          </div>
          ${actives.length?`<div class="prod-concerns">${actives.map(a=>`<span class="prod-concern">${a}</span>`).join('')}</div>`:''}
        </div>
        ${suitTags.length?`<div class="prod-ratings-sm">${suitTags.map(l=>`<span class="prod-suit-tag tag-special">${l}</span>`).join('')}</div>`:''}
      </div>`;
    }).join('');
    return `<div class="brand-group"><div class="brand-header open" onclick="toggleBrand(this)"><span class="brand-name">${brand}</span><span class="brand-count">${tFmt('brand_count',{n:prods.length})}</span><span class="brand-arrow">▼</span></div><div class="brand-products">${prodHTML}</div></div>`;
  }).join('');
  
  // EVENT DELEGATION — single listener, survives re-renders
  if(!content._delegated){
    content.addEventListener('click',function(e){
      const row=e.target.closest('.product-row[data-product-id]');
      if(!row)return;
      const id=parseInt(row.dataset.productId,10);
      if(!isNaN(id))openProductModal(id);
    });
    content.addEventListener('keydown',function(e){
      if(e.key!=='Enter'&&e.key!==' ')return;
      const row=e.target.closest('.product-row[data-product-id]');
      if(!row)return;
      e.preventDefault();
      const id=parseInt(row.dataset.productId,10);
      if(!isNaN(id))openProductModal(id);
    });
    content._delegated=true;
  }
}
function toggleBrand(h){
  h.classList.toggle('open');
  h.setAttribute('aria-expanded', String(h.classList.contains('open')));
}

/* ── Keyboard access for clickable non-button elements (2026-07-25) ───────────
   Audit found three groups of `<div onclick>` that a keyboard user could never
   reach: 6 `.feat-card` on Home, 56 `.brand-header` accordions in the Product
   Library, and the My Routine check-in card.

   Rather than rewriting each render site, one delegated pass upgrades them:
   adds role + tabindex so they're focusable and announced, and a single
   document-level keydown maps Enter/Space onto the existing click handler.
   Runs after every page show, and is idempotent (skips anything already done),
   so re-rendered lists get picked up too.

   NOT applied to `.prod-pick-card` — the Conflict Checker grid uses a roving
   tabindex (one tab stop, arrows to move), which this would break by making all
   332 cards individual tab stops. */
const KB_UPGRADE_SEL = '.feat-card[onclick], .brand-header[onclick], .gp-checkin-card[onclick]';
function _kbUpgradeClickables(root){
  (root||document).querySelectorAll(KB_UPGRADE_SEL).forEach(el=>{
    if(el.dataset.kb)return;                     // already upgraded
    el.dataset.kb='1';
    if(!el.hasAttribute('role'))el.setAttribute('role','button');
    if(!el.hasAttribute('tabindex'))el.tabIndex=0;
    if(el.classList.contains('brand-header'))
      el.setAttribute('aria-expanded', String(el.classList.contains('open')));
  });
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' '&&e.key!=='Spacebar')return;
  const el=e.target.closest&&e.target.closest(KB_UPGRADE_SEL);
  if(!el||!el.dataset.kb)return;
  e.preventDefault();
  el.click();
});
/* Calling the upgrade from showPage() alone isn't enough — the My Routine
   check-in card is rendered after that call returns, so it stayed unreachable.
   An observer catches anything injected later, including re-renders, which
   removes this whole class of bug rather than chasing individual render sites.
   Cheap: it only runs the selector when nodes are actually added. */
let _kbObsT=null;
new MutationObserver(muts=>{
  if(!muts.some(m=>m.addedNodes.length))return;
  clearTimeout(_kbObsT);
  _kbObsT=setTimeout(()=>_kbUpgradeClickables(document),60);
}).observe(document.body,{childList:true,subtree:true});

/* ═══ FORMULA SCORE CARD — Knowledge Hub Phase 1C (2026-07-14) ═══
   scoreProductSafety(p) looks up each ingredient in p.ingredients against
   INGREDIENT_SCORES / INGREDIENT_SCORES_ALNUM (loaded from
   ingredient-scores.js, generated by Research/build_ingredient_scores_js.py
   from the audited Research/Ingredients Database.xlsx — 1,434/1,434 matched).
   Degrades gracefully: any ingredient that doesn't resolve is listed as
   "Not yet scored" and excluded from the ring average, never guessed. */
function _fscNormalize(s){
  return (s||'').trim().toUpperCase().replace(/\s+/g,' ').replace(/[.*]+$/,'').trim();
}
function _fscAlnumKey(s){
  return (s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
}
function _fscTokenize(ing){
  // Split on every separator variant actually present in the product DB:
  // ',' standard, '•' U+2022 bullet, '●' U+25CF black circle, '･' U+FF65
  // halfwidth middle dot (JP/KR brand INCI lists), and newlines (a few
  // pasted-from-PDF entries use line breaks instead of commas). Without
  // this, an ingredient string using an unhandled separator collapses into
  // one giant unmatched token — silently zeroing out that product's Formula
  // Score and Skin Suitability instead of erroring loudly.
  const raw=(ing||'').split(/[,•●･\n]/).map(s=>s.trim()).filter(Boolean);
  const out=[]; let i=0;
  while(i<raw.length){
    const tok=raw[i];
    // rejoin a bare-digit fragment with the next token — handles INCI names
    // that contain an internal comma, e.g. "1,2-Hexanediol" -> "1" + "2-Hexanediol"
    if(/^\d+$/.test(tok) && i+1<raw.length){ out.push(tok+','+raw[i+1]); i+=2; continue; }
    // rejoin the back half of a large ppm/ppb/% figure that got split at its
    // own thousands-comma, e.g. "...Leaf Water(94,753ppm)" -> "...Leaf Water(94"
    // + "753ppm)". The second fragment is pure digits + unit, not a real
    // ingredient, so glue it back onto the ingredient before it instead of
    // leaving both halves as separate unmatched junk tokens.
    if(/^[\d,.\s]*(ppm|ppb|%)\s*\)?$/i.test(tok) && out.length){
      out[out.length-1]=out[out.length-1]+','+tok; i+=1; continue;
    }
    // rejoin a chemical name split at an internal locant comma, e.g.
    // "...Cyclohexane-1" + "4-Dicarboxylate" -> "...Cyclohexane-1,4-Dicarboxylate",
    // or "DIETHYLHEXYL 2" + "6-NAPHTHALATE" -> "DIETHYLHEXYL 2,6-NAPHTHALATE".
    // Different from the bare-digit case above: here the FIRST fragment is a
    // full ingredient name that happens to END in a short locant number, not a
    // bare digit on its own — and this also fires correctly even when the list's
    // primary separator is a bullet/dot, since a bare comma inside a chemical
    // name still gets treated as a hard split by this tokenizer regardless.
    if(/[\s-]\d{1,2}$/.test(tok) && i+1<raw.length && /^\d{1,2}-[A-Za-z]/.test(raw[i+1])){
      out.push(tok+','+raw[i+1]); i+=2; continue;
    }
    out.push(tok); i+=1;
  }
  return out;
}
function _fscStripAnnotation(token){
  // Strip a trailing/embedded concentration annotation so a real ingredient
  // like "Oryza Sativa (Rice) Bran Water(71 %)" or "...Leaf Water(94,000ppm)"
  // still matches its plain-name card, instead of the whole token failing
  // to match just because a percentage or ppm figure got glued onto it.
  return (token||'')
    // Strip a leading FDA drug-facts label glued directly onto the first
    // ingredient of that section (no separating comma), e.g. "ACTIVE
    // INGREDIENTS: HOMOSALATE (8%)" -> "HOMOSALATE (8%)", or "Active
    // Ingredient(s) & Concentration: Octinoxate 7.5%" -> "Octinoxate 7.5%".
    .replace(/^\s*(active|inactive)\s+ingredient(s|\(s\))?\s*(&\s*concentration)?\s*:\s*/i, '')
    .replace(/^\s*ingredients?\s*:\s*/i, '')   // plain "Ingredients: Cyclopentasiloxane" -> "Cyclopentasiloxane"
    .replace(/\(\s*[\d,.]+\s*(%|ppm|ppb)?\s*\)/gi, '')   // "(71 %)" / "(94,000ppm)" / "(3,000ppb)"
    .replace(/\(\s*[\d,.]+\s*(%|ppm|ppb)?\s*$/gi, '')     // truncated trailing "(94" (data cut off, no closing paren)
    .replace(/\s*\*?\s*[\d,.]+\s*(ppm|ppb)\b/gi, '')      // bare "94,000ppm" / "3,000ppb" with no parens
    .replace(/\s*\*?\s*[\d,.]+\s*%/gi, '')                // bare "46.5%" / "2.7%" — no \b here, "%" itself is never a word char so \b can't match right after it
    .trim();
}
function _fscHasWaterWord(token){
  // Word-boundary check for Water/Aqua/Eau as a STANDALONE word — replace
  // anything that isn't a letter with a space first, so "Water(71%)"
  // normalizes to "Water   71  " (still matches \bWATER\b) while
  // "Watermelon" stays one glued word and correctly does NOT match.
  // Capped at 6 words: real noise-prefixed water tokens in this catalog
  // ("Inactive Ingredients: Water", "Zero Pore Pads Water", a stray batch
  // code glued to "Aqua/Water") are all 3-5 words. A handful of products
  // have NO separator at all in their raw ingredient string (e.g. "Aqua
  // Glycerin Hydroxyethyl Urea Butylene Glycol Niacinamide..."), so their
  // ENTIRE 15-20+ word ingredient list arrives as one token that happens to
  // start with "Aqua" — without this cap, that whole token would wrongly
  // match as plain inert water and hide every other real ingredient in it
  // behind a falsely "perfect" score instead of correctly staying unmatched.
  const words = (token||'').replace(/[^A-Za-z]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if(words.length > 6) return false;
  return /\b(WATER|AQUA|EAU)\b/i.test(words.join(' '));
}
function _fscMatch(token){
  if(typeof INGREDIENT_SCORES==='undefined') return null;
  const nk=_fscNormalize(token);
  if(INGREDIENT_SCORES[nk]) return INGREDIENT_SCORES[nk];
  const ak=_fscAlnumKey(token);
  if(typeof INGREDIENT_SCORES_ALNUM!=='undefined' && INGREDIENT_SCORES_ALNUM[ak]) return INGREDIENT_SCORES_ALNUM[ak];
  // Retry after stripping a concentration annotation — catches botanical
  // waters/extracts and this catalog's ppm-labeled Korean-brand INCI lists
  // that would otherwise silently fail to match at all.
  const stripped = _fscStripAnnotation(token);
  if(stripped && stripped !== token){
    const nk2=_fscNormalize(stripped);
    if(INGREDIENT_SCORES[nk2]) return INGREDIENT_SCORES[nk2];
    const ak2=_fscAlnumKey(stripped);
    if(typeof INGREDIENT_SCORES_ALNUM!=='undefined' && INGREDIENT_SCORES_ALNUM[ak2]) return INGREDIENT_SCORES_ALNUM[ak2];
  }
  // Water/Aqua/Eau catch-all — this single ingredient appears in more
  // naming variants than any other (combined "Water/Aqua/Eau", parenthetical
  // "Aqua (Water)", and occasional scrape noise like "Inactive Ingredients:
  // Water" or a batch code glued to the front of the list). It's always
  // inert per its own DB record (a:0,i:0,b:0), so it's safe to match it
  // generously via a word-boundary check rather than silently drop the #1
  // most common skincare ingredient from a product's score.
  if(typeof INGREDIENT_SCORES!=='undefined' && INGREDIENT_SCORES['WATER'] && _fscHasWaterWord(token)) return INGREDIENT_SCORES['WATER'];
  return null;
}
function scoreProductSafety(p){
  if(!p || !p.ingredients) return null;
  const tokens=_fscTokenize(p.ingredients);
  const matched=[], unmatched=[], seen=new Set();
  tokens.forEach(tok=>{
    const rec=_fscMatch(tok);
    const nk=_fscNormalize(tok);
    if(rec){
      if(seen.has(nk)) return;
      seen.add(nk);
      matched.push({name:tok, a:rec.a, i:rec.i, b:rec.b});
    } else {
      unmatched.push(tok);
    }
  });
  if(!matched.length) return null; // fully degrade — no card shown at all
  function wavg(dim){
    let num=0, den=0;
    matched.forEach(m=>{ const s=m[dim]; const w=s>=8?2:1; num+=s*w; den+=w; });
    return den?num/den:0;
  }
  function ringPct(avg){ return Math.max(0, Math.min(100, Math.round(100 - avg*10))); }
  const rings={ G: ringPct(wavg('i')), A: ringPct(wavg('a')), B: ringPct(wavg('b')) };
  // Keep original INCI list order (concentration order — highest first, per
  // the real ingredient list on the product), NOT sorted by score.
  return { rings, matched, unmatched };
}

/* Skin Suitability — SINGLE source of truth, grounded in the same real
   ingredient-database scoring as the Formula Score rings (scoreProductSafety).
   Reuses _fscQualText's own qualitative cutoffs (Gentle=82, Low risk=78,
   Barrier-friendly=77) so a "suitable for X" claim always agrees with what
   the Formula Score card itself already says — no second, independent
   heuristic that could disagree with it. If a product has zero scored
   ingredients (fsc===null), no sensitive/acne/barrier claim is made at all
   (graceful degrade, matches Formula Score's own behavior) — anti-aging
   support is the one dimension not covered by the ingredient database, so
   it stays keyed to the product's actual formulated actives list.
   (2026-07-15, replaces two separate bestFor-text/heuristic checks —
   openProductModal's isSensitiveSafe/isAcneSafe/isMatureSupport and
   renderLibrary's old prodSuitability() — that could disagree with the
   real ingredient data and with each other.) */
function prodDbSuitability(p, fsc){
  fsc = fsc !== undefined ? fsc : scoreProductSafety(p);
  const actives = p.activeIngredients||[];
  return {
    sensitiveSafe: !!fsc && fsc.rings.G>=82,
    acneSafe: !!fsc && fsc.rings.A>=78,
    barrierSafe: !!fsc && fsc.rings.B>=77,
    agingSupport: actives.some(a=>['retinol','peptides','pdrn'].includes(a)),
    /* Product-Library suitability chip additions (2026-07-19). Named
       distinctly from acneSafe (FSC A-ring gentleness gate — used by the
       product modal's "Skin Suitability" section) because these answer a
       different question: "does this contain an active that treats the
       concern" vs "is this safe to use if you have the concern". acneSafe
       is saturated (246/246 pass) so it can't differentiate the library
       list — acneActiveSupport is gated on the same safety ring PLUS a
       real anti-acne active, so it's both correct and meaningful. Oily is
       intentionally excluded — no texture/comedogenicity data exists yet
       to ground it (see memory: glowphase-oily-suitability-gap). */
    acneActiveSupport: !!fsc && fsc.rings.A>=78 && actives.some(a=>['bha','azelaic acid','niacinamide'].includes(a)),
    brighteningSupport: actives.some(a=>['vitamin c','niacinamide','arbutin','tranexamic acid','azelaic acid'].includes(a)),
    drySupport: actives.some(a=>['hyaluronic acid','ceramides','panthenol','centella'].includes(a)),
    rednessSupport: !!fsc && fsc.rings.G>=82 && actives.some(a=>['centella','azelaic acid'].includes(a))
  };
}

function _fscQualColor(s){ return s>=78?'#477356':s>=55?'#4A6888':'#8A5A18'; }
function _fscQualText(dim,s){
  if(dim==='G') return s>=82?'Gentle':s>=62?'Moderate':'Stronger formula';
  if(dim==='A') return s>=78?'Low risk':s>=56?'Generally safe':'Higher risk';
  return s>=77?'Barrier-friendly':s>=55?'Neutral':'Use with care';
}
function _fscBadgeTier(v){ return v<=3?'b-low':v<=6?'b-mid':'b-high'; }
const _FSC_R=34,_FSC_CX=42,_FSC_CY=42,_FSC_SW=7,_FSC_CIRC=213.63;
const _FSC_GRAD={ G:{id:'fscg-g',c1:'#C7B4FF',c2:'#9ED7EC'}, A:{id:'fscg-a',c1:'#C7B4FF',c2:'#AEEFFF'}, B:{id:'fscg-b',c1:'#C7B4FF',c2:'#DDF4FF'} };
function _fscBuildRing(dim,score){
  const g=_FSC_GRAD[dim];
  const off=(_FSC_CIRC*(1-score/100)).toFixed(2);
  const qc=_fscQualColor(score), qt=_fscQualText(dim,score);
  const lbl={G:'Gentle',A:'Acne-safe',B:'Barrier'}[dim];
  return `
    <div class="fsc-ring-wrap">
      <svg class="fsc-ring-svg" width="88" height="88" viewBox="0 0 84 84">
        <defs>
          <linearGradient id="${g.id}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${g.c1}"/>
            <stop offset="100%" stop-color="${g.c2}"/>
          </linearGradient>
        </defs>
        <circle cx="${_FSC_CX}" cy="${_FSC_CY}" r="${_FSC_R}" fill="none" stroke="rgba(186,210,228,.26)" stroke-width="${_FSC_SW}"/>
        <circle cx="${_FSC_CX}" cy="${_FSC_CY}" r="${_FSC_R}" fill="none" stroke="url(#${g.id})" stroke-width="${_FSC_SW}"
          stroke-linecap="round" stroke-dasharray="${_FSC_CIRC}" stroke-dashoffset="${off}"
          transform="rotate(-90 ${_FSC_CX} ${_FSC_CY})"/>
        <text x="${_FSC_CX}" y="${_FSC_CY+8}" text-anchor="middle" font-family="DM Sans, sans-serif"
          font-size="20" font-weight="700" letter-spacing="-0.5" fill="#243142">${score}</text>
      </svg>
      <div class="fsc-label">${lbl}</div>
      <div class="fsc-qual" style="color:${qc}">${qt}</div>
    </div>`;
}
function _fscBuildTable(fsc){
  const rows=fsc.matched.map(ing=>`
    <div class="fsc-row">
      <div class="fsc-ing-name">${ing.name}</div>
      <div class="fsc-badge ${_fscBadgeTier(ing.a)}">${ing.a}</div>
      <div class="fsc-badge ${_fscBadgeTier(ing.i)}">${ing.i}</div>
      <div class="fsc-badge ${_fscBadgeTier(ing.b)}">${ing.b}</div>
    </div>`).join('');
  const unmatchedRows=(fsc.unmatched||[]).map(name=>`
    <div class="fsc-row unmatched">
      <div class="fsc-ing-name">${name}</div>
      <div class="fsc-notscored">${t('fsc_not_scored')||'Not yet scored'}</div>
    </div>`).join('');
  return `<div class="fsc-thead">
      <div class="fsc-th">${t('fsc_th_ingredient')||'Ingredient'}</div>
      <div class="fsc-th">${t('fsc_th_acne')||'Acne'}</div>
      <div class="fsc-th">${t('fsc_th_irr')||'Irr.'}</div>
      <div class="fsc-th">${t('fsc_th_barrier')||'Barr.'}</div>
    </div>${rows}${unmatchedRows}`;
}
// Hero-embedded rings block — sits beside the product image, inline with
// the rest of the hero (no separate card background — it's visually part
// of modal-hero, not a floating box).
function fscBuildHeroBlock(fsc){
  if(!fsc) return '';
  // Info explainer (2026-07-19): click-triggered "i" button + collapsible
  // panel, not a hover tooltip -- this is a mobile-first app and hover has
  // no touch equivalent, and it would've been the only hover-driven pattern
  // on the site. Mirrors the existing fsc-toggle/info-box glass-panel
  // language used by the ingredient-breakdown section below, but uses its
  // own toggle fn (fscInfoToggle) rather than fscToggle because that one
  // requires the button and panel to be true DOM siblings, and here the
  // rings sit between them. Copy is grounded directly in scoreProductSafety's
  // real formula (wavg/ringPct) and _fscQualColor's exact 78/55 cutoffs --
  // not invented. Approved via live preview, iterated 3x on Bow's feedback:
  // (1) too card-heavy/redundant with the ring labels, (2) mixed warm/cool
  // ink, (3) formula math too prominent for the app's beginner-friendly tone.
  return `<div class="fsc-hero-block">
    <div class="fsc-hdr"><span class="fsc-spark">✦</span><span class="fsc-title">${t('fsc_title')||'Formula Score'}</span><button type="button" class="fsc-info-btn" aria-label="${t('fsc_info_label')||'What do these scores mean?'}" onclick="fscInfoToggle(this)">i</button></div>
    <div class="fsc-rings">${_fscBuildRing('G',fsc.rings.G)}${_fscBuildRing('A',fsc.rings.A)}${_fscBuildRing('B',fsc.rings.B)}</div>
    <div class="fsc-info-panel">
      <div class="fsc-info-inner">
        <p class="fsc-info-lead">${t('fsc_info_lead')||'Each ring reflects how <b>gentle</b>, <b>breakout-safe</b>, and <b>barrier-friendly</b> this formula\'s ingredients are &mdash; the higher the %, the better the match.'}</p>
        <div class="fsc-info-legend">
          <span><i class="fsc-info-dot" style="background:#2B8C74"></i>${t('fsc_legend_ideal')||'&ge; 78 Ideal'}</span>
          <span><i class="fsc-info-dot" style="background:#5B7090"></i>${t('fsc_legend_moderate')||'55&ndash;77 Moderate'}</span>
          <span><i class="fsc-info-dot" style="background:#9A6020"></i>${t('fsc_legend_caution')||'&lt; 55 Caution'}</span>
        </div>
        <p class="fsc-info-trust">${t('fsc_info_trust')||'Ingredients we haven\'t scored yet are marked <b>"Not yet scored"</b> and left out of the average &mdash; never guessed.'}</p>
        <p class="fsc-info-formula">${t('fsc_info_formula')||'Calculated from our own ingredient database (not CosDNA): weighted-average risk per ingredient (0&ndash;10, higher-risk ingredients count double), converted to a 0&ndash;100 score.'}</p>
      </div>
    </div>
  </div>`;
}
function fscInfoToggle(btn){
  const block=btn.closest('.fsc-hero-block');
  const panel=block&&block.querySelector('.fsc-info-panel');
  if(!panel) return;
  panel.classList.toggle('open');
}
// Ingredient Library scoring-scale explainer toggle (2026-09-19, moved
// inside .lib-hero per Bow: "i was thinking the score scale should be
// inside of the search panel") -- button lives in .search-wrap, panel is
// a sibling of .search-wrap inside the same .lib-hero card.
function ingScaleToggle(btn){
  const hero=btn.closest('.lib-hero');
  const panel=hero&&hero.querySelector('.ing-scale-panel');
  if(!panel) return;
  panel.classList.toggle('open');
  btn.classList.toggle('open');
}
// Ingredient breakdown table — placed further down the modal, right after
// the Full INCI Ingredient List section. Rows follow scoreProductSafety's
// matched order, which is the original INCI list order (highest
// concentration first, trace ingredients last).
function fscBuildBreakdownBlock(fsc){
  if(!fsc) return '';
  const count=fsc.matched.length+(fsc.unmatched||[]).length;
  const label=(t('fsc_show_breakdown')||'Show ingredient breakdown')+` (${count})`;
  return `<div class="modal-sec">
    <div class="modal-sec-title">${t('fsc_breakdown_title')||'Ingredient Breakdown'}</div>
    <button class="fsc-toggle" onclick="fscToggle(this)"><span class="fsc-toggle-label">${label}</span><span class="fsc-chevron">▾</span></button>
    <div class="fsc-table-wrap"><div class="fsc-table">${_fscBuildTable(fsc)}</div></div>
    <p class="fsc-foot">${t('fsc_foot')||'Glowphase assessment · Based on ingredient research data'}</p>
  </div>`;
}
function fscToggle(btn){
  const wrap=btn.nextElementSibling;
  if(!wrap) return;
  const open=wrap.classList.toggle('open');
  btn.classList.toggle('open',open);
  const labelEl=btn.querySelector('.fsc-toggle-label');
  if(labelEl){
    const m=labelEl.textContent.match(/\((\d+)\)/);
    const count=m?m[1]:'';
    labelEl.textContent=(open?(t('fsc_hide_breakdown')||'Hide ingredient breakdown'):(t('fsc_show_breakdown')||'Show ingredient breakdown'))+(count?` (${count})`:'');
  }
}

/* ═══ PRODUCT MODAL — schema-aware, defensive ═══ */
function openProductModal(id){
  const p=PRODUCT_DB.find(x=>x.id===id);
  if(!p){console.warn('Product not found:',id);return;}
  
  const isThai = (typeof LANG !== 'undefined' && LANG === 'th');
  const description = (isThai && p.descriptionTH) ? p.descriptionTH : (p.description||'');
  const bestFor = (isThai && p.bestForTH) ? p.bestForTH : (p.bestFor||'—');
  const howOften = (isThai && p.howOftenTH) ? p.howOftenTH : (p.howOften||'—');
  const doNotCombine = (isThai && p.doNotCombineTH) ? p.doNotCombineTH : (p.doNotCombine||'');
  
  const actives = prodActiveTags(p);
  const concerns = prodConcernTags(p);

  // Skin Suitability — TWO distinct, separately-labeled signals (Bow's
  // call, 2026-07-15: keep both, don't merge into one):
  // (1) "According to the brand" — the brand's own bestFor marketing text,
  //     unverified by us, shown as-is.
  // (2) "Glowphase verified" — our own read, grounded in the real
  //     ingredient database (same source as the Formula Score rings —
  //     see prodDbSuitability). These can legitimately disagree with the
  //     brand's claim; showing both lets the user see where they align
  //     or diverge instead of presenting one blended, unsourced answer.
  const bestForLower = (p.bestFor||'').toLowerCase();
  const brandSensitive = /sensitive|reactive/.test(bestForLower) && !/not.*sensitive|NOT.*sensitive/i.test(p.bestFor||'');
  const brandAcne = /acne|breakout/.test(bestForLower) && !/not.*acne/i.test(p.bestFor||'');
  const brandAging = /mature|aging|fine line|wrinkle|firm|elasticity/.test(bestForLower);

  const fsc = scoreProductSafety(p);
  const suit = prodDbSuitability(p, fsc);

  // Build warnings from formula
  const warnings = [];
  if(!p.fragranceFree) warnings.push(t('warn_fragrance'));
  if(!p.alcoholFree) warnings.push(t('warn_alcohol'));
  if(!p.eoFree) warnings.push(t('warn_eo'));

  // doNotCombine: split string into chips if comma-separated, else show as text
  const doNotChips = doNotCombine && doNotCombine.length > 5
    ? doNotCombine.split(/[,;]|\.(?=\s)/).map(s=>s.trim()).filter(s=>s&&s.length>2&&s.toLowerCase()!=='n/a').slice(0,6)
    : [];

  const _added = _modalIsAdded(p.id);
  const _descSplit = description ? _modalLeadSplit(description) : null;

  const modalHTML = `
    <div class="modal-hero">
      <button class="modal-close" onclick="closeModal()" aria-label="Close">✕</button>
      <div class="modal-hero-title">
        <div class="modal-brand-sm"><span class="modal-brand-star">✦</span>${p.brand||''}</div>
        <div class="modal-name-row">
          <div class="modal-name-lg">${p.name||''}</div>
          <div class="modal-tag-row">
            <span class="modal-tag cat">${displayCategory(p)}</span>
            ${p.fragranceFree?`<span class="modal-tag ff">${t('modal_tag_ff')}</span>`:`<span class="modal-tag noff">${t('modal_tag_hf')}</span>`}
            ${p.alcoholFree?`<span class="modal-tag ff">${t('modal_tag_af')}</span>`:`<span class="modal-tag noff">${t('modal_tag_ha')}</span>`}
            ${p.eoFree?`<span class="modal-tag ff">${t('modal_tag_eof')}</span>`:`<span class="modal-tag noff">${t('modal_tag_heo')}</span>`}
          </div>
        </div>
      </div>
      <div class="modal-hero-cols">
        <div class="modal-emoji">${prodEmoji(p, 'full')}</div>
        ${fscBuildHeroBlock(fsc)}
      </div>
    </div>
    <div class="modal-body">
      <div class="modal-cta-row">
        <button class="modal-cta-btn${_added?' added':''}" id="modal-cta-btn" onclick="modalAddToRoutine(${p.id},this)"${_added?' disabled':''}>
          <span class="modal-cta-icon">${_added?'✓':'✦'}</span>${_added?t('modal_added'):t('modal_add_routine')}${_added?'':'<span class="modal-cta-arrow">→</span>'}
        </button>
      </div>
      ${description?`<div class="modal-sec"><div class="modal-sec-title">${t('modal_what_it_does')}</div><div class="modal-text"><span class="modal-text-lead">${_descSplit.lead}</span>${_descSplit.rest?' '+_descSplit.rest:''}</div></div>`:''}

      ${actives.length?`<div class="modal-sec"><div class="modal-sec-title">${t('modal_key_actives')}</div><div class="modal-active-row">${actives.map(a=>`<span class="modal-active-chip">${a}</span>`).join('')}</div></div>`:''}
      
      ${concerns.length?`<div class="modal-sec"><div class="modal-sec-title">${t('modal_skin_concerns')}</div><div class="modal-concern-row">${concerns.map(c=>`<span class="modal-concern-chip">${c}</span>`).join('')}</div></div>`:''}
      
      ${(brandSensitive||brandAcne||brandAging||suit.sensitiveSafe||suit.acneSafe||suit.agingSupport)?`<div class="modal-sec">
        <div class="modal-sec-title">${t('modal_skin_suit')}</div>
        ${(brandSensitive||brandAcne||brandAging)?`<div style="margin-top:8px">
          <div style="font:700 0.6rem 'DM Sans',sans-serif;letter-spacing:0.3px;text-transform:uppercase;color:var(--m-ink-3);margin-bottom:4px">${t('modal_suit_brand_label')}</div>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:0.72rem;color:var(--ink2)">
            ${brandSensitive?`<div>${t('modal_suit_sensitive_brand')}</div>`:''}
            ${brandAcne?`<div>${t('modal_suit_acne_brand')}</div>`:''}
            ${brandAging?`<div>${t('modal_suit_aging_brand')}</div>`:''}
          </div>
        </div>`:''}
        ${(suit.sensitiveSafe||suit.acneSafe||suit.agingSupport)?`<div style="margin-top:${(brandSensitive||brandAcne||brandAging)?'14px':'8px'}">
          <div style="font:700 0.6rem 'DM Sans',sans-serif;letter-spacing:0.3px;text-transform:uppercase;color:var(--m-ink-3);margin-bottom:4px">${t('modal_suit_verified_label')}</div>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:0.72rem;color:var(--ink2)">
            ${suit.sensitiveSafe?`<div>${t('modal_suit_sensitive')}</div>`:''}
            ${suit.acneSafe?`<div>${t('modal_suit_acne')}</div>`:''}
            ${suit.agingSupport?`<div>${t('modal_suit_aging')}</div>`:''}
          </div>
        </div>`:''}
      </div>`:''}
      
      ${warnings.length?`<div class="modal-sec"><div class="modal-sec-title">${t('modal_ing_warnings')}</div><div class="info-box amber">${warnings.join('<br>')}</div></div>`:''}
      
      <div class="modal-sec">
        <div class="modal-sec-title">${t('modal_how_to_use')}</div>
        <div class="info-box lilac">
          <strong>${t('modal_best_for')}</strong> ${bestFor}<br>
          <strong>${t('modal_how_often')}</strong> ${howOften}
        </div>
      </div>
      
      ${doNotCombine && doNotCombine.toLowerCase()!=='n/a' && doNotCombine.toLowerCase().indexOf('no significant')!==0 ? `
        <div class="modal-sec">
          <div class="modal-sec-title">${t('modal_dnc')}</div>
          ${doNotChips.length 
            ? `<div class="tag-row">${doNotChips.map(c=>`<span class="tag red">${c}</span>`).join('')}</div>`
            : `<div class="info-box amber">${doNotCombine}</div>`
          }
        </div>` : `
        <div class="modal-sec">
          <div class="modal-sec-title">${t('modal_routine_compat')}</div>
          <div class="info-box green">${t('modal_no_conflicts')}</div>
        </div>`
      }
      
      ${p.medicubeMode && p.medicubeMode!=='None' ? `
        <div class="modal-sec">
          <div class="modal-sec-title">${t('modal_medicube_compat')}</div>
          <div class="info-box green"><strong>${t('modal_rec_mode')}</strong> ${p.medicubeMode}</div>
          ${p.medicubeMode==='Booster'?`<div class="info-box amber">${t('modal_booster_note')}</div>`:''}
          ${p.medicubeMode==='MC'?`<div class="info-box amber">${t('modal_mc_note')}</div>`:''}
          ${p.medicubeMode==='Derma Shot'?`<div class="info-box amber">${t('modal_derma_note')}</div>`:''}
        </div>` : `
        <div class="modal-sec">
          <div class="modal-sec-title">${t('modal_medicube_title')}</div>
          <div class="info-box amber">${t('modal_no_device')}</div>
        </div>`
      }
      
      <div class="modal-sec">
        <div class="modal-sec-title">${t('modal_inci_title')}</div>
        <div class="full-ing">${_modalInciList(p)}</div>
      </div>

      ${fscBuildBreakdownBlock(fsc)}

      <div style="text-align:center;padding-top:8px"><button class="btn btn-rose" onclick="closeModal()">${t('modal_close')}</button></div>
    </div>`;
  
  try {
    const box = document.getElementById('modal-box');
    if(!box){console.warn('modal-box element missing');return;}
    box.innerHTML = modalHTML;
    const modal = document.getElementById('product-modal');
    if(modal){
      modal.classList.add('open');
      modal.scrollTop = 0;
      const inner = modal.querySelector('.modal');
      if(inner) inner.scrollTop = 0;
    }
  } catch(err) {
    console.error('Modal render error:',err);
  }
}
function highlightIngs(text,flagged){ let r=text;(flagged||[]).forEach(f=>{const re=new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');r=r.replace(re,`<span class="hi">${f}</span>`);});return r; }

// Full INCI list: truncate to the top N tokens (INCI order = concentration
// order, so the first ones are the most significant) with a "+N more"
// expander, and bold any token that matches one of this product's own
// Key Active Ingredients (p.activeIngredients, cross-referenced via
// ACTIVE_LABELS — same source of truth prodActiveTags() uses, so this
// never invents a match the product data doesn't actually support).
function _modalInciMark(tok, activeStems){
  const low = tok.toLowerCase();
  return activeStems.some(k=>k && low.includes(k)) ? `<span class="modal-inci-active">${tok}</span>` : tok;
}
function _modalInciList(p){
  if(!p.ingredients) return `<em style="color:var(--ink2)">${t('modal_inci_missing')}</em>`;
  const tokens = p.ingredients.split(',').map(s=>s.trim()).filter(Boolean);
  const activeStems = (p.activeIngredients||[]).map(a=>{
    const k = String(a).toLowerCase();
    return (k.endsWith('s') && k.length>4) ? k.slice(0,-1) : k;
  });
  const LIMIT = 10;
  if(tokens.length<=LIMIT) return tokens.map(tok=>_modalInciMark(tok,activeStems)).join(', ');
  const head = tokens.slice(0,LIMIT).map(tok=>_modalInciMark(tok,activeStems)).join(', ');
  const tail = tokens.slice(LIMIT).map(tok=>_modalInciMark(tok,activeStems)).join(', ');
  const restCount = tokens.length-LIMIT;
  const moreLabel = `+${restCount} ${t('modal_inci_more')||'more ingredients'}`;
  return `${head}<span class="modal-inci-tail">, ${tail}</span><button type="button" class="modal-inci-more" data-more-label="${moreLabel}" onclick="_inciToggle(this)">${moreLabel} ▾</button>`;
}
function _inciToggle(btn){
  const tail = btn.previousElementSibling;
  if(!tail || !tail.classList.contains('modal-inci-tail')) return;
  const open = tail.classList.toggle('open');
  btn.textContent = open ? `${t('modal_inci_less')||'Show less'} ▴` : `${btn.dataset.moreLabel} ▾`;
}
function closeModal(){const m=document.getElementById('product-modal');if(m)m.classList.remove('open');}
function closeModalOutside(e){if(e.target.id==='product-modal')closeModal();}

/* ═══ PRODUCT MODAL — CTA + two-tone description lead (2026-07-15) ═══ */
// Mirrors addRecommendedProduct's own context branching so the modal's CTA
// button can show an accurate "already added" state on open.
function _modalIsAdded(pid){
  const myPage=document.getElementById('page-myroutine');
  const onMyRoutine=myPage&&myPage.classList.contains('active');
  if(onMyRoutine&&myRoutineState.selectedId){
    const routines=getSavedRoutines();
    const r=routines.find(x=>x.id===myRoutineState.selectedId);
    return !!(r&&r.selectedIds&&r.selectedIds.includes(pid));
  }
  return builderState.selectedIds.includes(pid);
}
function modalAddToRoutine(pid,btn){
  if(!btn||btn.classList.contains('added'))return;
  addRecommendedProduct(pid);
  btn.classList.add('added');
  btn.disabled=true;
  btn.innerHTML=`<span class="modal-cta-icon">✓</span>${t('modal_added')}`;
  _gpToast(t('modal_added'),'success');
}
// Splits a description into a bold "lead" word and a lighter "rest" — the
// two-tone weight trick borrowed from the reference Treatment Plan modal's
// step headings ("**Clear** breakouts & congestion"), which bolds one key
// word rather than a whole clause. Deliberately just the first word (not a
// full sentence, which for real product copy often runs 150-250+ chars and
// would swallow the entire paragraph in bold).
function _modalLeadSplit(desc){
  if(!desc) return {lead:'',rest:''};
  const trimmed=desc.trim();
  const words=trimmed.split(/\s+/);
  if(!words.length) return {lead:trimmed,rest:''};
  // Bold just the first word ("Rich barrier-repair...") unless it's too
  // short to read as an intentional lede on its own ("A ceramide-enriched..."
  // bolding only "A" looked like a stray typo) — keep pulling in words
  // until the bolded run has at least 4 letters/digits, so short articles
  // like "A"/"An" fold into the next word instead of standing alone.
  let lead='', i=0;
  while(i<words.length){
    lead = lead ? lead+' '+words[i] : words[i];
    i++;
    if(lead.replace(/[^a-zA-Z0-9]/g,'').length>=4) break;
  }
  return {lead, rest:words.slice(i).join(' ')};
}

/* ═══ SKIN READINESS GATE ═══ */
const _sgState={answers:{q1:null,q2:null,q3:null},targetPid:null,targetBtn:null};

function _sgScore(){
  const map={q1:{a:0,b:1,c:2},q2:{a:0,b:1,c:2},q3:{a:0,b:1,c:2}};
  return ['q1','q2','q3'].reduce((s,q)=>s+(map[q][_sgState.answers[q]]??0),0);
}

function openSkinGate(pid,btn){
  _sgState.answers={q1:null,q2:null,q3:null};
  _sgState.targetPid=pid;
  _sgState.targetBtn=btn;
  _renderSkinGateQuestions();
  document.getElementById('skin-gate-modal').classList.add('open');
}

function closeSkinGate(){
  document.getElementById('skin-gate-modal').classList.remove('open');
}

function _renderSkinGateQuestions(){
  const pid=_sgState.targetPid;
  const badge=pid==='p2'?t('sg_badge_p2'):pid==='p3'?t('sg_badge_p3'):t('sg_badge_p4');
  const allAnswered=_sgState.answers.q1&&_sgState.answers.q2&&_sgState.answers.q3;

  function optRow(q,key,label){
    const sel=_sgState.answers[q]===key?'selected':'';
    return `<div class="sg-option ${sel}" onclick="sgSelectAnswer('${q}','${key}')">
      <div class="sg-option-dot"></div>${label}</div>`;
  }

  document.getElementById('skin-gate-box').innerHTML=`
    <div class="sg-header">
      <div class="sg-phase-badge">🌸 ${badge}</div>
      <div class="sg-title">${t('sg_title')}</div>
      <div class="sg-subtitle">${t('sg_subtitle')}</div>
    </div>
    <div class="sg-body">
      <div class="sg-question">
        <div class="sg-q-label"><span class="sg-q-num">1</span>${t('sg_q1_label')}</div>
        <div class="sg-options">
          ${optRow('q1','a',t('sg_q1_a'))}
          ${optRow('q1','b',t('sg_q1_b'))}
          ${optRow('q1','c',t('sg_q1_c'))}
        </div>
      </div>
      <div class="sg-divider"></div>
      <div class="sg-question">
        <div class="sg-q-label"><span class="sg-q-num">2</span>${t('sg_q2_label')}</div>
        <div class="sg-options">
          ${optRow('q2','a',t('sg_q2_a'))}
          ${optRow('q2','b',t('sg_q2_b'))}
          ${optRow('q2','c',t('sg_q2_c'))}
        </div>
      </div>
      <div class="sg-divider"></div>
      <div class="sg-question">
        <div class="sg-q-label"><span class="sg-q-num">3</span>${t('sg_q3_label')}</div>
        <div class="sg-options">
          ${optRow('q3','a',t('sg_q3_a'))}
          ${optRow('q3','b',t('sg_q3_b'))}
          ${optRow('q3','c',t('sg_q3_c'))}
        </div>
      </div>
    </div>
    <div class="sg-footer">
      <button class="sg-btn-check" id="sg-check-btn" onclick="sgSubmit()" ${allAnswered?'':'disabled'}>${t('sg_btn_check')}</button>
      <button class="sg-btn-skip" onclick="sgProceed()">${t('sg_btn_skip')}</button>
    </div>`;
}

function sgSelectAnswer(q,key){
  _sgState.answers[q]=key;
  const box=document.getElementById('skin-gate-box');
  const scrollTop=box?box.scrollTop:0;
  _renderSkinGateQuestions();
  if(box)box.scrollTop=scrollTop;
}

function sgSubmit(){
  const score=_sgScore();
  let icon,title,msg,tips,buttons;

  if(score<=2){
    // READY
    document.getElementById('skin-gate-box').innerHTML=`
      <div class="sg-result">
        <div class="sg-result-icon">${t('sg_ready_icon')}</div>
        <div class="sg-result-title">${t('sg_ready_title')}</div>
        <div class="sg-result-msg">${t('sg_ready_msg')}</div>
        <button class="sg-btn-proceed" onclick="sgProceed()">${t('sg_ready_btn')}</button>
      </div>`;
  } else if(score<=4){
    // CAUTION — allow but warn
    document.getElementById('skin-gate-box').innerHTML=`
      <div class="sg-result">
        <div class="sg-result-icon">${t('sg_caution_icon')}</div>
        <div class="sg-result-title">${t('sg_caution_title')}</div>
        <div class="sg-result-msg">${t('sg_caution_msg')}</div>
        <div class="sg-result-tips">
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_caution_tip1')}</div>
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_caution_tip2')}</div>
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_caution_tip3')}</div>
        </div>
        <button class="sg-btn-stay" onclick="closeSkinGate()">${t('sg_caution_btn_stay')}</button>
        <button class="sg-btn-anyway" onclick="sgProceed()">${t('sg_caution_btn_anyway')}</button>
      </div>`;
  } else {
    // NOT READY — recommend staying, but still allow
    document.getElementById('skin-gate-box').innerHTML=`
      <div class="sg-result">
        <div class="sg-result-icon">${t('sg_notready_icon')}</div>
        <div class="sg-result-title">${t('sg_notready_title')}</div>
        <div class="sg-result-msg">${t('sg_notready_msg')}</div>
        <div class="sg-result-tips">
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_notready_tip1')}</div>
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_notready_tip2')}</div>
          <div class="sg-result-tip"><div class="sg-result-tip-dot"></div>${t('sg_notready_tip3')}</div>
        </div>
        <button class="sg-btn-stay" onclick="closeSkinGate()">${t('sg_notready_btn')}</button>
        <button class="sg-btn-anyway" onclick="sgProceed()">${t('sg_notready_btn_anyway')}</button>
      </div>`;
  }
}

function sgProceed(){
  closeSkinGate();
  const pid=_sgState.targetPid;
  const btn=_sgState.targetBtn;
  if(!pid||!btn){return;}

  // Detect forward progression for graduation moment
  const card=btn.closest('.builder-card,.qv-card');
  const phasePanel=card?card.querySelector('.phase-panel'):null;
  const fromPid=phasePanel?phasePanel.dataset.pid:null;
  const _phaseOrder={p1:1,p2:2,pei:3,p3:4,p4:5};
  const isForward=fromPid&&(_phaseOrder[pid]||0)>(_phaseOrder[fromPid]||0);
  const isRecoveryReturn=!!(_sbState.cardId&&_sbState.originalPid===pid);

  if(isForward||isRecoveryReturn){
    // Show graduation moment — switches phase after user dismisses
    showGraduation(fromPid,pid,isRecoveryReturn,function(){
      _doSwitchRoutinePhase(pid,btn);
    });
  } else {
    _doSwitchRoutinePhase(pid,btn);
  }
}

/* ═══ PHASE GRADUATION ═══ */
function showGraduation(fromPid,toPid,isRecoveryReturn,onComplete){
  const el=document.getElementById('grad-overlay');
  if(!el)return onComplete&&onComplete();

  // Pick the right message
  let icon,title,msg;
  if(isRecoveryReturn){
    icon=t('grad_recovery_icon');title=t('grad_recovery_title');msg=t('grad_recovery_msg');
  } else {
    icon=t('grad_to_'+toPid+'_icon')||'✨';
    title=t('grad_to_'+toPid+'_title')||'';
    msg=t('grad_to_'+toPid+'_msg')||'';
  }

  el.innerHTML=`
    <div class="grad-card">
      <div class="grad-glow"></div>
      <div class="grad-icon">${icon}</div>
      <div class="grad-title">${title}</div>
      <div class="grad-msg">${msg}</div>
      <button class="grad-btn" id="grad-continue-btn">${t('grad_continue')}</button>
    </div>`;
  el.classList.add('open');

  function _close(){
    el.classList.remove('open');
    if(onComplete)onComplete();
  }

  // User must click Continue — no auto-dismiss, progression is a conscious act
  document.getElementById('grad-continue-btn').onclick=_close;
}

/* ═══ STEP BACK / RECOVERY MODE ═══ */
// Stores cardId of the phase panel currently in recovery mode
const _sbState={cardId:null,originalPid:null};

function openStepBackSheet(triggerEl){
  // Find the builder-card this button lives in
  const card=triggerEl?triggerEl.closest('.builder-card'):null;
  const cardId=card?card.dataset.cardId:null;
  if(!cardId)return;
  // Store context for later
  const phasePanel=card.querySelector('.phase-panel');
  const originalPid=phasePanel?phasePanel.dataset.pid:null;
  _sbState.cardId=cardId;
  _sbState.originalPid=originalPid;

  // Build bottom sheet
  const ex=document.getElementById('sb-sheet-overlay');
  if(ex)ex.remove();
  const ov=document.createElement('div');
  ov.id='sb-sheet-overlay';
  ov.className='sb-sheet-overlay';
  ov.innerHTML=`
    <div class="sb-sheet">
      <div class="sb-sheet-handle"></div>
      <div class="sb-sheet-head">
        <span class="sb-sheet-emoji">🌿</span>
        <div class="sb-sheet-title">${t('sb_sheet_title')}</div>
      </div>
      <div class="sb-sheet-msg">${t('sb_sheet_msg')}</div>
      <div class="sb-sheet-tips">
        <div class="sb-sheet-tip"><div class="sb-sheet-tip-dot"></div>${t('sb_tip1')}</div>
        <div class="sb-sheet-tip"><div class="sb-sheet-tip-dot"></div>${t('sb_tip2')}</div>
        <div class="sb-sheet-tip"><div class="sb-sheet-tip-dot"></div>${t('sb_tip3')}</div>
      </div>
      <div class="sb-sheet-actions">
        <button class="sb-sheet-confirm" onclick="activateRecoveryMode()">${t('sb_confirm')}</button>
        <button class="sb-sheet-cancel" onclick="closeStepBackSheet()">${t('sb_cancel')}</button>
      </div>
    </div>`;
  ov.addEventListener('click',function(e){if(e.target===ov)closeStepBackSheet();});
  document.body.appendChild(ov);
}

function closeStepBackSheet(){
  const el=document.getElementById('sb-sheet-overlay');
  if(el&&el.parentNode)el.parentNode.removeChild(el);
}

function activateRecoveryMode(){
  closeStepBackSheet();
  const cardId=_sbState.cardId;
  if(!cardId)return;
  const card=document.querySelector(`.builder-card[data-card-id="${cardId}"]`);
  if(!card)return;
  const data=window._glowPhaseData&&window._glowPhaseData[cardId];
  if(!data)return;

  // Render p1 (barrier/recovery plan, zero actives) into active-phase-area
  const phaseArea=card.querySelector('.active-phase-area');
  if(!phaseArea)return;
  phaseArea.innerHTML=renderPhase(
    'p1',data.selected,data.c1,data.c2,
    data.toner,data.essence,data.nightSerum,data.moist,
    data.deviceGel,data.usesDevice,
    false,false,false,false,
    data.isMature,data.isHighSens,'active',false,
    data.eye,data.sleepingPack,data._answersWithDayProducts,data.mistProd,(data.selectedDay||(typeof _gpTodayWd==='function'?_gpTodayWd():'Mon'))
  );
  setTimeout(function(){enhanceRoutineSteps();if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();},0);

  // Deactivate all night phase tabs — content no longer matches any single tab
  card.querySelectorAll('.phase-nav:not(.morning-phase-nav) .phase-tab').forEach(b=>b.classList.remove('active'));

  // Inject recovery banner directly UNDER the phase hero (not above the whole panel)
  const banner=document.createElement('div');
  banner.id='sb-recovery-banner';
  banner.className='sb-recovery-banner rec-pearl';
  banner.innerHTML=`
    <div class="sb-recovery-icon">🤍</div>
    <div class="sb-recovery-content">
      <div class="sb-recovery-title">${t('sb_banner_title')}</div>
      <div class="sb-recovery-body">${t('sb_banner_body')}</div>
    </div>
    <button class="sb-recovery-return" onclick="exitRecoveryMode()">${t('sb_banner_return')}</button>`;
  const _heroBox=phaseArea.querySelector('.phase-hero-box'); if(_heroBox)_heroBox.classList.add('rec-pearl');
  try{ if(_heroBox){ var _rid=(cardId||'').replace('gc-',''); var _rr=(typeof getSavedRoutines==='function')?getSavedRoutines().find(function(x){return x.id===_rid;}):null; var _tier=(_rr&&_rr.recovery&&_rr.recovery.tier)||''; var _tag=_heroBox.querySelector('.ph-tag'),_tit=_heroBox.querySelector('.ph-title'),_dsc=_heroBox.querySelector('.ph-desc'),_dur=_heroBox.querySelector('.ph-duration'); if(_tag){_tag.textContent=_mrrL('RECOVERY','ช่วงฟื้นฟู'); var _cc=document.createElement('span');_cc.className='mrr-crystal';_cc.textContent=_mrrL('🤍 Pearl Crystal','🤍 เพิร์ลคริสตัล');_tag.appendChild(document.createTextNode(' · '));_tag.appendChild(_cc);} if(_tit)_tit.textContent=_mrrL('Barrier reset','รีเซ็ตเกราะผิว'); if(_dsc)_dsc.textContent=_mrrL('A calm pause to let your barrier recover — gentle, hydrating steps only. Your plan picks up where it left off once your skin settles.','ช่วงพักเบา ๆ ให้เกราะผิวฟื้นตัว ใช้เฉพาะขั้นตอนอ่อนโยนเติมความชุ่มชื้น แผนของคุณจะดำเนินต่อจากเดิมเมื่อผิวสงบ'); if(_dur)_dur.textContent='🤍 '+(_tier==='medium'?_mrrL('~2 weeks · progress paused','~2 สัปดาห์ · หยุดนับความคืบหน้า'):_tier==='mild'?_mrrL('~a few days · progress paused','~ไม่กี่วัน · หยุดนับความคืบหน้า'):_mrrL('Return when your skin feels calm','กลับเมื่อผิวรู้สึกสงบ')); } }catch(e){}
  if(_heroBox&&_heroBox.parentNode){ _heroBox.parentNode.insertBefore(banner,_heroBox.nextSibling); }
  else { phaseArea.insertBefore(banner,phaseArea.firstChild); }
  // Auto-save recovery state — no user action needed
  _gpAutoSavePhaseState(cardId,_sbState.originalPid||'p3',true);
}

function exitRecoveryMode(){
  const cardId=_sbState.cardId;
  const originalPid=_sbState.originalPid||'p3';
  if(!cardId)return;
  const card=document.querySelector(`.builder-card[data-card-id="${cardId}"]`);
  if(!card)return;
  // Route through the Skin Readiness Gate — user must confirm skin is ready before returning.
  // _sbState is intentionally NOT cleared here: if the user dismisses the gate,
  // the banner stays visible and they can try returning again without being stuck.
  const tabBtn=card.querySelector(`.phase-nav .phase-tab[data-phase="${originalPid}"]`);
  if(tabBtn) switchRoutinePhase(originalPid,tabBtn);
}

/* ═══ PEARL RECOVERY — tiered step-back (mild / medium / severe) ═══
   Reuses the existing recovery render + _sbState. Recovery time is NOT counted
   as phase progress: on resume, phaseStartedAt is pushed forward by the paused span. */
function _recNowISO(){ return new Date().toISOString(); }
function activateRecoveryTier(routineId,tier){
  var rs=getSavedRoutines(); var idx=rs.findIndex(function(r){return r.id===routineId;}); if(idx<0)return;
  var rd=rs[idx]; var cur=rd.activePhase||rd.startingPhase||'p1'; var now=_recNowISO();
  if(tier==='mild'){
    // Ease off: its own short pearl recovery mode (~a few gentle days), then auto-resume.
    var untilMild=new Date(Date.now()+4*864e5).toISOString();
    rd.recovery={tier:'mild',startedAt:now,until:untilMild,resumePid:cur,resumeStartedAt:rd.phaseStartedAt||now};
    rd.inRecoveryMode=true; rd.pssIgnored=true; setSavedRoutines(rs);
    _sbState.cardId='gc-'+routineId; _sbState.originalPid=cur; activateRecoveryMode();
    return;
  }
  if(tier==='medium'){
    // 2-week pearl Barrier detour, then auto-resume. Progress pauses.
    var until=new Date(Date.now()+14*864e5).toISOString();
    rd.recovery={tier:'medium',startedAt:now,until:until,resumePid:cur,resumeStartedAt:rd.phaseStartedAt||now};
    rd.inRecoveryMode=true; rd.pssIgnored=true; setSavedRoutines(rs);
    _sbState.cardId='gc-'+routineId; _sbState.originalPid=cur; activateRecoveryMode();
    return;
  }
  if(tier==='severe'){
    // Confirmed restart to Phase 1. Progress resets.
    var crashPid=cur;
    rd.activePhase='p1'; rd.startingPhase='p1'; rd.phaseStartedAt=now;
    rd.recovery=null; rd.inRecoveryMode=false;
    rd.recoveryReturn={ targetPid:(crashPid||'pei'), startedAt:now };
    rd.wscHistory=[]; rd.pssIgnored=true; setSavedRoutines(rs);
    var card=document.querySelector('.builder-card[data-card-id="gc-'+routineId+'"]');
    var pt=card&&card.querySelector('.phase-nav:not(.morning-phase-nav) .phase-tab[data-phase="p1"]');
    if(pt){ pt.click(); } else if(typeof renderPhaseShiftSuggestion==='function'){ renderPhaseShiftSuggestion(); }
    setTimeout(function(){ if(typeof _recJourneyOverlay==='function')_recJourneyOverlay(); var _w=document.querySelector('#myroutine-content .wsc'); if(_w&&typeof _mrrWscCard==='function'){var _rd=getSavedRoutines().find(function(x){return x.id===routineId;}); if(_rd){var _t=document.createElement('div');_t.innerHTML=_mrrWscCard(_rd);if(_t.firstElementChild)_w.replaceWith(_t.firstElementChild);}} },60);
    return;
  }
}
// Severe confirmation gate before a restart.
function _recConfirmSevere(routineId){
  var box=document.getElementById('wsc-sheet-box'); if(!box){ activateRecoveryTier(routineId,'severe'); return; }
  box.innerHTML=`
    <div class="wsc-handle"></div>
    <div class="wsc-result">
      <div class="wsc-result-icon">🤍</div>
      <div class="wsc-result-title">${t('rec_severe_title')}</div>
      <div class="wsc-result-msg">${t('rec_severe_msg')}</div>
      <button class="wsc-btn-anyway" onclick="closeWscSheet();activateRecoveryTier('${routineId}','severe')">${t('rec_severe_yes')}</button>
      <button class="wsc-btn-stay" onclick="closeWscSheet();activateRecoveryTier('${routineId}','medium')">${t('rec_severe_no')}</button>
    </div>`;
}
// Auto-resume a finished medium detour, freezing progress during the detour.
function _settleRecovery(r){
  if(!r||!r.recovery||(r.recovery.tier!=='medium'&&r.recovery.tier!=='mild')||!r.recovery.until)return false;
  if(_recNowISO()<r.recovery.until)return false;
  var pausedMs=Date.parse(r.recovery.until)-Date.parse(r.recovery.startedAt);
  var base=Date.parse(r.recovery.resumeStartedAt||r.phaseStartedAt||r.recovery.startedAt);
  r.phaseStartedAt=new Date(base+pausedMs).toISOString();
  r.activePhase=r.recovery.resumePid||'p3'; r.inRecoveryMode=false; r.recovery=null;
  return true;
}
function _recSweepSettle(){ try{ var rs=getSavedRoutines(); var ch=false; rs.forEach(function(r){ if(_settleRecovery(r))ch=true; }); if(ch)setSavedRoutines(rs); }catch(e){} }
function _recJourneyRank(pid){ return ({p1:1,p2:2,pei:3,p3:4,p4:5})[pid]||0; }
// Severe restart overlay: pearl 'recovery journey' ribbon on the REAL phases (progress advances),
// auto-clears once the user climbs back to the phase they crashed from.
function _recJourneyOverlay(){
  try{
    var myPage=document.getElementById('page-myroutine');
    if(!myPage||!myPage.classList.contains('active'))return;
    document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
      var cardId=card.dataset.cardId; if(!cardId||cardId==='gc-draft')return;
      var rid=cardId.replace('gc-','');
      var rs=getSavedRoutines(); var r=rs.find(function(x){return x.id===rid;});
      if(!r||!r.recoveryReturn||!r.recoveryReturn.targetPid)return;
      var cur=r.activePhase||r.startingPhase||'p1';
      if(_recJourneyRank(cur)>=_recJourneyRank(r.recoveryReturn.targetPid)){ delete r.recoveryReturn; setSavedRoutines(rs); return; }
      var hero=card.querySelector('.active-phase-area .phase-hero-box')||card.querySelector('.phase-panel .phase-hero-box');
      if(hero && !hero.classList.contains('rec-pearl')){
        hero.classList.add('rec-journey');
        if(!hero.querySelector('.rec-journey-ribbon')){
          var tgt=t('myr_ph'+r.recoveryReturn.targetPid.replace('p',''))||_mrrL('Ease-in','ค่อยๆ เริ่ม');
          var rib=document.createElement('div'); rib.className='rec-journey-ribbon';
          rib.textContent='🤍 '+_mrrL('Recovery journey — rebuilding to ','กำลังฟื้นฟูกลับสู่ ')+tgt;
          hero.insertBefore(rib, hero.firstChild);
        }
      }
    });
  }catch(e){}
}
// Re-applies the pearl recovery MODE on every render so it survives reload/nav.
// medium keeps activePhase as the real phase, so a plain re-render would show it instead.
function _recRestoreActive(){
  try{
    var myPage=document.getElementById('page-myroutine');
    if(!myPage||!myPage.classList.contains('active'))return;
    document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
      var cardId=card.dataset.cardId; if(!cardId||cardId==='gc-draft')return;
      var rid=cardId.replace('gc-','');
      var r=getSavedRoutines().find(function(x){return x.id===rid;});
      if(!r||!r.inRecoveryMode)return;
      if(card.querySelector('#sb-recovery-banner, .sb-recovery-banner'))return; // already in recovery UI
      _sbState.cardId=cardId;
      _sbState.originalPid=(r.recovery&&r.recovery.resumePid)||r.activePhase||'p3';
      activateRecoveryMode();
    });
  }catch(e){}
}

/* ═══ SUGGESTED PHASE SHIFT ═══ */

// Analyzes the last 4 WSC check scores and returns a suggestion level:
//   'stepback'  → 2+ consecutive scores ≥ 6 (significant stress)
//   'caution'   → 2+ consecutive scores ≥ 4 (mild/moderate stress)
//   null        → no action needed
// Barrier-stress score (0-8): irritation (q2, x2) + routine tolerance (q4) + dryness (q1).
// Breakouts (q3) are EXCLUDED - a treatment signal, not a barrier-damage signal.
function _wscBarrierScore(h){ if(!h)return 0; var sc={a:0,b:1,c:2}; return 2*(sc[h.q2]||0)+(sc[h.q4]||0)+(sc[h.q1]||0); }
// Unified recovery-severity suggestion merging weekly trend + daily streak.
// null | mild | medium. Severe is never auto - it is confirmed by the user at the gate.
function _recoverySeverity(r){ if(!r)return null; var pss=_detectPhaseShiftNeeded(r); if(pss==='stepback')return 'medium'; if(pss==='caution')return 'mild'; if(typeof _dscIrritatedStreak==='function'&&_dscIrritatedStreak(r))return 'mild'; return null; }
function _detectPhaseShiftNeeded(r){
  const hist=r&&r.wscHistory;
  if(!hist||!hist.length)return null;
  // Direction-aware: compare barrier-stress across the last up-to-3 weekly checks.
  const bs=hist.slice(-3).map(_wscBarrierScore);
  const cur=bs[bs.length-1];
  const prev=bs.length>=2?bs[bs.length-2]:null;
  const falling=(prev!=null)&&cur<prev;
  if(cur>=6&&prev!=null&&prev>=4) return 'stepback'; // sustained high barrier stress
  if(cur>=7) return 'stepback';                      // sharp spike
  if(cur>=4&&!falling) return 'caution';             // elevated and not already improving
  return null;
}

// Injects the phase shift suggestion card into the routine card on My Routine page.
function renderPhaseShiftSuggestion(){
  if(typeof _recSweepSettle==='function')_recSweepSettle();
  const myPage=document.getElementById('page-myroutine');
  if(!myPage||!myPage.classList.contains('active'))return;

  document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    if(card.querySelector('.pss-card'))return; // already injected
    const routineId=cardId.replace('gc-','');
    const routines=getSavedRoutines();
    const r=routines.find(function(x){return x.id===routineId;});
    if(!r)return;
    if(r.pssIgnored)return; // user dismissed — don't show again until next WSC

    const level=_detectPhaseShiftNeeded(r);
    if(!level)return;

    const el=document.createElement('div');
    el.className='pss-card pss-'+level;

    if(level==='caution'){
      el.innerHTML=`
        <div class="pss-head">
          <span class="pss-icon">🌿</span>
          <div>
            <div class="pss-title">${t('pss_caution_title')}</div>
            <div class="pss-tip">${t('pss_caution_tip')}</div>
          </div>
        </div>
        <div class="pss-msg">${t('pss_caution_msg')}</div>
        <div class="pss-actions">
          <button class="pss-btn-main" onclick="dismissPhaseShift('${routineId}',this);activateRecoveryTier('${routineId}','mild')">${t('pss_caution_btn')}</button>
          <button class="pss-btn-dismiss" onclick="dismissPhaseShift('${routineId}',this)">${t('pss_dismiss')}</button>
        </div>`;
    } else {
      el.innerHTML=`
        <div class="pss-head">
          <span class="pss-icon">🛡</span>
          <div>
            <div class="pss-title">${t('pss_stepback_title')}</div>
          </div>
        </div>
        <div class="pss-msg">${t('pss_stepback_msg')}</div>
        <div class="pss-actions">
          <button class="pss-btn-main" onclick="_pssActivateStepBack('${routineId}',this)">${t('pss_stepback_btn_yes')}</button>
          <button class="pss-btn-secondary" onclick="dismissPhaseShift('${routineId}',this)">${t('pss_stepback_btn_no')}</button>
        </div>`;
    }

    // Insert after journey strip / before builder-step-hd
    const hd=card.querySelector('.builder-step-hd');
    if(hd)card.insertBefore(el,hd);
    else card.prepend(el);
  });
}

function applyBarrierBanking(routineId,btn){
  try{
    var rs=getSavedRoutines(); var idx=rs.findIndex(function(r){return r.id===routineId;});
    if(idx<0){ if(typeof dismissPhaseShift==='function')dismissPhaseShift(routineId,btn); return; }
    var rd=rs[idx];
    var pid=rd.activePhase||rd.startingPhase||'p1';
    var focus= pid==='p4'?(rd.p4Focus||'aging'):(pid==='p3'?(rd.p3Focus||'renew'):'');
    var plan=(typeof DAY_PLANS!=='undefined')?(DAY_PLANS[focus?pid+'_'+focus:pid]||DAY_PLANS[pid]||DAY_PLANS.p1):null;
    var WK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']; var active=[];
    if(plan){ WK.forEach(function(d){ var dp=plan[d]; if(dp&&!dp.recovery&&(dp.retinal||dp.aha||dp.bha||dp.peel)) active.push(d); }); }
    var swap=active.slice(0,2); if(!swap.length)swap=['Tue'];
    var t=new Date(); t.setDate(t.getDate()+14);
    rd.barrierBankingUntil=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);
    rd.barrierBankingSwap=swap; rd.pssIgnored=true;
    setSavedRoutines(rs);
    var card=btn?btn.closest('.pss-card'):null;
    if(card){ card.innerHTML='<div class="pss-head"><span class="pss-icon">🤍</span><div><div class="pss-title">Recovery nights added</div><div class="pss-tip">We eased your next active nights into gentle recovery this week &amp; next.</div></div></div>'; card.classList.add('pss-applied'); setTimeout(function(){ if(card&&card.parentNode)card.parentNode.removeChild(card); },2400); }
    if(typeof window.gpCalRebuild==='function')window.gpCalRebuild();
    var tile=document.querySelector('.gp-cal-mount .gp-cal-cell.today'); if(tile)setTimeout(function(){tile.click();},140);
  }catch(e){ if(typeof dismissPhaseShift==='function')dismissPhaseShift(routineId,btn); }
}
function dismissPhaseShift(routineId,btn){
  // Mark as ignored so it won't reappear until next WSC clears it
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(x){return x.id===routineId;});
  if(idx!==-1){routines[idx].pssIgnored=true;setSavedRoutines(routines);}
  // Remove card from DOM
  const card=btn?btn.closest('.pss-card'):null;
  if(card)card.remove();
}

function _pssActivateStepBack(routineId,btn){
  dismissPhaseShift(routineId,btn);
  const cardId='gc-'+routineId;
  const card=document.querySelector('.builder-card[data-card-id="'+cardId+'"]');
  if(!card)return;
  const phasePanel=card.querySelector('.phase-panel');
  const currentPid=phasePanel?phasePanel.dataset.pid:'p3';
  _sbState.cardId=cardId;
  _sbState.originalPid=currentPid;
  activateRecoveryMode();
}

/* ═══ WEEKLY SKIN CHECK ═══ */
const _WSC_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const _wscState = {routineId:null, answers:{q1:null,q2:null,q3:null,q4:null}};

function _wscLastKey(routineId){ return 'gp_wsc_last_'+routineId; }

function _wscIsDue(routineId){
  if(!routineId||routineId==='draft')return false;
  try{
    // Never show before 7 days from routine creation — even on first-ever check
    const routines=getSavedRoutines();
    const r=routines.find(function(x){return x.id===routineId;});
    if(!r)return false;
    const createdAt=r.createdAt?new Date(r.createdAt).getTime():null;
    if(createdAt&&(Date.now()-createdAt)<_WSC_INTERVAL_MS)return false;
    // After the first 7 days, check if another 7 days have passed since last check
    const last=localStorage.getItem(_wscLastKey(routineId));
    if(!last)return true; // past 7-day minimum, never checked — show now
    return (Date.now()-parseInt(last,10))>=_WSC_INTERVAL_MS;
  }catch(e){return false;}
}

function _wscMarkDone(routineId){
  try{localStorage.setItem(_wscLastKey(routineId),Date.now().toString());}catch(e){}
}
// Whole days until the next weekly check is due (0 = due now). Counts from last check, or routine creation.
function _wscDaysLeft(routineId){
  try{
    var r=getSavedRoutines().find(function(x){return x.id===routineId;}); if(!r)return 0;
    var last=localStorage.getItem(_wscLastKey(routineId));
    var base=last?parseInt(last,10):(r.createdAt?new Date(r.createdAt).getTime():Date.now());
    return Math.max(0,Math.ceil((base+_WSC_INTERVAL_MS-Date.now())/86400000));
  }catch(e){return 0;}
}

// Generates a 1-sentence explanation of why the user is in their current phase.
function _generatePhaseExplanation(r){
  if(!r)return '';
  const a=r.answers||{};
  const inRecovery=!!r.inRecoveryMode;
  const phase=r.activePhase||'p1';
  if(inRecovery) return t('why_recovery');
  if(phase==='p1'){
    if(a.barrierCondition===t('o_very_damaged'))      return t('why_p1_damaged');
    if(a.currentIrritation===t('o_irritation_yes'))   return t('why_p1_reacting');
    if(a.sensitivity===t('o_high'))                   return t('why_p1_sensitive');
    if((a.skinTypes||[]).includes(t('o_reactive')))   return t('why_p1_sensitive');
    return t('why_p1_default');
  }
  if(phase==='p2'){
    return r.startingPhase==='p2'?t('why_p2_skipped'):t('why_p2_progressed');
  }
  if(phase==='p3'){
    return a.activeExperience===t('o_exp_regular')&&r.startingPhase==='p3'?t('why_p3_experienced'):t('why_p3_progressed');
  }
  return t('why_p4_progressed');
}

/* ═══ PHASE SUB-STATE SYSTEM ═══ */
// NOTE: the canonical _getPhaseSubStateLevel / _getPhaseSubState / _getPhaseSubStateTip /
// _injectPhaseSubStateBadge live once, below renderJourneyStrip. A duplicate copy that used to
// sit here was dead (JS function-declaration hoisting made the lower copy win) and was removed.

// Renders the journey strip showing "Day X · Phase Y" at the top of each saved routine card.
// Shows "Recovery Mode" when the user is in recovery. Never shown for draft routines.
function renderJourneyStrip(){
  // Only inject into My Routine page cards — never the builder result
  const myPage=document.getElementById('page-myroutine');
  if(!myPage)return;
  document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    // Remove old strip so it re-renders fresh on every renderMyRoutines call
    const oldStrip=card.querySelector('.js-strip');if(oldStrip)oldStrip.remove();
    const routineId=cardId.replace('gc-','');
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r)return;
    // Fall back to createdAt for routines saved before phaseStartedAt was introduced
    const _startDate=r.phaseStartedAt||r.createdAt;
    if(!_startDate)return;

    const inRecovery=!!r.inRecoveryMode;
    const activePid=r.activePhase||'p1';
    const days=Math.max(1,Math.floor((Date.now()-new Date(_startDate).getTime())/(1000*60*60*24))+1);
    const weeks=Math.ceil(days/7);

    // Phase icons
    const _phIcons={p1:'🛡',p2:'💧',pei:'🌱',p3:'✨',p4:'🌿'};
    let icon,dayText,subText,extraClass='';
    if(inRecovery){
      icon='🌿';
      dayText=t('js_ctx_recovery')+' · '+t('js_week')+' '+weeks;
      subText=t('js_recovery_sub');
      extraClass='recovery';
    } else {
      const ctx=t('js_ctx_'+activePid)||('Phase '+activePid.replace('p',''));
      icon=_phIcons[activePid]||'🗓';
      const _stripFocus=(activePid==='p4')?(r.p4Focus||'aging'):undefined;
      const timeLabel=_getPhaseSubState(activePid,days,_stripFocus);
      dayText=ctx+' · '+timeLabel;
      const _tip=_getPhaseSubStateTip(activePid,days,_stripFocus);
      subText=t('js_week')+' '+weeks+' · '+t('js_day')+' '+days+(_tip?' · '+_tip:'');
    }

    const whyText=_generatePhaseExplanation(r);
    const whyId='js-why-'+routineId;

    const strip=document.createElement('div');
    strip.className='js-strip '+extraClass;
    strip.innerHTML=`
      <div class="js-strip-icon">${icon}</div>
      <div style="flex:1">
        <div class="js-strip-day">${dayText}</div>
        <div class="js-strip-phase">${subText}</div>
      </div>
      ${whyText?`<button class="js-why-btn" onclick="toggleWhyExplanation('${whyId}',this)" aria-label="${t('why_btn')}">ℹ</button>`:''}`;

    if(whyText){
      const whyRow=document.createElement('div');
      whyRow.id=whyId;
      whyRow.className='js-why-row';
      whyRow.style.display='none';
      whyRow.textContent=whyText;
      strip.appendChild(whyRow);
    }

    // Insert before the builder-step-hd
    const hd=card.querySelector('.builder-step-hd');
    if(hd)card.insertBefore(strip,hd);
    else card.prepend(strip);
  });
}

/* ═══ PHASE SUB-STATE SYSTEM ═══ */
// Thresholds: p1-p3 use 7/21 days, p4 uses 14/35 (longer maintenance); aging uses 21/56
function _getPhaseSubStateLevel(pid,days,focus){
  if(pid==='p4'&&focus==='aging')return days<=21?1:days<=56?2:3;
  const th=pid==='p4'?[14,35]:[7,21];
  return days<=th[0]?1:days<=th[1]?2:3;
}
// Returns the emotional stage label for the strip main line
// t() returns the key itself for a missing string, so an undefined sub-state (e.g. the new
// Ease-in phase) would otherwise render the raw key. _tv() treats "key came back unchanged" as absent.
function _tv(k){const v=t(k);return (v&&v!==k)?v:null;}
function _getPhaseSubState(pid,days,focus){
  const lv=_getPhaseSubStateLevel(pid,days,focus);
  if(pid==='p4'&&focus){
    return _tv('js_sub_p4_'+focus+'_'+lv)||_tv('js_sub_'+pid+'_'+lv)||t('js_stable');
  }
  return _tv('js_sub_'+pid+'_'+lv)||t('js_stable');
}
// Returns the contextual tip shown as the secondary line
function _getPhaseSubStateTip(pid,days,focus){
  const lv=_getPhaseSubStateLevel(pid,days,focus);
  if(pid==='p4'&&focus){
    return _tv('js_sub_p4_'+focus+'_'+lv+'_tip')||_tv('js_sub_'+pid+'_'+lv+'_tip')||'';
  }
  return _tv('js_sub_'+pid+'_'+lv+'_tip')||'';
}
// Injects a small sub-state badge chip into a phase panel card header
function _injectPhaseSubStateBadge(card,pid){
  const _startDate=(function(){
    const rid=card.dataset.cardId&&card.dataset.cardId.replace('gc-','');
    const r=rid?getSavedRoutines().find(function(x){return x.id===rid;}):null;
    return r?(r.phaseStartedAt||r.createdAt):null;
  })();
  if(!_startDate)return;
  const days=Math.max(1,Math.floor((Date.now()-new Date(_startDate).getTime())/(1000*60*60*24))+1);
  const _rid=card.dataset.cardId&&card.dataset.cardId.replace('gc-','');
  const _r=_rid?getSavedRoutines().find(function(x){return x.id===_rid;}):null;
  const focus=(pid==='p4')?(_r&&_r.p4Focus||'aging'):undefined;
  const label=_getPhaseSubState(pid,days,focus);
  if(!label||label===t('js_stable'))return;
  // Remove existing badge if any
  const old=card.querySelector('.js-substate-badge');if(old)old.remove();
  const badge=document.createElement('span');
  badge.className='js-substate-badge';
  badge.textContent=label;
  // Insert inside the active phase panel header, after ph-duration
  const dur=card.querySelector('.phase-panel.active .ph-duration');
  if(dur)dur.insertAdjacentElement('afterend',badge);
}

/* ═══ CHECK-IN SYSTEM ═══ */
function _getTodayDate(){
  const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function _hasCheckedInToday(r){
  return !!(r.checkinHistory&&r.checkinHistory.includes(_getTodayDate()));
}
function _getCheckinStreak(r){
  if(!r.checkinHistory||!r.checkinHistory.length)return 0;
  const history=[...r.checkinHistory].sort();
  const today=_getTodayDate();
  let streak=0;
  // Build streak backwards from yesterday (or today if checked in)
  const startFrom=history.includes(today)?today:null;
  let check=new Date();
  if(!startFrom)check.setDate(check.getDate()-1);
  for(let i=0;i<90;i++){
    const ds=check.getFullYear()+'-'+String(check.getMonth()+1).padStart(2,'0')+'-'+String(check.getDate()).padStart(2,'0');
    if(history.includes(ds)){streak++;check.setDate(check.getDate()-1);}
    else break;
  }
  return streak;
}
function _getMissedDays(r){
  if(!r.checkinHistory||!r.checkinHistory.length)return 0;
  const today=_getTodayDate();
  if(r.checkinHistory.includes(today))return 0;
  const sorted=[...r.checkinHistory].sort();
  const last=sorted[sorted.length-1];
  const lastDate=new Date(last+'T12:00:00');
  const todayDate=new Date(today+'T12:00:00');
  const diff=Math.round((todayDate-lastDate)/(1000*60*60*24));
  return Math.max(0,diff-1);
}
/* Was the routine logged on a SPECIFIC date? checkinHistory already stores completed nights
   as 'YYYY-MM-DD', so per-date completion needs no new data model. _hasCheckedInToday stays as
   the today-only shorthand; anything date-aware should use this instead. */
function _hasCheckedInOn(r,iso){
  if(!r||!iso) return false;
  return !!(r.checkinHistory && r.checkinHistory.indexOf(String(iso).slice(0,10))!==-1);
}
/* The date the user is currently looking at on a routine card (calendar selection), else today. */
function _gpCardDateISO(card){
  var iso=card&&card.dataset?card.dataset.gpSelIso:null;
  if(iso) return String(iso).slice(0,10);
  return (typeof _getTodayDate==='function')?_getTodayDate():'';
}
function logCheckin(routineId){
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(x){return x.id===routineId;});
  if(idx===-1)return;
  const today=_getTodayDate();
  if(!routines[idx].checkinHistory)routines[idx].checkinHistory=[];
  if(!routines[idx].checkinHistory.includes(today)){
    routines[idx].checkinHistory.push(today);
    setSavedRoutines(routines);
  }
  const card=document.querySelector('#page-myroutine .builder-card[data-card-id="gc-'+routineId+'"]');
  if(card)_injectCheckinCard(card,routines[idx]);
}
function _injectCheckinCard(card,r){
  const old=card.querySelector('.gp-checkin-wrap');if(old)old.remove();
  const routineId=r.id;
  // F4: logging always writes TODAY, so the card must only offer to log when today is what is on
  // screen. A future night cannot have been done; a past night is shown read-only so the streak
  // stays an honest count rather than something editable by browsing.
  const _viewISO=(typeof _gpCardDateISO==='function')?_gpCardDateISO(card):null;
  const _todayISO=(typeof _getTodayDate==='function')?_getTodayDate():null;
  if(_viewISO&&_todayISO&&_viewISO!==_todayISO){
    if(_viewISO>_todayISO) return;                       // future night - nothing to log
    const _wasDone=(typeof _hasCheckedInOn==='function')&&_hasCheckedInOn(r,_viewISO);
    const _pw=document.createElement('div'); _pw.className='gp-checkin-wrap';
    _pw.innerHTML='<div class="gp-checkin-card past'+(_wasDone?' done':'')+'">'+
      '<span class="gp-checkin-check">'+(_wasDone?'\u2713':'\u25CB')+'</span>'+
      '<span class="gp-checkin-done-text">'+t6(_wasDone?'checkin_past_done':'checkin_past_missed')+'</span></div>';
    const _eve=card.querySelector('.mrr-evening');
    if(_eve){_eve.insertAdjacentElement('afterend',_pw);}else{card.appendChild(_pw);}
    return;
  }
  const doneToday=_hasCheckedInToday(r);
  const streak=_getCheckinStreak(r);
  const missed=_getMissedDays(r);
  let inner='';
  // Missed-days note moved into the Weekly Skin Check card (see _mrrWscCard).
  if(doneToday){
    const streakHtml=streak>=2?` <span class="gp-checkin-streak">${t6('checkin_streak').replace('{n}',streak)}</span>`:'';
    inner+=`<div class="gp-checkin-card done">
      <span class="gp-checkin-check">✓</span>
      <span class="gp-checkin-done-text">${t6('checkin_done')}${streakHtml}</span>
    </div>`;
  } else {
    inner+=`<div class="gp-checkin-card" onclick="(typeof openDscSheet==='function'?openDscSheet:logCheckin)('${routineId}')">
      <div class="gp-checkin-icon">🌙</div>
      <div class="gp-checkin-body">
        <div class="gp-checkin-title">${t6('checkin_title')}</div>
        <div class="gp-checkin-sub">${t6('checkin_sub')}</div>
      </div>
      <button class="gp-checkin-btn" onclick="event.stopPropagation();(typeof openDscSheet==='function'?openDscSheet:logCheckin)('${routineId}')">${t6('checkin_btn')}</button>
    </div>`;
  }
  const wrap=document.createElement('div');
  wrap.className='gp-checkin-wrap';
  wrap.innerHTML=inner;
  // My Routine redesign: place the check-in UNDER the routine steps (after the evening block).
  const eveBlock=card.querySelector('.mrr-evening');
  if(eveBlock){eveBlock.insertAdjacentElement('afterend',wrap);return;}
  const jsStrip=card.querySelector('.js-strip');
  if(jsStrip)jsStrip.insertAdjacentElement('afterend',wrap);
  else{const hd=card.querySelector('.builder-step-hd');if(hd)hd.insertAdjacentElement('afterend',wrap);else card.prepend(wrap);}
}
function renderCheckinCards(){
  const myPage=document.getElementById('page-myroutine');
  if(!myPage)return;
  document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    const routineId=cardId.replace('gc-','');
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r)return;
    _injectCheckinCard(card,r);
  });
}

/* ═══ DAILY SKIN CHECK (DSC) ═══
   A fast 2-question check shown before the evening routine. It adjusts TONIGHT ONLY.
   It never changes phase, never touches the Weekly Skin Check, and never auto-activates
   Step Back (it can only SUGGEST it). Completing a DSC also logs the daily streak via
   logCheckin() — DSC IS the daily check-in, not a second competing action. */
const _dscState={routineId:null, answers:{q1:null,q2:null}};
function _dscLastKey(routineId){ return 'gp_dsc_last_'+routineId; }
// Daily cadence: due if not completed today, routine is real, and not already in recovery mode.
function _dscIsDue(routineId){
  if(!routineId||routineId==='draft')return false;
  try{
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r)return false;
    if(r.inRecoveryMode)return false;                 // recovery already keeps tonight gentle
    const last=localStorage.getItem(_dscLastKey(routineId));
    if(!last)return true;                             // never done → due (incl. first night, by design)
    return last!==_getTodayDate();                    // due once per calendar day
  }catch(e){return false;}
}
function _dscMarkDone(routineId){
  try{localStorage.setItem(_dscLastKey(routineId),_getTodayDate());}catch(e){}
}
// Persist today's skin-state answer on the routine (capped 14-day history) — signal only, never phase.
function _dscHistoryPush(routineId,reactivity,q2){
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(x){return x.id===routineId;});
  if(idx===-1)return;
  const today=_getTodayDate();
  const hist=(routines[idx].dscHistory||[]).filter(function(e){return e.date!==today;});
  hist.push({date:today,reactivity:reactivity,q2:q2});
  while(hist.length>14)hist.shift();
  routines[idx].dscHistory=hist;
  routines[idx].dscToday={date:today,reactivity:reactivity,q2:q2};
  setSavedRoutines(routines);
}
// Step Back gate: 2 of the last 3 DSC days were "irritated" (reactivity 2). Suggestion only.
function _dscIrritatedStreak(r){
  if(!r||!r.dscHistory||!r.dscHistory.length)return false;
  const last3=r.dscHistory.slice(-3);
  return last3.filter(function(e){return e.reactivity>=2;}).length>=2;
}
// Pure resolver: (reactivity 0/1/2, q2 'balanced'|'dry'|'oily') → tonight-only adjustment object.
// reactivity 2 (irritated) → barrier night: suppress all of tonight's actives + hydration + warn.
// reactivity 1 (sensitive) → soften: skip tonight's single scheduled active + hydration.
// dry (calm)               → hydration boost only; actives KEPT.
// oily (calm)              → keep tonight lighter (no added richness); actives KEPT; no new actives.
function _dscResolve(reactivity,q2){
  const dryness=q2==='dry'?1:0;
  const oil=q2==='oily'?1:0;
  let tonightState='normal',activeReduce='none',warn=false;
  if(reactivity>=2){tonightState='barrier';activeReduce='suppress';warn=true;}
  else if(reactivity>=1){tonightState='soften';activeReduce='buffer';}
  const hydrationBoost=(dryness===1)||(reactivity>=1);
  const keepLight=(oil===1)&&(reactivity===0);
  return {reactivity:reactivity,dryness:dryness,oil:oil,tonightState:tonightState,activeReduce:activeReduce,hydrationBoost:hydrationBoost,keepLight:keepLight,warn:warn};
}

// ── DSC overlay (cloned from the WSC sheet; 2 questions) ──
function openDscSheet(routineId){
  _dscState.routineId=routineId;
  _dscState.answers={q1:null,q2:null};
  const ov=_dscGetOrCreateOverlay();
  _renderDscQuestions();
  ov.style.display='flex';
}
function closeDscSheet(){
  const ov=document.getElementById('dsc-sheet-overlay');
  if(ov)ov.style.display='none';
}
function _dscGetOrCreateOverlay(){
  let ov=document.getElementById('dsc-sheet-overlay');
  if(!ov){
    ov=document.createElement('div');
    ov.id='dsc-sheet-overlay';
    ov.className='sb-sheet-overlay'; // reuse existing overlay style
    ov.style.display='none';
    ov.addEventListener('click',function(e){if(e.target===ov)closeDscSheet();});
    const sheet=document.createElement('div');
    sheet.id='dsc-sheet-box';
    sheet.className='wsc-sheet';
    ov.appendChild(sheet);
    document.body.appendChild(ov);
  }
  return ov;
}
function _renderDscQuestions(){
  const all=_dscState.answers;
  const ready=all.q1&&all.q2;
  function optRow(q,key,label){
    const sel=_dscState.answers[q]===key?'selected':'';
    const m=String(label).match(/^([\p{Extended_Pictographic}‍️]+)\s*([\s\S]*)$/u);
    const emoji=m?m[1]:''; const txt=m?m[2]:label;
    return `<div class="wsc-option ${sel}" onclick="dscSelectAnswer('${q}','${key}')">${emoji?`<span class="dsc-opt-ic">${emoji}</span>`:''}<span class="dsc-opt-lb">${txt}</span></div>`;
  }
  document.getElementById('dsc-sheet-box').innerHTML=`
    <div class="wsc-handle"></div>
    <div class="wsc-title">${t('dsc_sheet_title')}</div>
    <div class="wsc-sub" style="font-size:.78rem;color:#999;margin:-4px 0 12px;text-align:center;line-height:1.4">${t('dsc_sheet_sub')}</div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="dsc-qnum">1</span>${t('dsc_q1_label')}</div>
      <div class="wsc-options">
        ${optRow('q1','a',t('dsc_q1_a'))}${optRow('q1','b',t('dsc_q1_b'))}${optRow('q1','c',t('dsc_q1_c'))}
      </div>
    </div>
    <div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="dsc-qnum">2</span>${t('dsc_q2_label')}</div>
      <div class="wsc-options">
        ${optRow('q2','a',t('dsc_q2_a'))}${optRow('q2','b',t('dsc_q2_b'))}${optRow('q2','c',t('dsc_q2_c'))}
      </div>
    </div>
    <div class="wsc-footer">
      <button class="wsc-btn-submit" ${ready?'':'disabled'} onclick="dscApply()">${t('dsc_btn_apply')}</button>
      <button class="wsc-btn-skip" onclick="_dscSkip()">${t('dsc_btn_skip')}</button>
    </div>`;
}
function dscSelectAnswer(q,key){
  const box=document.getElementById('dsc-sheet-box');
  const scrollTop=box?box.scrollTop:0;
  _dscState.answers[q]=key;
  _renderDscQuestions();
  if(box)box.scrollTop=scrollTop;
}
function dscApply(){
  const routineId=_dscState.routineId;
  const reactivity={a:0,b:1,c:2}[_dscState.answers.q1]??0;
  const q2={a:'balanced',b:'dry',c:'oily'}[_dscState.answers.q2]||'balanced';
  _dscMarkDone(routineId);
  _dscHistoryPush(routineId,reactivity,q2);
  if(typeof logCheckin==='function')logCheckin(routineId); // DSC IS the daily check-in → updates streak
  closeDscSheet();
  // Re-render My Routine so tonight's adjustment + banner appear and the check-in card updates.
  if(typeof renderMyRoutines==='function')renderMyRoutines();
  // Suggest Step Back ONLY if 2-of-3 recent DSC days were irritated (suggestion, never auto-activate).
  try{
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(r&&!r.inRecoveryMode&&_dscIrritatedStreak(r)&&typeof _dscShowStepBackSuggestion==='function')_dscShowStepBackSuggestion(routineId);
  }catch(e){}
}
function _dscSkip(){
  _dscMarkDone(_dscState.routineId); // mark done so it won't re-prompt today; no streak logged on a skip
  closeDscSheet();
}
// Auto-prompt before the evening routine. Weekly Skin Check takes precedence (one sheet/evening);
// skipped automatically when in recovery (via _dscIsDue) or already done today.
function checkAndShowDscPrompt(){
  const myPage=document.getElementById('page-myroutine');
  if(!myPage||!myPage.classList.contains('active'))return;
  const existing=document.getElementById('dsc-sheet-overlay');
  if(existing&&existing.style.display==='flex')return;            // already open — don't re-open
  const cards=document.querySelectorAll('#page-myroutine .builder-card[data-card-id]');
  for(let i=0;i<cards.length;i++){
    const cardId=cards[i].dataset.cardId;
    if(!cardId||cardId==='gc-draft')continue;
    const routineId=cardId.replace('gc-','');
    if(typeof _wscIsDue==='function'&&_wscIsDue(routineId))continue; // weekly check wins tonight
    if(!_dscIsDue(routineId))continue;
    openDscSheet(routineId);
    break;                                                          // one sheet at a time
  }
}
// Gentle Step Back suggestion (2-of-3 irritated). Reuses the existing manual step-back flow.
// NEVER auto-activates recovery — the user must tap "Ease into recovery".
function _dscShowStepBackSuggestion(routineId){
  const ov=_dscGetOrCreateOverlay();
  const box=document.getElementById('dsc-sheet-box');
  if(!box)return;
  box.innerHTML=`
    <div class="wsc-handle"></div>
    <div class="wsc-result">
      <div class="wsc-result-icon">🛡</div>
      <div class="wsc-result-title">${t('dsc_sb_title')}</div>
      <div class="wsc-result-msg">${t('dsc_sb_msg')}</div>
      <button class="wsc-btn-stay" onclick="closeDscSheet();_wscTriggerStepBack('${routineId}')">${t('dsc_sb_btn_yes')}</button>
      <button class="wsc-btn-anyway" onclick="closeDscSheet()">${t('dsc_sb_btn_no')}</button>
    </div>`;
  ov.style.display='flex';
}

/* ═══ MISSED-DAYS CATCH-UP (re-sync) ═══
   Shown when the user returns after a real gap (≥3 missed daily check-ins). Instead of trusting
   stale progress, a short current-state check RE-SYNCS everything:
     1) RESETS the weekly clock (_wscMarkDone) → next weekly is a fresh 7 days from now.
     2) Closes the gap (logs today) so missed-days resets to 0.
     3) Re-baselines progress: writes a FRESH wscHistory entry from how the skin is NOW, so the
        "How it's going" bar reads current reality (a stale "Controlled" drops if the concern regressed).
     4) Adjusts the routine to current skin: soften/barrier tonight via the DSC signal; if irritated,
        OFFERS recovery (never auto-activates — the user chooses, mirroring the DSC step-back). */
const _catchupState={routineId:null, answers:{q1:null,q2:null}};
function openCatchupSheet(routineId){
  _catchupState.routineId=routineId;
  _catchupState.answers={q1:null,q2:null};
  const ov=_catchupGetOrCreateOverlay();
  _renderCatchupQuestions();
  ov.style.display='flex';
}
function closeCatchupSheet(){const ov=document.getElementById('catchup-sheet-overlay');if(ov)ov.style.display='none';}
function _catchupGetOrCreateOverlay(){
  let ov=document.getElementById('catchup-sheet-overlay');
  if(!ov){
    ov=document.createElement('div');
    ov.id='catchup-sheet-overlay';
    ov.className='sb-sheet-overlay';
    ov.style.display='none';
    ov.addEventListener('click',function(e){if(e.target===ov)closeCatchupSheet();});
    const sheet=document.createElement('div');
    sheet.id='catchup-sheet-box';
    sheet.className='wsc-sheet';
    ov.appendChild(sheet);
    document.body.appendChild(ov);
  }
  return ov;
}
function _renderCatchupQuestions(){
  const all=_catchupState.answers;
  const _rd=(typeof getSavedRoutines==='function')?getSavedRoutines().find(function(x){return x.id===_catchupState.routineId;}):null;
  const _missed=(_rd&&typeof _getMissedDays==='function')?_getMissedDays(_rd):0;
  const _cq=(_rd&&typeof _wscConcernQ==='function')?_wscConcernQ(_rd):{show:false};
  const ready=all.q1&&(!_cq.show||all.q2);
  const L=_mrrL;
  function optRow(q,key,label){
    const sel=all[q]===key?'selected':'';
    return `<div class="wsc-option ${sel}" onclick="catchupSelectAnswer('${q}','${key}')"><div class="wsc-option-dot"></div>${label}</div>`;
  }
  document.getElementById('catchup-sheet-box').innerHTML=`
    <div class="wsc-handle"></div>
    <div class="wsc-title">${L('Welcome back','ยินดีต้อนรับกลับ')}</div>
    <div class="wsc-sub" style="font-size:.78rem;color:#8A95A0;margin:-4px 0 12px;text-align:center;line-height:1.45">${L("It's been "+_missed+" days. Let's re-sync to how your skin is right now.","ห่างหายไป "+_missed+" วัน มาซิงค์ให้ตรงกับผิวคุณตอนนี้กันใหม่")}</div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">1</span>${L('How does your skin feel right now?','ตอนนี้ผิวรู้สึกอย่างไร?')}</div>
      <div class="wsc-options">
        ${optRow('q1','a',L('Calm & comfortable','สงบ & สบายผิว'))}${optRow('q1','b',L('A little off / unsettled','รู้สึกแปลก ๆ เล็กน้อย'))}${optRow('q1','c',L('Irritated / reactive','ระคายเคือง / ไวง่าย'))}
      </div>
    </div>
    ${_cq.show?`<div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">2</span>${_cq.label}</div>
      <div class="wsc-options">
        ${optRow('q2','a',_cq.opts[0])}${optRow('q2','b',_cq.opts[1])}${optRow('q2','c',_cq.opts[2])}
      </div>
    </div>`:''}
    <div class="wsc-footer">
      <button class="wsc-btn-submit" ${ready?'':'disabled'} onclick="catchupApply()">${L('Re-sync my routine','ซิงค์รูทีนใหม่')}</button>
      <button class="wsc-btn-skip" onclick="_catchupSkip()">${L('Not now','ไว้ก่อน')}</button>
    </div>`;
}
function catchupSelectAnswer(q,key){
  const box=document.getElementById('catchup-sheet-box');
  const scrollTop=box?box.scrollTop:0;
  _catchupState.answers[q]=key;
  _renderCatchupQuestions();
  if(box)box.scrollTop=scrollTop;
}
function _catchupSkip(){ closeCatchupSheet(); }
function catchupApply(){
  const routineId=_catchupState.routineId;
  const a=_catchupState.answers;
  const reactivity={a:0,b:1,c:2}[a.q1]??0;
  // 1) RESET the weekly clock — next weekly is a fresh 7 days from now.
  if(typeof _wscMarkDone==='function')_wscMarkDone(routineId);
  // 2) Close the gap + seed tonight's gentle adjustment (barrier if irritated, soften if off).
  if(typeof _dscMarkDone==='function')_dscMarkDone(routineId);
  if(typeof _dscHistoryPush==='function')_dscHistoryPush(routineId,reactivity,'balanced');
  if(typeof logCheckin==='function')logCheckin(routineId); // today counts → missed-days resets to 0
  // 3) Re-baseline progress — a FRESH weekly-history entry reflecting current skin.
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(x){return x.id===routineId;});
  if(idx!==-1){
    const rd=routines[idx];
    const score=reactivity===0?1:(reactivity===1?4:7);        // calm→good · off→mild · irritated→stress
    const w=reactivity===0?'a':(reactivity===1?'b':'c');       // feel proxy for the metric card
    const cq=(typeof _wscConcernQ==='function')?_wscConcernQ(rd):{show:false};
    const q5=cq.show?(a.q2||null):null;                        // concern-now → drives the progress bar
    const hist=rd.wscHistory||[];
    hist.push({date:new Date().toISOString(),score:score,q1:w,q2:w,q3:w,q4:w,q5:q5,focus:(rd.p3Focus||null),catchup:true});
    if(hist.length>4)hist.shift();
    rd.wscHistory=hist;
    delete rd.pssIgnored;            // re-evaluate phase-shift on next render
    delete rd.advanceSnoozedLen;     // clear stale advance snooze — progress has been re-based
    routines[idx]=rd;
    setSavedRoutines(routines);
  }
  closeCatchupSheet();
  if(typeof renderMyRoutines==='function')renderMyRoutines();
  // 4) If skin returned irritated, OFFER recovery (user chooses — never auto-activates).
  if(reactivity>=2){
    try{const r=getSavedRoutines().find(function(x){return x.id===routineId;});
      if(r&&!r.inRecoveryMode&&typeof _dscShowStepBackSuggestion==='function')setTimeout(function(){_dscShowStepBackSuggestion(routineId);},320);}catch(e){}
  }
}

function toggleWhyExplanation(id,btn){
  const row=document.getElementById(id);
  if(!row)return;
  const isOpen=row.style.display!=='none';
  row.style.display=isOpen?'none':'block';
  if(btn)btn.textContent=isOpen?'ℹ':t('why_hide');
  if(btn)btn.classList.toggle('active',!isOpen);
}

// Injects a one-line WSC status below the ph-duration on each visible phase card.
// Only shown on My Routine page. Updates on every render.
function updatePhaseCardWSCStatus(){
  const myPage=document.getElementById('page-myroutine');
  if(!myPage||!myPage.classList.contains('active'))return;
  document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    const routineId=cardId.replace('gc-','');
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r||!r.wscHistory||!r.wscHistory.length)return;
    const lastEntry=r.wscHistory[r.wscHistory.length-1];
    if(!lastEntry)return;
    const score=lastEntry.score;
    let statusHtml='';
    if(score<=2)     statusHtml='<div class="ph-wsc-status ok">✨ '+t('ph_wsc_ok')+'</div>';
    else if(score<=5)statusHtml='<div class="ph-wsc-status caution">🌿 '+t('ph_wsc_caution')+'</div>';
    else             statusHtml='<div class="ph-wsc-status stress">🛡 '+t('ph_wsc_stress')+'</div>';
    // Inject after each ph-duration in visible phase panels
    card.querySelectorAll('.ph-duration').forEach(function(el){
      if(el.nextElementSibling&&el.nextElementSibling.classList.contains('ph-wsc-status'))return;
      el.insertAdjacentHTML('afterend',statusHtml);
    });
  });
}

// Inject the weekly check banner into the correct builder-card
function checkAndShowWscBanner(){
  // Only show on My Routine page — not on the builder result
  const myPage=document.getElementById('page-myroutine');
  if(!myPage||!myPage.classList.contains('active'))return;
  // My Routine redesign: the top "Weekly Skin Check" progress card (.wsc) already provides the
  // check-in entry point, so skip the redundant in-card due-banner when it's present.
  if(document.querySelector('#myroutine-content .wsc'))return;
  document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    const routineId=cardId.replace('gc-','');
    if(!_wscIsDue(routineId))return;
    // Only inject once
    if(card.querySelector('.wsc-banner'))return;
    const banner=document.createElement('div');
    banner.className='wsc-banner';
    banner.innerHTML=`
      <div class="wsc-banner-icon">🌸</div>
      <div class="wsc-banner-content">
        <div class="wsc-banner-title">${t('wsc_banner_title')}</div>
        <div class="wsc-banner-sub">${t('wsc_banner_sub')}</div>
      </div>
      <button class="wsc-banner-btn" onclick="openWscSheet('${routineId}')">${t('wsc_banner_btn')}</button>`;
    // Insert at very top of card, before builder-step-hd
    const hd=card.querySelector('.builder-step-hd');
    if(hd)card.insertBefore(banner,hd);
    else card.prepend(banner);
  });
}

function openWscSheet(routineId){
  _wscState.routineId=routineId;
  _wscState.answers={q1:null,q2:null,q3:null,q4:null,q5:null};
  const ov=_wscGetOrCreateOverlay(); // create DOM elements first
  _renderWscQuestions();              // wsc-sheet-box now exists
  ov.style.display='flex';           // then show
}

function closeWscSheet(){
  const ov=document.getElementById('wsc-sheet-overlay');
  if(ov)ov.style.display='none';
  // #Progression — if a concern-advance was queued during this weekly check, offer it now (after the result).
  if(window._gpPendingAdvance){const _pa=window._gpPendingAdvance;window._gpPendingAdvance=null;
    setTimeout(function(){if(typeof _gpAdvanceNotice==='function')_gpAdvanceNotice(_pa.rid,_pa.from,_pa.to);},350);}
}

function _wscGetOrCreateOverlay(){
  let ov=document.getElementById('wsc-sheet-overlay');
  if(!ov){
    ov=document.createElement('div');
    ov.id='wsc-sheet-overlay';
    ov.className='sb-sheet-overlay'; // reuse existing overlay style
    ov.style.display='none';
    ov.addEventListener('click',function(e){if(e.target===ov)closeWscSheet();});
    const sheet=document.createElement('div');
    sheet.id='wsc-sheet-box';
    sheet.className='wsc-sheet';
    ov.appendChild(sheet);
    document.body.appendChild(ov);
  }
  return ov;
}

// Adaptive weekly question (q5) — appears ONLY in Phase 3 and asks about the user's ACTIVE concern,
// so the check-in tracks THAT concern's progress (not a fixed script). a=doing well … c=no change.
// Kept OUT of _wscScore (barrier composite) — it's a separate concern-progress signal.
function _wscConcernQ(rd){
  if(!rd) return {show:false};
  var pid=rd.activePhase||rd.startingPhase||'p1';
  if(pid!=='p3') return {show:false};
  var focus=rd.p3Focus||((typeof _inferP3Focus==='function'&&rd.answers)?_inferP3Focus(rd.answers):'clarity');
  var st=((rd.focusSubtype||{})[focus])||[];
  var L=_mrrL;
  if(focus==='clarity') return {show:true,focus:focus,
    label:L('How are your breakouts & congestion?','สิว & การอุดตันเป็นอย่างไรบ้าง?'),
    opts:[L('Clear / under control','เคลียร์ / ควบคุมได้'),L('A few, on and off','มีบ้างเป็นบางครั้ง'),L('Frequent / worse','บ่อย / แย่ลง')]};
  if(focus==='tone'){
    var lbl=(st.indexOf('pie')!==-1&&st.indexOf('pih')===-1)?L('How is the redness from old marks?','รอยแดงจากสิวเก่าเป็นอย่างไร?')
      :(st.indexOf('melasma')!==-1&&st.length===1)?L('How are your melasma patches?','ฝ้าเป็นอย่างไรบ้าง?')
      :L('How are your dark marks & tone?','รอยด่างดำ & สีผิวเป็นอย่างไร?');
    return {show:true,focus:focus,label:lbl,
      opts:[L('Noticeably fading','จางลงชัดเจน'),L('Slowly fading','ค่อย ๆ จางลง'),L('No change yet','ยังไม่เปลี่ยน')]};
  }
  return {show:true,focus:focus,
    label:L('How is your texture & firmness?','ผิวเรียบเนียน & กระชับเป็นอย่างไร?'),
    opts:[L('Smoother / firmer','เนียน / กระชับขึ้น'),L('A little better','ดีขึ้นเล็กน้อย'),L('No change yet','ยังไม่เปลี่ยน')]};
}
function _renderWscQuestions(){
  const all=_wscState.answers;
  const _rd=(typeof getSavedRoutines==='function')?getSavedRoutines().find(function(x){return x.id===_wscState.routineId;}):null;
  const _cq=_wscConcernQ(_rd);
  const allAnswered=all.q1&&all.q2&&all.q3&&all.q4&&(!_cq.show||all.q5);

  function optRow(q,key,label){
    const sel=_wscState.answers[q]===key?'selected':'';
    return `<div class="wsc-option ${sel}" onclick="wscSelectAnswer('${q}','${key}')"><div class="wsc-option-dot"></div>${label}</div>`;
  }

  document.getElementById('wsc-sheet-box').innerHTML=`
    <div class="wsc-handle"></div>
    <div class="wsc-title">${t('wsc_sheet_title')}</div>
    <div class="wsc-sub">${t('wsc_sheet_sub')}</div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">1</span>${t('wsc_q1_label')}</div>
      <div class="wsc-options">
        ${optRow('q1','a',t('wsc_q1_a'))}${optRow('q1','b',t('wsc_q1_b'))}${optRow('q1','c',t('wsc_q1_c'))}
      </div>
    </div>
    <div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">2</span>${t('wsc_q2_label')}</div>
      <div class="wsc-options">
        ${optRow('q2','a',t('wsc_q2_a'))}${optRow('q2','b',t('wsc_q2_b'))}${optRow('q2','c',t('wsc_q2_c'))}
      </div>
    </div>
    <div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">3</span>${t('wsc_q3_label')}</div>
      <div class="wsc-options">
        ${optRow('q3','a',t('wsc_q3_a'))}${optRow('q3','b',t('wsc_q3_b'))}${optRow('q3','c',t('wsc_q3_c'))}
      </div>
    </div>
    <div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">4</span>${t('wsc_q4_label')}</div>
      <div class="wsc-options">
        ${optRow('q4','a',t('wsc_q4_a'))}${optRow('q4','b',t('wsc_q4_b'))}${optRow('q4','c',t('wsc_q4_c'))}
      </div>
    </div>
    ${_cq.show?`<div class="wsc-divider"></div>
    <div class="wsc-question">
      <div class="wsc-q-label"><span class="wsc-qnum">5</span>${_cq.label}</div>
      <div class="wsc-options">
        ${optRow('q5','a',_cq.opts[0])}${optRow('q5','b',_cq.opts[1])}${optRow('q5','c',_cq.opts[2])}
      </div>
    </div>`:''}
    <div class="wsc-footer">
      <button class="wsc-btn-submit" ${allAnswered?'':'disabled'} onclick="wscSubmit()">${t('wsc_btn_submit')}</button>
      <button class="wsc-btn-skip" onclick="_wscSkip()">${t('wsc_btn_skip')}</button>
    </div>`;
}

function wscSelectAnswer(q,key){
  const box=document.getElementById('wsc-sheet-box');
  const scrollTop=box?box.scrollTop:0;
  _wscState.answers[q]=key;
  _renderWscQuestions();
  if(box)box.scrollTop=scrollTop;
}

function _wscScore(){
  const map={q1:{a:0,b:1,c:2},q2:{a:0,b:1,c:2},q3:{a:0,b:1,c:2},q4:{a:0,b:1,c:2}};
  return ['q1','q2','q3','q4'].reduce(function(s,q){return s+(map[q][_wscState.answers[q]]??0);},0);
}

function wscSubmit(){
  const score=_wscScore();
  const routineId=_wscState.routineId;
  _wscMarkDone(routineId);

  // Save score to history (last 4 checks) for trend detection
  const _routines=getSavedRoutines();
  const _ri=_routines.findIndex(function(x){return x.id===routineId;});
  if(_ri!==-1){
    const _hist=_routines[_ri].wscHistory||[];
    // Store per-question answers (q1 moisture, q2 irritation, q3 breakouts, q4 tolerance)
    // alongside the composite score so the My Routine progress card can show real per-metric trends.
    const _wa=_wscState.answers||{};
    _hist.push({date:new Date().toISOString(),score:score,q1:_wa.q1||null,q2:_wa.q2||null,q3:_wa.q3||null,q4:_wa.q4||null,q5:_wa.q5||null,focus:(_routines[_ri].p3Focus||null)});
    if(_hist.length>4)_hist.shift(); // keep last 4 only
    _routines[_ri].wscHistory=_hist;
    // Clear any existing phase-shift dismissal so next render re-evaluates
    delete _routines[_ri].pssIgnored;
    setSavedRoutines(_routines);
    // #Progression — if the active concern now reads Controlled and a next concern exists, QUEUE the
    // advance notice (shown after the weekly result is dismissed, in closeWscSheet). Never auto-advances.
    try{
      const _rAdv=_routines[_ri];
      if((_rAdv.activePhase||_rAdv.startingPhase)==='p3'&&typeof _journeyStage==='function'&&_journeyStage(_rAdv)===2){
        const _nx=(typeof _gpNextConcern==='function')?_gpNextConcern(_rAdv):null;
        const _hl=(_rAdv.wscHistory||[]).length;
        if(_nx&&_rAdv.advanceSnoozedLen!==_hl){window._gpPendingAdvance={rid:routineId,from:_rAdv.p3Focus,to:_nx};}
      }
    }catch(e){}
  }

  // Remove banner from card now that check is complete
  const card=document.querySelector('.builder-card[data-card-id="gc-'+routineId+'"]');
  if(card){const b=card.querySelector('.wsc-banner');if(b)b.remove();}

  // Refresh the My Routine Weekly Skin Check progress card in place with the new data.
  try{
    const _wscEl=document.querySelector('#myroutine-content .wsc');
    if(_wscEl&&typeof _mrrWscCard==='function'){
      const _rd=getSavedRoutines().find(function(x){return x.id===routineId;});
      if(_rd){const _tmp=document.createElement('div');_tmp.innerHTML=_mrrWscCard(_rd);const _fresh=_tmp.firstElementChild;if(_fresh)_wscEl.replaceWith(_fresh);}
    }
  }catch(e){}

  const box=document.getElementById('wsc-sheet-box');
  if(!box)return;

  const _bs=(typeof _wscBarrierScore==='function')?_wscBarrierScore(_wscState.answers):score;

  if(_bs<=3){
    // All good — confirm progression
    box.innerHTML=`
      <div class="wsc-handle"></div>
      <div class="wsc-result">
        <div class="wsc-result-icon">✨</div>
        <div class="wsc-result-title">${t('wsc_great_title')}</div>
        <div class="wsc-result-msg">${t('wsc_great_msg')}</div>
        <button class="wsc-btn-proceed" onclick="closeWscSheet()">${t('wsc_great_btn')}</button>
      </div>`;
  } else if(_bs<=5){
    // Mild concerns — suggest barrier banking nights
    box.innerHTML=`
      <div class="wsc-handle"></div>
      <div class="wsc-result">
        <div class="wsc-result-icon">🌿</div>
        <div class="wsc-result-title">${t('wsc_caution_title')}</div>
        <div class="wsc-result-msg">${t('wsc_caution_msg')}</div>
        <div class="wsc-result-tip">💡 ${t('wsc_caution_tip')}</div>
        <button class="wsc-btn-stay" onclick="closeWscSheet()">${t('wsc_caution_btn')}</button>
      </div>`;
  } else {
    // High barrier stress — confirm severity, then route to the matching pearl recovery tier.
    const _r=getSavedRoutines().find(function(x){return x.id===routineId;});
    const _curPid=(_r&&(_r.activePhase||_r.startingPhase))||'p1';
    if(_curPid==='p1'){
      box.innerHTML=`
        <div class="wsc-handle"></div>
        <div class="wsc-result">
          <div class="wsc-result-icon">🤍</div>
          <div class="wsc-result-title">${t('wsc_gentle_title')}</div>
          <div class="wsc-result-msg">${t('wsc_gentle_msg')}</div>
          <button class="wsc-btn-stay" onclick="closeWscSheet();activateRecoveryTier('${routineId}','mild')">${t('rec_gate_mild_btn')}</button>
          <button class="wsc-btn-anyway" onclick="closeWscSheet()">${t('wsc_gentle_btn')}</button>
        </div>`;
    } else {
      box.innerHTML=`
        <div class="wsc-handle"></div>
        <div class="wsc-result">
          <div class="wsc-result-icon">🤍</div>
          <div class="wsc-result-title">${t('rec_gate_title')}</div>
          <div class="wsc-result-msg">${t('rec_gate_msg')}</div>
          <button class="wsc-btn-stay" onclick="closeWscSheet();activateRecoveryTier('${routineId}','medium')">${t('rec_gate_medium')}</button>
          <button class="wsc-btn-skip" onclick="_recConfirmSevere('${routineId}')">${t('rec_gate_severe')}</button>
          <button class="wsc-btn-anyway" onclick="closeWscSheet()">${t('rec_gate_dismiss')}</button>
        </div>`;
    }
  }
}

function _wscSkip(){
  // Mark as done so it won't show again for 7 days
  _wscMarkDone(_wscState.routineId);
  closeWscSheet();
  const card=document.querySelector('.builder-card[data-card-id="gc-'+_wscState.routineId+'"]');
  if(card){const b=card.querySelector('.wsc-banner');if(b)b.remove();}
}

function _wscTriggerStepBack(routineId){
  closeWscSheet();
  // Seed _sbState and activate recovery mode — reuses the existing step-back system
  const cardId='gc-'+routineId;
  const card=document.querySelector('.builder-card[data-card-id="'+cardId+'"]');
  if(!card)return;
  const phasePanel=card.querySelector('.phase-panel');
  const currentPid=phasePanel?phasePanel.dataset.pid:'p3';
  _sbState.cardId=cardId;
  _sbState.originalPid=currentPid;
  activateRecoveryMode();
}

/* ═══ PHASE STATE AUTO-SAVE + RESTORE ═══ */

// Silently writes activePhase + inRecoveryMode to the saved routine in localStorage.
// Called automatically on every phase switch and recovery mode change — no user action needed.
function _gpAutoSavePhaseState(cardId,pid,inRecovery){
  if(window._gpCalPreviewing)return; /* calendar browsing is view-only */
  if(!cardId||cardId==='gc-draft')return; // unsaved draft — nothing to persist
  const routineId=cardId.replace('gc-','');
  const routines=getSavedRoutines();
  const idx=routines.findIndex(r=>r.id===routineId);
  if(idx===-1)return; // routine not yet saved to localStorage — skip silently
  // Early return from a mild/medium recovery: freeze progress by ACTUAL elapsed, then clear the window.
  var _didRecoveryExit=false;
  if(!inRecovery && routines[idx].recovery){
    var _rec=routines[idx].recovery;
    if(_rec.tier==='mild'||_rec.tier==='medium'){
      var _el=Date.now()-Date.parse(_rec.startedAt);
      var _bs=Date.parse(_rec.resumeStartedAt||routines[idx].phaseStartedAt||_rec.startedAt);
      routines[idx].phaseStartedAt=new Date(_bs+Math.max(0,_el)).toISOString();
    }
    routines[idx].recovery=null;
    _didRecoveryExit=true;
  }
  const prevPhase=routines[idx].activePhase;
  routines[idx].activePhase=pid;
  routines[idx].inRecoveryMode=!!inRecovery;
  // Only update phaseStartedAt when the phase genuinely changes — not on page-load restores
  // Skip reset when returning from recovery (phaseStartedAt was already adjusted above)
  if(pid!==prevPhase && !_didRecoveryExit) routines[idx].phaseStartedAt=new Date().toISOString();
  setSavedRoutines(routines);
}

// Called after every DOM render (via attachDayInteractions).
// Reads each visible card's saved phase state and silently restores it —
// bypassing the Skin Readiness Gate because this is restoration, not new progression.
function restorePhaseState(){
  document.querySelectorAll('.builder-card[data-card-id]').forEach(function(card){
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return;
    const routineId=cardId.replace('gc-','');
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r)return;
    const savedPhase=r.activePhase;
    const inRecovery=r.inRecoveryMode;
    if(inRecovery&&savedPhase){
      // Restore recovery mode — seed _sbState then activate
      _sbState.cardId=cardId;
      _sbState.originalPid=savedPhase;
      activateRecoveryMode();
    } else if(savedPhase&&savedPhase!=='p1'){
      // Restore non-default phase — use _doSwitchRoutinePhase to bypass the gate
      const tabBtn=card.querySelector('.phase-nav .phase-tab[data-phase="'+savedPhase+'"]');
      if(tabBtn)_doSwitchRoutinePhase(savedPhase,tabBtn);
    }
    // Restore p4 focus if saved
    if(r.p4Focus&&r.p4Focus!=='aging'){
      const data=window._glowPhaseData&&window._glowPhaseData[cardId];
      if(data){
        data.p4Focus=r.p4Focus;
        if(data._answersWithDayProducts)data._answersWithDayProducts._p4Focus=r.p4Focus;
        // Re-render focus tabs if p4 is currently shown
        const phasePanel=card.querySelector('.phase-panel[data-pid="p4"]');
        if(phasePanel){
          const focusTab=card.querySelector('.p4focus-tab');
          if(focusTab)switchP4Focus(r.p4Focus,focusTab.parentNode.querySelector('.p4focus-tab:nth-child('+(r.p4Focus==='barrier'?1:r.p4Focus==='glow'?2:3)+')'));
        }
      }
    }
    // Restore p3 focus if saved (non-default). p3 tabs reuse the p4focus-tab class.
    if(r.p3Focus&&r.p3Focus!=='renew'){
      const data=window._glowPhaseData&&window._glowPhaseData[cardId];
      if(data){
        data.p3Focus=r.p3Focus;
        if(data._answersWithDayProducts)data._answersWithDayProducts._p3Focus=r.p3Focus;
        // Re-render focus tabs only if p3 is currently shown
        const phasePanel=card.querySelector('.phase-panel[data-pid="p3"]');
        if(phasePanel){
          const focusTab=card.querySelector('.p4focus-tab');
          if(focusTab)switchP3Focus(r.p3Focus,focusTab.parentNode.querySelector('.p4focus-tab:nth-child('+(r.p3Focus==='clarity'?1:r.p3Focus==='tone'?2:3)+')'));
        }
      }
    }
  });
}

/* ═══ ROUTINE BUILDER ═══ */
let builderState={step:0,answers:{},selectedIds:[],routineData:null,prodSearchQuery:''};
/* ═══ MY ROUTINE state — tracks which saved routine is currently displayed ═══ */
let myRoutineState={selectedId:null};
function getCurrentRoutineId(){try{return localStorage.getItem('gp_current_routine_id')||null;}catch(e){return null;}}
function setCurrentRoutineId(id){try{localStorage.setItem('gp_current_routine_id',id||'');}catch(e){}}
/* ═══════════════════════════════════════════════════════════════
   QUIZ V2 — sign-based quiz. Answers stored as KEYS (never
   translated labels), fixing the EN↔TH bug from audit §19.
   Research: SKINCARE_RESEARCH.md §16–§20 + Research/Skin/*.md
   ═══════════════════════════════════════════════════════════════ */
const QV = [
 { id:'wash', multi:false, title:'About 30 minutes after washing, with nothing on, how does your face feel?',
   opts:[
    {k:'tight_all',  i:'🏜️', l:'Tight or rough all over'},
    {k:'tight_parts',i:'⚖️', l:'Tight on the cheeks, fine on the T-zone', s:'Forehead, nose and chin feel normal'},
    {k:'comfy',      i:'😌', l:'Comfortable', s:'Not tight, not shiny'},
    {k:'shiny',      i:'✨', l:'Already getting shiny'}],
   how:`<p><b>The bare-face test</b> (2 minutes of effort, 30 minutes of waiting):</p>
        <ul><li>Wash with a mild cleanser and pat dry.</li><li>Put <b>nothing</b> on your face.</li><li>Wait 30 minutes, then notice how it feels when you smile or raise your eyebrows.</li></ul>
        <p>Tight when you make expressions → drier skin. Shiny → oilier skin. Shiny in the middle but tight on the cheeks → combination.</p>`,
   why:`<p>This sets your <b>oil level</b>, which decides your textures (gel vs cream) and how gentle your cleanser should be.</p>`},

 { id:'shine', multi:false, title:'By midday, without blotting, where does your skin feel oily?',
   opts:[
    {k:'nowhere', i:'🌙', l:'Nowhere — it stays dry or normal'},
    {k:'dewy',    i:'💎', l:'Looks moist or dewy, but not greasy', s:'From moisturiser or a healthy glow — not an oily feeling'},
    {k:'tzone',   i:'🔆', l:'Oily on forehead, nose and chin (T-zone)'},
    {k:'all',     i:'☀️', l:'Oily all over my face'}],
   how:`<p><b>The blotting-paper test:</b> press one blotting sheet on your forehead and nose, and a second on your cheeks. Hold them up to the light.</p>
        <p>Lots of oil on both → oily. Oil only on the T-zone sheet → combination. Little or none → dry or normal.</p>
        <p><b>Dewy vs oily:</b> if your skin looks moist but it's from your moisturiser or a healthy glow (not a slick, greasy feeling that transfers to a tissue), that's not oil — pick the dewy option.</p>`,
   why:`<p>Together with the last question, this tells us whether you're <b>dry, normal, combination or oily</b>, so we can treat the T-zone and cheeks differently if needed.</p>`},

 { id:'hydration', multi:true, none:'none', title:'Do you notice any of these?',
   opts:[
    {k:'tight_shiny', i:'🌗', l:'Tight and shiny at the same time'},
    {k:'lines_fade',  i:'〰️', l:'Fine crisscross lines that fade after moisturiser'},
    {k:'dull',        i:'🌫️', l:'Looks dull or flat, even when oily'},
    {k:'patchy',      i:'🧴', l:'Makeup or sunscreen goes patchy or flaky'},
    {k:'none',        i:'✅', l:'None of these'}],
   how:`<p>These are signs of <b>dehydration</b>: skin that's short on <i>water</i>. It's different from dry skin, which is short on <i>oil</i>.</p>
        <p>Any skin type can be dehydrated, <b>even oily skin</b>. Oily but tight is so common in Korea it has a name: <b>수부지</b> (soobooji), "moisture-deficient oily skin".</p>`,
   why:`<p>Dehydration is fixable. It changes how many <b>hydrating layers</b> you get, and it warns us not to strip your skin with harsh oil-control products.</p>`},

 { id:'react', multi:true, none:'nothing', title:'When you try a new or unfamiliar product, what tends to happen?',
   opts:[
    {k:'nothing',  i:'🙂', l:'Nothing — my skin handles most things'},
    {k:'careful',  i:'🧪', l:'I\'ve had reactions before, but I know what to avoid now', s:'My skin is fine with my current routine'},
    {k:'sting',    i:'⚡', l:'It stings or burns', s:'Sometimes even with plain moisturiser'},
    {k:'flush',    i:'🌹', l:'My face flushes red or feels hot'},
    {k:'rash',     i:'🔴', l:'Itchy, rash or bumps where I applied it'},
    {k:'breakout', i:'🎯', l:'New products often break me out'}],
   how:`<p>We ask about <b>what happens with new products</b>, not "are you sensitive?", because people label themselves differently. Think about the last time you switched brands or tried something new.</p>
        <p>If you've already figured out what works and you avoid triggers, pick "I know what to avoid" — we'll still note your sensitivity.</p>
        <p>Not sure? Put a new product on a small patch of your inner arm or jawline for a few days and see.</p>`,
   why:`<p>Sensitive skin comes in <b>4 kinds</b>, and each needs a different avoid list:</p>
        <ul><li>Stinging → avoid strong acids.</li><li>Flushing → avoid heat and alcohol.</li><li>Rash → avoid fragrance.</li><li>Breakouts → avoid pore-clogging ingredients.</li></ul>
        <p>It also sets how slowly we introduce actives.</p>`},

 { id:'barrier', multi:true, none:'none', title:'Lately, have you noticed any of these?',
   opts:[
    {k:'new_sting', i:'⚠️', l:'Products sting that never used to'},
    {k:'flaky',     i:'🍂', l:'Flaky or rough patches'},
    {k:'raw',       i:'🔥', l:'Red, tight or "raw" feeling'},
    {k:'overdone',  i:'🧪', l:'I\'ve used lots of acids, scrubs or retinoids recently'},
    {k:'none',      i:'✅', l:'None of these'}],
   how:`<p>Your <b>skin barrier</b> is the outer layer that keeps water in and irritants out. When it's damaged, skin stings, flakes and goes red more easily, and it often gets <i>oilier and more congested</i> too.</p>`,
   why:`<p>If your barrier is stressed, we start with <b>repair first</b>: 2–3 gentle products and actives paused. Pushing actives on a damaged barrier makes everything worse.</p>`},

 { id:'bumps', multi:true, none:'none', title:'Which bumps do you get?',
   opts:[
    {k:'closed',     i:'🫧', l:'Small skin-coloured bumps', s:'You can feel them more than see them (closed comedones)'},
    {k:'blackheads', i:'⚫', l:'Blackheads', s:'Nose, chin or forehead'},
    {k:'red',        i:'🔴', l:'Red or pus-filled pimples'},
    {k:'deep',       i:'🟣', l:'Deep, painful lumps under the skin'},
    {k:'itchy',      i:'🔸', l:'Tiny itchy bumps, all the same size', s:'Often forehead, hairline or chest'},
    {k:'none',       i:'✅', l:'None — clear most of the time'}],
   how:`<ul><li><b>Closed comedones</b> are clogged pores under a thin skin layer. They make skin feel bumpy, like sandpaper.</li>
        <li><b>Blackheads</b> are dark from oxidised oil and pigment, not dirt.</li>
        <li><b>Itchy, identical little bumps</b> can be <i>fungal acne</i>. It isn't real acne and needs different care.</li>
        <li><b>Deep painful lumps</b> can scar and usually need a dermatologist.</li></ul>`,
   why:`<p>Each bump type needs a different treatment. Closed comedones need patient exfoliation (12+ weeks), red pimples need anti-inflammatory care, and fungal acne flips the rules completely.</p>`},

 { id:'amount', multi:false, when:a=>_qvHas(a.bumps,['closed','blackheads','red','deep','itchy']),
   title:'How often do you get them?',
   opts:[
    {k:'few',  i:'🔹', l:'A few, now and then'},
    {k:'some', i:'🔷', l:'Several, most weeks'},
    {k:'many', i:'💠', l:'Lots, most of the time'}],
   how:`<p>Count a normal week, not your worst week.</p>`,
   why:`<p>This sets how strong your treatment is and whether you start gently. Severe breakouts start with calming the skin first.</p>`},

 { id:'pattern', multi:true, none:'none', when:a=>_qvHas(a.bumps,['red','deep']),
   title:'Do your breakouts follow a pattern?',
   opts:[
    {k:'jaw_cycle', i:'🌙', l:'Mostly jaw and chin, worse before my period'},
    {k:'stress',    i:'😮‍💨', l:'Worse with stress or poor sleep'},
    {k:'none',      i:'➖', l:'No clear pattern'}],
   how:`<p>Hormonal breakouts often flare in the week before a period. The jawline is a common spot, but not the only one.</p>`,
   why:`<p>Hormonal acne responds to the same topicals, but it may also need a doctor\'s help. If you also have irregular periods or extra hair growth, it\'s worth asking about PCOS.</p>`},

 { id:'marks', multi:true, none:'none', title:'After a pimple or scratch heals, what stays behind?',
   opts:[
    {k:'brown',   i:'🟤', l:'Brown or dark marks'},
    {k:'red',     i:'🩷', l:'Pink or red marks'},
    {k:'patches', i:'🗺️', l:'Larger brown-grey patches', s:'On cheeks, forehead or upper lip, not from pimples'},
    {k:'sun',     i:'☀️', l:'Small flat brown spots from the sun'},
    {k:'none',    i:'✅', l:'Nothing stays'}],
   how:`<p><b>The press test:</b> press a clear glass or your finger on the mark.</p>
        <ul><li>It <b>fades under pressure</b> → a red mark (blood vessels).</li><li>It <b>stays</b> → a brown mark (pigment).</li></ul>
        <p>Symmetrical patches on both cheeks may be <b>melasma</b>.</p>`,
   why:`<p>Brown and red marks need <b>opposite</b> care. Brown marks → brightening. Red marks → calming, because brighteners don\'t help and harsh acids keep them red longer.</p>`},

 { id:'sun', multi:false, title:'In strong sun without sunscreen, your skin usually…',
   opts:[
    {k:'burn',      i:'🍓', l:'Burns and rarely tans'},
    {k:'burn_tan',  i:'🍑', l:'Burns first, then tans'},
    {k:'tan',       i:'🥐', l:'Tans easily, rarely burns'},
    {k:'deep',      i:'🌰', l:'Hardly ever burns — deeper skin tone'}],
   how:`<p>This is a simple version of the <b>Fitzpatrick scale</b> dermatologists use for skin tone and sun response.</p>
        <p>Not sure? Think about childhood, beach holidays or times you forgot sunscreen.</p>`,
   why:`<p>Skin that tans easily is more likely to get <b>dark marks from irritation</b>. For you, we keep treatments gentler and recommend a tinted SPF.</p>`},

 { id:'goals', multi:true, max:3, title:'What do you want most? Pick up to 3, in order',
   opts:[
    {k:'breakouts', i:'🎯', l:'Clear breakouts'},
    {k:'oil_pores', i:'🕳️', l:'Less oil, smaller-looking pores'},
    {k:'tone',      i:'🎨', l:'Even tone, fade marks'},
    {k:'redness',   i:'🌿', l:'Calm redness'},
    {k:'texture',   i:'🔬', l:'Smoother texture'},
    {k:'glow',      i:'💧', l:'Hydration and glow'},
    {k:'lines',     i:'🕰️', l:'Lines and firmness'},
    {k:'barrier',   i:'🛡️', l:'Stronger, calmer skin'}],
   how:`<p>Tap them in order of importance. Your first tap is your top goal.</p>`,
   why:`<p>We follow your priorities, but in a safe order: barrier first, then breakouts, then marks, then texture and aging. That way you still reach your goal, without irritation setting you back.</p>`},

 { id:'aging', multi:false, when:a=>_qvHas(a.goals,['lines']), title:'Which fits best?',
   opts:[
    {k:'fine',  i:'〰️', l:'Early fine lines'},
    {k:'deep',  i:'📍', l:'Deeper wrinkles'},
    {k:'firm',  i:'💪', l:'Loss of firmness or bounce'}],
   how:`<p>Fine lines that fade after moisturiser are often <b>dehydration lines</b>. They improve fast with hydration.</p>`,
   why:`<p>Early lines respond well to retinoids and SPF. Deeper wrinkles and firmness respond more slowly, so we set honest expectations.</p>`},

 { id:'conditions', multi:true, none:'none', title:'Do any of these apply to you?',
   sub:'Diagnosed or suspected',
   opts:[
    {k:'rosacea',  i:'🌹', l:'Rosacea', s:'Easy flushing, lasting redness on nose and cheeks'},
    {k:'eczema',   i:'🩹', l:'Eczema', s:'Itchy, dry, inflamed patches'},
    {k:'sebderm',  i:'🧂', l:'Seborrheic dermatitis', s:'Greasy flakes by the nose, brows or hairline'},
    {k:'perioral', i:'👄', l:'Perioral dermatitis', s:'Red bumpy rash around the mouth'},
    {k:'fungal',   i:'🍄', l:'Fungal acne'},
    {k:'melasma',  i:'🗺️', l:'Melasma'},
    {k:'none',     i:'✅', l:'None of these'}],
   how:`<p>Only pick what a doctor has told you, or what closely matches the description. You can change this any time.</p>`,
   why:`<p>Each of these changes the rules. Rosacea bans some common acids, fungal acne bans many oils, and perioral dermatitis needs a pause from almost everything.</p>`},

 { id:'life', multi:false, title:'Are you pregnant, breastfeeding or trying to conceive?',
   opts:[
    {k:'pregnant', i:'🤰', l:'Pregnant'},
    {k:'breastfeeding', i:'🍼', l:'Breastfeeding'},
    {k:'trying', i:'🌱', l:'Trying to conceive'},
    {k:'no', i:'➖', l:'No'},
    {k:'skip', i:'🔒', l:'Prefer not to say'}],
   how:`<p>This stays on your device and only changes which ingredients we suggest.</p>`,
   why:`<p>Some ingredients are usually avoided in pregnancy: <b>retinoids, hydroquinone and high-strength salicylic acid</b>. We\'ll swap them for gentler options, and you should always check with your doctor.</p>`},

 { id:'experience', multi:false, title:'Have you used actives before?', sub:'Acids, retinol, vitamin C and similar',
   opts:[
    {k:'never',   i:'🌱', l:'Never'},
    {k:'tried',   i:'🔸', l:'Tried a few', s:'Used some acids, retinol or vitamin C, but not consistently'},
    {k:'regular', i:'⚡', l:'I use them regularly'}],
   how:`<p>"Actives" means ingredients that change the skin: AHA, BHA, PHA, retinol or retinal, vitamin C, azelaic acid, benzoyl peroxide.</p>`,
   why:`<p>New to actives → we start with one active, 2–3 nights a week, and build slowly. That avoids the irritation that makes most people quit.</p>`},

 { id:'time', multi:false, title:'How much time do you want to spend?',
   opts:[
    {k:'simple',   i:'🌱', l:'Keep it simple', s:'3–4 steps'},
    {k:'balanced', i:'⚖️', l:'Balanced', s:'5–6 steps'},
    {k:'full',     i:'🔬', l:'I enjoy a full routine', s:'7+ steps'}],
   how:`<p>Pick what you\'ll actually keep doing. Consistency beats a long routine.</p>`,
   why:`<p>This sets the number of steps. Note: if your barrier needs repair, we\'ll keep it short for a while, whatever you pick.</p>`},

 { id:'daily', multi:true, none:'none', title:'On most days, do you…',
   opts:[
    {k:'spf',    i:'🧴', l:'Wear sunscreen'},
    {k:'makeup', i:'💄', l:'Wear makeup'},
    {k:'device', i:'📱', l:'Use a skincare device', s:'e.g. microcurrent or LED'},
    {k:'none',   i:'➖', l:'None of these'}],
   how:`<p>Count a normal week.</p>`,
   why:`<p>Sunscreen and makeup need a proper first cleanse at night (an oil or balm cleanser), so we add one. On other days a single gentle wash is enough. A device gets its own schedule.</p>`},

 { id:'avoid', multi:true, none:'none', title:'Anything you want to avoid?',
   opts:[
    {k:'fragrance', i:'🚫', l:'Fragrance'},
    {k:'alcohol',   i:'🍸', l:'Drying alcohol'},
    {k:'eo',        i:'🌿', l:'Essential oils'},
    {k:'silicones', i:'💧', l:'Silicones'},
    {k:'none',      i:'✅', l:'No preference'}],
   how:`<p>Choose anything you prefer to skip. You don\'t need a reason.</p>`,
   why:`<p>We\'ll flag these in <b>your own products</b>, not just in our suggestions.</p>`},

 { id:'climate', multi:false, optional:true, title:'What\'s your weather like right now?',
   opts:[
    {k:'humid', i:'🌴', l:'Hot and humid'},
    {k:'cold',  i:'❄️', l:'Cold or dry, indoor heating'},
    {k:'mild',  i:'🌤️', l:'Mild'}],
   how:`<p>Skin changes with the seasons. Cold, dry air pulls water out of skin, and heat and humidity make it oilier.</p>`,
   why:`<p>This lets us suggest richer textures in winter and lighter ones in summer. We\'ll check in again when the season changes.</p>`}
];

/* ─── Quiz V2 state ─── */
let qvState = { i:0, a:{}, order:{} };
function _qvHas(v, keys){ v = v||[]; if(!Array.isArray(v)) v=[v]; return keys.some(k=>v.includes(k)); }
function _qvVisibleSteps(){ return QV.filter(q=>!q.when || q.when(qvState.a)); }
function _qvEsc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* ─── Quiz V2 render ─── */
function qvRender(){
  const steps = _qvVisibleSteps(), c = document.getElementById('builder-content');
  if(!c) return;
  if(qvState.i >= steps.length){
    // Quiz done — show results (step 1)
    builderState.step = 1;
    c.innerHTML = _qvResultHTML();
    window.scrollTo({top:0,behavior:'smooth'});
    return;
  }
  const q = steps[qvState.i], ans = qvState.a[q.id], arr = Array.isArray(ans)?ans:(ans?[ans]:[]);
  const answered = q.multi ? arr.length>0 : !!ans;
  const subBits = [];
  if(q.sub) subBits.push(q.sub);
  if(q.multi) subBits.push(q.max ? `Pick up to ${q.max}` : 'Select all that apply');
  if(q.optional) subBits.push('Optional');
  // segmented progress
  let segs = '';
  for(let si=0; si<steps.length; si++){
    const cls = si < qvState.i ? 'done' : si === qvState.i ? 'active' : '';
    segs += `<div class="qv-seg ${cls}"></div>`;
  }
  c.innerHTML = `
  <div class="qv-card">
    <div class="qv-step-hd">
      <div class="qv-badge">${qvState.i+1}</div>
      <div><div class="qv-title">${_qvEsc(q.title)}</div>
      <div class="qv-sub">${subBits.map(_qvEsc).join(' · ')}</div></div>
    </div>
    <div class="quiz-q" style="margin-bottom:12px">
      <div class="quiz-options">
        ${q.opts.map(o=>{
          const on = arr.includes(o.k);
          const rank = (q.max && on) ? ` <b>#${arr.indexOf(o.k)+1}</b>` : '';
          return `<button type="button" class="qopt${q.multi?' multi-select':''}${on?' active':''}" onclick="qvPick('${q.id}','${o.k}')">
            <span class="qopt-icon">${o.i}</span>
            <span class="qv-optlabel"><span>${_qvEsc(o.l)}${rank}</span>${o.s?`<span class="qv-optsub">${_qvEsc(o.s)}</span>`:''}</span></button>`;
        }).join('')}
      </div>
    </div>
    <div class="qv-helpers">
      <button type="button" class="ing-scale-btn" onclick="qvToggle(this,'how')">How do I know? <span class="ing-scale-btn-caret" aria-hidden="true"></span></button>
      <button type="button" class="ing-scale-btn" onclick="qvToggle(this,'why')">Why we ask <span class="ing-scale-btn-caret" aria-hidden="true"></span></button>
    </div>
    <div class="ing-scale-panel" data-panel="how"><div class="ing-scale-inner">
      <div class="ing-scale-axis-title">How do I know?</div><div class="qv-helper-text">${q.how}</div></div></div>
    <div class="ing-scale-panel" data-panel="why"><div class="ing-scale-inner">
      <div class="ing-scale-axis-title">Why we ask</div><div class="qv-helper-text">${q.why}</div></div></div>
    <div class="qv-nav">
      ${qvState.i>0?`<button type="button" class="btn btn-ghost" onclick="qvBack()">Back</button>`:''}
      <button type="button" class="btn btn-rose" onclick="qvNext()" ${(!answered && !q.optional)?'disabled':''}>${(!answered && q.optional)?'Skip':'Next'}</button>
      <span class="qv-count">Question ${qvState.i+1} of ${steps.length}</span>
    </div>
    <div class="qv-progress">${segs}</div>
  </div>`;
}

function qvToggle(btn, which){
  const card = btn.closest('.qv-card');
  card.querySelectorAll('.ing-scale-panel').forEach(p=>{
    const open = p.dataset.panel===which && !p.classList.contains('open');
    p.classList.toggle('open', open);
  });
  card.querySelectorAll('.qv-helpers .ing-scale-btn').forEach(b=>b.classList.remove('open'));
  if(card.querySelector(`.ing-scale-panel[data-panel="${which}"]`).classList.contains('open')) btn.classList.add('open');
}
function qvPick(id, k){
  const q = QV.find(x=>x.id===id);
  if(!q.multi){ qvState.a[id]=k; }
  else{
    let arr = qvState.a[id] || [];
    if(q.none && k===q.none){ arr = arr.includes(k)?[]:[k]; }
    else{
      arr = arr.filter(x=>x!==q.none);
      if(arr.includes(k)) arr = arr.filter(x=>x!==k);
      else if(!q.max || arr.length<q.max) arr.push(k);
    }
    qvState.a[id]=arr;
  }
  // keep open helper panel state across re-render
  const openWhich = (document.querySelector('.ing-scale-panel.open')||{}).dataset;
  qvRender();
  if(openWhich && openWhich.panel){ const b=[...document.querySelectorAll('.qv-helpers .ing-scale-btn')][openWhich.panel==='how'?0:1]; if(b) qvToggle(b, openWhich.panel); }
}
function qvNext(){ qvState.i++; _qvCleanHidden(); qvRender(); }
function qvBack(){ qvState.i=Math.max(0,qvState.i-1); qvRender(); }
function qvRestart(){ qvState={i:0,a:{},order:{}}; builderState.step=0; qvRender(); window.scrollTo({top:0,behavior:'smooth'}); }
function _qvCleanHidden(){ QV.forEach(q=>{ if(q.when && !q.when(qvState.a)) delete qvState.a[q.id]; }); }

/* ═══════════════════ PROFILE ENGINE ═══════════════════ */
const _qvClamp=(v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,Math.round(v)));
function qvProfile(a){
  const L=(k)=>a[k]||[]; const S=(k)=>a[k]||'';
  // Oil
  let oil = {tight_all:15, tight_parts:40, comfy:45, shiny:78}[S('wash')] ?? 45;
  oil += {nowhere:-15, tzone:10, all:22}[S('shine')] ?? 0;
  oil = _qvClamp(oil);
  // Water (higher = better hydrated)
  const hyd = L('hydration').filter(x=>x!=='none');
  let water = 82 - hyd.length*16 - (hyd.includes('tight_shiny')?8:0) - (S('wash')==='tight_all'?10:0) - (S('climate')==='cold'?5:0);
  water = _qvClamp(water);
  // Barrier (higher = healthier)
  const bar = L('barrier').filter(x=>x!=='none');
  let barrier = 92 - bar.length*18 - (bar.includes('new_sting')?10:0) - (bar.includes('raw')?10:0);
  if(_qvHas(a.conditions,['eczema','perioral'])) barrier -= 15;
  barrier = _qvClamp(barrier);
  // Sensitivity (higher = more reactive) + sub-types
  const rx = L('react').filter(x=>x!=='nothing');
  const sub = [];
  if(rx.includes('sting')) sub.push('stinging');
  if(rx.includes('flush') || _qvHas(a.conditions,['rosacea'])) sub.push('rosacea-type');
  if(rx.includes('rash')) sub.push('allergic');
  if(rx.includes('breakout')) sub.push('acne-type');
  if(rx.includes('careful')) sub.push('cautious');
  let sens = 10 + rx.length*20 + (rx.includes('careful')?10:0) + (_qvHas(a.conditions,['rosacea','eczema','perioral'])?15:0) + (bar.includes('new_sting')?10:0);
  sens = _qvClamp(sens);
  // Congestion
  const bumps = L('bumps').filter(x=>x!=='none');
  const mult = {few:.7, some:1, many:1.3}[S('amount')] ?? 1;
  let cong = ((bumps.includes('closed')?38:0)+(bumps.includes('blackheads')?28:0)+(bumps.includes('red')?18:0)+(bumps.includes('itchy')?8:0)) * mult;
  cong = _qvClamp(cong);
  // Pigment tendency
  const mk = L('marks').filter(x=>x!=='none');
  let pig = (mk.includes('brown')?32:0)+(mk.includes('patches')?35:0)+(mk.includes('sun')?20:0)+(mk.includes('red')?8:0)
          + ({burn:0, burn_tan:8, tan:20, deep:26}[S('sun')] ?? 0) + (_qvHas(a.conditions,['melasma'])?20:0);
  pig = _qvClamp(pig);
  // Aging
  let aging = _qvHas(a.goals,['lines']) ? ({fine:45, deep:70, firm:65}[S('aging')] ?? 50) : (hyd.includes('lines_fade')?20:10);
  aging = _qvClamp(aging);

  // Base type
  let base = 'Normal';
  if(oil<=30) base='Dry'; else if(S('shine')==='all' || oil>=70) base='Oily';
  else if(S('shine')==='tzone' || S('wash')==='tight_parts') base='Combination';

  // Named patterns
  const patterns=[];
  if(oil>=50 && water<=55) patterns.push({k:'soobooji', n:'수부지 — oily but dehydrated',
    d:'Your skin makes plenty of oil but is short on water underneath. That\'s why it can feel tight and look shiny at the same time. The fix is gentle hydration and barrier care, not stripping the oil away.'});
  if(barrier<=55) patterns.push({k:'barrier', n:'Stressed barrier',
    d:'Your skin\'s protective layer is showing signs of stress: stinging, flaking or redness. We repair it first, then add actives slowly.'});
  if(base==='Dry' && water<=55) patterns.push({k:'drydehyd', n:'Dry and dehydrated',
    d:'Short on both oil and water. You\'ll get richer creams to replace oil, plus hydrating layers underneath.'});
  if(bumps.includes('closed') || bumps.includes('blackheads')) patterns.push({k:'congested', n:'Congested pores',
    d:'Clogged pores (closed comedones or blackheads). These respond to patient, gentle exfoliation over 12+ weeks. Scrubbing or squeezing doesn\'t help.'});
  if(sub.length) patterns.push({k:'sensitive', n:'Sensitive — '+sub.join(', '),
    d:'Your reactions tell us which ingredients to keep away from, and to introduce anything new slowly with a patch test first.'});
  if(bumps.includes('itchy') || _qvHas(a.conditions,['fungal'])) patterns.push({k:'fungal', n:'Possible fungal acne',
    d:'Itchy, identical little bumps can be fungal acne. It isn\'t true acne, and it\'s fed by many oils. We\'ll only use fungal-safe products for now.'});

  // Flags (safety / referral)
  const flags=[];
  if(bumps.includes('deep')) flags.push('Deep, painful lumps can scar. A dermatologist can offer treatments that skincare can\'t, so it\'s worth booking a visit.');
  if(_qvHas(a.conditions,['perioral'])) flags.push('Perioral dermatitis usually needs a pause from most products and a doctor\'s treatment. We\'ll keep your routine minimal until it settles.');
  if(_qvHas(a.conditions,['rosacea'])) flags.push('Rosacea is best confirmed by a dermatologist. We\'ll follow rosacea-safe rules: no glycolic or lactic acid, no alcohol, menthol or fragrance.');
  if(mk.includes('patches') || _qvHas(a.conditions,['melasma'])) flags.push('For melasma, daily tinted SPF is the most important treatment. Aggressive peels and heat can make it worse.');
  if(['pregnant','breastfeeding','trying'].includes(S('life'))) flags.push('Pregnancy-safe mode: no retinoids, hydroquinone or high-strength salicylic acid. Please check any routine with your doctor.');
  if(_qvHas(a.pattern,['jaw_cycle'])) flags.push('Breakouts that follow your cycle can be hormonal. If you also have irregular periods or extra hair growth, ask a doctor about PCOS.');

  // Starting phase
  let phase, phaseWhy;
  if(barrier<=45 || _qvHas(a.conditions,['perioral']) || (bumps.includes('deep') && S('amount')==='many')){ phase='Phase 1 · Barrier Repair'; phaseWhy='Your skin needs calm and repair before any actives.'; }
  else if(water<=45 || barrier<=60){ phase='Phase 2 · Hydration'; phaseWhy='Build water and resilience first, so actives won\'t irritate.'; }
  else if(S('experience')!=='regular' && _qvHas(a.goals,['breakouts','oil_pores','tone','texture','lines'])){ phase='Phase 3 · Ease-in'; phaseWhy='One active at a time, 2–3 nights a week, building up slowly.'; }
  else if(_qvHas(a.goals,['breakouts','oil_pores','tone','texture','lines','redness'])){ phase='Phase 4 · Treatment'; phaseWhy='Your skin is ready for targeted treatment of your goals.'; }
  else { phase='Phase 5 · Maintenance'; phaseWhy='Keep your skin healthy and protected.'; }

  // What it changes
  const texture = base==='Dry' ? 'Creams and a richer night moisturiser' : base==='Oily' ? 'Gels and light lotions (still a moisturiser)' : base==='Combination' ? 'Light lotion all over, a little extra cream on the cheeks' : 'Lotions';
  let cap;
  if(_qvHas(a.conditions,['perioral'])) cap='0 — pause all exfoliation';
  else if(_qvHas(a.conditions,['rosacea']) || sub.includes('rosacea-type')) cap='0–1 per week (0 during flares)';
  else if(sens>=50 || barrier<=55) cap='1 per week at most';
  else if(base==='Oily') cap='up to 3–4 per week';
  else cap='2–3 per week';
  const changes = [
    `Texture: ${texture}.`,
    `Cleansing: ${_qvHas(a.daily,['spf','makeup'])?'an oil or balm cleanse first at night, then a gentle low-pH cleanser':'one gentle low-pH cleanser'}.`,
    `Exfoliation and retinoid nights: ${cap}.`,
    water<=55 ? 'Extra hydrating layers (glycerin, hyaluronic acid, panthenol, beta-glucan).' : null,
    pig>=45 ? 'Sunscreen: SPF 30–50, tinted with iron oxides; gentler actives to prevent new marks.' : 'Sunscreen every morning, SPF 30+.',
    (bumps.includes('itchy')||_qvHas(a.conditions,['fungal','sebderm'])) ? 'Fungal-safe filter on (avoids many oils, esters and polysorbates).' : null,
    ['pregnant','breastfeeding','trying'].includes(S('life')) ? 'Pregnancy-safe ingredient swap.' : null,
    S('experience')==='never' ? 'Actives introduced one at a time, 2–3 nights a week.' : null
  ].filter(Boolean);

  // Avoid list
  const avoid = new Set((a.avoid||[]).filter(x=>x!=='none').map(x=>({fragrance:'Fragrance',alcohol:'Drying alcohol',eo:'Essential oils',silicones:'Silicones'}[x])));
  if(sub.includes('stinging')) ['Strong acids (high-% glycolic)','Acid toners'].forEach(x=>avoid.add(x));
  if(sub.includes('rosacea-type')) ['Glycolic & lactic acid','Drying alcohol','Menthol & camphor','Fragrance','Scrubs'].forEach(x=>avoid.add(x));
  if(sub.includes('allergic')) ['Fragrance','Essential oils'].forEach(x=>avoid.add(x));
  if(sub.includes('acne-type') || cong>=30) ['Pore-clogging oils & butters'].forEach(x=>avoid.add(x));
  if(oil>=50 && water<=55) ['Harsh foaming cleansers','Clay masks more than 1×/week','Alcohol-heavy toners'].forEach(x=>avoid.add(x));

  return { base, axes:{oil,water,barrier,sens,cong,pig,aging}, sub, patterns, flags, phase, phaseWhy, changes, avoid:[...avoid] };
}

/* ─── Quiz V2 result HTML ─── */
function _qvWord(v, inv){ const x = inv?100-v:v; return x>=67?'High':x>=34?'Medium':'Low'; }
function _qvResultHTML(){
  const p = qvProfile(qvState.a), A = p.axes;
  // Use the engine's actual phase so quiz display matches the routine the user will get
  const _adaptedForPhase = adaptV2Answers(qvState.a);
  const _enginePid = _computeStartingPhase(_adaptedForPhase);
  const _engNum = _enginePid.replace('p','');
  const _engDispNum = (typeof _phDisp==='function') ? _phDisp(_enginePid) : _engNum;
  const _engPhaseName = t('myr_ph'+_engNum) || '';
  const _engPhaseLabel = 'Phase '+_engDispNum+' · '+_engPhaseName;
  const _engPhaseWhy = {p1:'Your skin needs calm and repair before any actives.',p2:'Build water and resilience first, so actives won\'t irritate.',p3:'Your skin is ready for targeted treatment of your goals.'}[_enginePid] || p.phaseWhy;
  const axis = (name, v, lo, hi, w)=>`
    <div><div class="qv-axis-top"><span class="qv-axis-name">${name}</span><span class="qv-axis-word">${w}</span></div>
    <div class="qv-axis-bar"><div class="qv-axis-fill" style="width:${Math.max(4,v)}%"></div></div>
    <div class="qv-axis-ends"><span>${lo}</span><span>${hi}</span></div></div>`;
  const pat = p.patterns.length ? p.patterns[0].n : 'Balanced skin';
  return `
  <div class="qv-card">
    <div class="qv-step-hd">
      <div class="qv-badge"><span class="qv-badge-star">✦</span></div>
      <div><div class="qv-title">Your skin profile</div>
      <div class="qv-sub">Based on what you noticed. You can retake the quiz any time, and we'll check in when the season changes.</div></div>
    </div>
    <div class="qv-tiles">
      <div class="qv-tile"><div class="qv-tile-k">Base type</div><div class="qv-tile-v">${p.base}</div></div>
      <div class="qv-tile"><div class="qv-tile-k">Your pattern</div><div class="qv-tile-v">${_qvEsc(pat)}</div></div>
      <div class="qv-tile"><div class="qv-tile-k">Start with</div><div class="qv-tile-v">${_engPhaseLabel}</div></div>
    </div>
    <div class="qv-phase-why">${_qvEsc(_engPhaseWhy)}</div>

    <div class="qv-section-title">Your skin, measured</div>
    <div class="qv-axes">
      ${axis('Oil', A.oil, 'Low oil', 'High oil', _qvWord(A.oil))}
      ${axis('Water', A.water, 'Dehydrated', 'Well hydrated', _qvWord(A.water))}
      ${axis('Barrier', A.barrier, 'Stressed', 'Healthy', A.barrier>=67?'Healthy':A.barrier>=46?'A bit stressed':'Needs repair')}
      ${axis('Sensitivity', A.sens, 'Resilient', 'Reactive', _qvWord(A.sens))}
      ${axis('Congestion', A.cong, 'Clear pores', 'Congested', _qvWord(A.cong))}
      ${axis('Pigment tendency', A.pig, 'Rarely marks', 'Marks easily', _qvWord(A.pig))}
      ${axis('Aging focus', A.aging, 'Not a focus', 'Main focus', _qvWord(A.aging))}
    </div>

    ${p.patterns.length ? `<div class="qv-section-title">What we noticed</div>
      ${p.patterns.map(x=>`<div class="qv-pattern-card"><div class="qv-pattern-name">${_qvEsc(x.n)}</div><p class="qv-pattern-desc">${_qvEsc(x.d)}</p></div>`).join('')}` : ''}

    ${p.flags.length ? `<div class="qv-section-title">Good to know</div>${p.flags.map(f=>`<div class="qv-notice">${_qvEsc(f)}</div>`).join('')}` : ''}

    <div class="qv-section-title">What this changes in your routine</div>
    <ul class="qv-list">${p.changes.map(x=>`<li>${_qvEsc(x)}</li>`).join('')}</ul>

    ${p.avoid.length ? `<div class="qv-section-title">We'll keep these away</div><div class="qv-tags">${p.avoid.map(x=>`<span class="modal-tag cat">${_qvEsc(x)}</span>`).join('')}</div>` : ''}

    <div class="qv-nav">
      <button type="button" class="btn btn-ghost" onclick="qvState.i=_qvVisibleSteps().length-1;qvRender()">Back</button>
      <button type="button" class="btn btn-rose" onclick="builderState.step=2;renderBuilderStep()">Choose products</button>
      <button type="button" class="btn btn-ghost" onclick="qvRestart()">Retake quiz</button>
    </div>
  </div>`;
}

/* ═══════════════════ ADAPTER: V2 → old answer format ═══════════════════ */
/* The 200+ lines in renderRoutineResultBody, _computeStartingPhase and
   _inferP3Focus reference old answer keys like a.skinTypes, a.sensitivity,
   a.barrierCondition, a.goals — all stored as t()-translated labels.
   This adapter maps the new qvProfile output → old format so those
   references continue working with zero changes. */
function adaptV2Answers(qvAnswers){
  const p = qvProfile(qvAnswers);
  const a = {};
  // skinTypes — the old quiz stored multi-select translated labels
  const typeMap = {Dry:'o_dry', Oily:'o_oily', Combination:'o_combo', Normal:'o_combo'};
  a.skinTypes = [t(typeMap[p.base]||'o_combo')];
  if(p.axes.sens>=50) a.skinTypes.push(t('o_sensitive'));
  if(p.sub.includes('acne-type') || p.axes.cong>=40) a.skinTypes.push(t('o_acneprone'));
  if(p.axes.water<=55) a.skinTypes.push(t('o_dehydrated'));
  if(p.sub.includes('rosacea-type')) a.skinTypes.push(t('o_rosacea'));
  if(p.axes.barrier<=55) a.skinTypes.push(t('o_barrier'));
  if(p.axes.cong>=30) a.skinTypes.push(t('o_congested'));
  if(p.axes.aging>=45) a.skinTypes.push(t('o_mature'));
  if(p.sub.includes('stinging') || p.sub.includes('allergic')) a.skinTypes.push(t('o_reactive'));

  // agingConcerns
  a.agingConcerns = p.axes.aging>=30 ? t('o_yes') : t('o_no');

  // sensitivity
  a.sensitivity = p.axes.sens>=60 ? t('o_high') : p.axes.sens>=30 ? t('o_medium') : t('o_low');

  // acneLevel
  const cong = p.axes.cong;
  a.acneLevel = cong>=70 ? t('o_severe') : cong>=40 ? t('o_moderate') : cong>=15 ? t('o_occasional') : t('o_none');

  // barrierCondition
  const barr = p.axes.barrier;
  a.barrierCondition = barr>=75 ? t('o_healthy') : barr>=50 ? t('o_slightly') : t('o_very_damaged');

  // currentIrritation
  a.currentIrritation = p.axes.sens>=60 ? t('o_irritation_yes') : p.axes.sens>=30 ? t('o_irritation_little') : t('o_irritation_no');

  // activeExperience
  const exp = qvAnswers.experience || 'never';
  a.activeExperience = t({never:'o_exp_never', tried:'o_exp_tried', regular:'o_exp_regular'}[exp]||'o_exp_never');

  // redness
  a.redness = p.sub.includes('rosacea-type') ? t('o_high') : p.axes.sens>=40 ? t('o_medium') : t('o_none');

  // goals — map new goal keys to old translated goal keys
  const goalMap = {breakouts:'g_acne', oil_pores:'g_comedones', tone:'g_pih', redness:'g_calm',
                   texture:'g_texture', glow:'g_glow', lines:'g_antiaging', barrier:'g_barrier'};
  a.goals = (qvAnswers.goals||[]).map(k=>t(goalMap[k]||'g_glow'));

  // usesDevice, wearsMakeup, complexity, avoidIngredients
  a.usesDevice = _qvHas(qvAnswers.daily,['device']) ? t('o_yes') : t('o_no');
  a.wearsMakeup = _qvHas(qvAnswers.daily,['makeup']) ? t('o_yes') : t('o_no');
  const timeMap = {simple:'o_simple', balanced:'o_moderate_r', full:'o_advanced'};
  a.complexity = t(timeMap[qvAnswers.time||'balanced']||'o_moderate_r');
  a.avoidIngredients = (qvAnswers.avoid||[]).filter(x=>x!=='none').map(x=>t({fragrance:'o_fragrance',alcohol:'o_alcohol',eo:'o_eo',silicones:'o_silicones'}[x]||x));

  // Store the v2 profile so renderRoutineResult can access the 7-axis data
  a._qvProfile = p;
  a._qvAnswers = qvAnswers;
  a._isV2 = true;

  return a;
}

/* ─── Builder integration ─── */
function initBuilder(){
  /* One-shot guard: when editRoutine() seeds state and then calls showPage('builder'),
     showPage triggers this initBuilder which would otherwise wipe the seeded state.
     If _preserveOnce is set, clear it and skip the reset for this single call. */
  if(builderState && builderState._preserveOnce){
    builderState._preserveOnce=false;
    renderBuilderStep();
    return;
  }
  builderState={step:0,answers:{},selectedIds:[],routineData:null,prodSearchQuery:''};
  qvState={i:0,a:{},order:{}};
  renderBuilderStep();
}
function renderBuilderStep(){
  const c=document.getElementById('builder-content');if(!c)return;
  const s=builderState.step;
  if(s===0){
    // Quiz questions
    qvRender();
  } else if(s===1){
    // Quiz results
    c.innerHTML = _qvResultHTML();
  } else if(s===2){
    renderProductSelect(c);
  } else {
    // Adapter: convert v2 answers to old format for the 200+ references in renderRoutineResult
    if(qvState.a && Object.keys(qvState.a).length>0 && !builderState.answers._isV2){
      builderState.answers = adaptV2Answers(qvState.a);
    }
    renderRoutineResult(c);
  }
}


function renderProductSelect(c){
  // Render full structure ONCE. Search input is created and never re-rendered.
  c.innerHTML=`
    <div class="builder-card">
      <div class="builder-step-hd"><div class="step-badge">✦</div><div><div class="step-title">${t('prod_select_title')}</div><div class="step-sub">${t('prod_select_sub')}</div></div></div>
      <div class="prod-search-container"><button class="prod-dense-btn" type="button" onclick="toggleShelfDense(this)" title="Compact view">⊟</button>
        <div class="prod-search-wrap"><span class="prod-search-icon">🔍</span><input type="text" class="prod-search-input" id="prod-search-box" placeholder="${t('prod_search_placeholder')}" value="${builderState.prodSearchQuery||''}" autocomplete="off"></div>
        <button class="prod-search-btn" type="button" id="prod-reset-btn">${t('prod_reset_search')}</button>
      </div>
      <div id="prod-results-area"></div>
      <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-rose" type="button" onclick="generateRoutine()">${t('prod_build_routine')}</button>
        <button class="btn btn-ghost" type="button" onclick="builderBack()">${t('bldr_back')}</button>
      </div>
    </div>`;
  
  // Attach listeners DIRECTLY to the search input (no re-render of input!)
  const input=c.querySelector('#prod-search-box');
  const resetBtn=c.querySelector('#prod-reset-btn');
  if(input){
    input.addEventListener('input',function(e){
      builderState.prodSearchQuery=e.target.value;
      renderProductList(); // Only updates the LIST, never the input
    });
  }
  if(resetBtn){
    resetBtn.addEventListener('click',function(){
      builderState.prodSearchQuery='';
      if(input)input.value='';
      renderProductList();
    });
  }
  
  // Initial product list render
  renderProductList();
}

function toggleShelfDense(btn){
  var area=document.getElementById('prod-results-area');
  if(!area)return;
  var scroll=area.querySelector('.prod-picker-scroll');
  if(!scroll)return;
  scroll.classList.toggle('prod-dense');
  var isDense=scroll.classList.contains('prod-dense');
  btn.textContent=isDense?'⊞':'⊟';
  btn.title=isDense?'Card view':'Compact view';
  try{localStorage.setItem('gp_shelf_dense',isDense?'1':'0');}catch(e){}
}
function togglePickerBrand(hdr){
  var isOpen=hdr.classList.toggle('open');
  hdr.setAttribute('aria-expanded',isOpen);
  var list=hdr.nextElementSibling;
  if(list)list.style.display=isOpen?'':'none';
}
function renderProductList(){
  const resultsArea=document.getElementById('prod-results-area');
  if(!resultsArea)return;
  
  const searchQuery=builderState.prodSearchQuery||'';
  let filtered=PRODUCT_DB;
  if(searchQuery.trim()){
    const q=searchQuery.toLowerCase();
    filtered=PRODUCT_DB.filter(p=>{
      const searchText=[p.brand,p.name,p.category,...(p.concerns||[]),...(p.keyIngredients||[]),...(p.activeIngredients||[]),...(p.formula||[])].join(' ').toLowerCase();
      return searchText.includes(q);
    });
  }
  const selectedCount=builderState.selectedIds.length;
  const grouped={};filtered.forEach(p=>{if(!grouped[p.brand])grouped[p.brand]=[];grouped[p.brand].push(p);});
  const brandList=Object.keys(grouped).sort();
  
  if(filtered.length===0){
    resultsArea.innerHTML=`<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">${t('prod_no_match')}</div></div>`;
    return;
  }
  
  resultsArea.innerHTML=`
    <div class="prod-picker-scroll">
      ${brandList.map(brand=>{
        const prods=grouped[brand];
        return `<div class="prod-brand-group">
          <div class="prod-brand-header open" onclick="togglePickerBrand(this)" tabindex="0" role="button" aria-expanded="true"><span class="prod-brand-name">${brand}</span><span class="brand-count">${prods.length}</span><span class="prod-brand-arrow">▼</span></div>
          <div class="prod-brand-list">
            ${prods.map(p=>`
              <div class="prod-pick-card ${builderState.selectedIds.includes(p.id)?'selected':''}" id="bpk-${p.id}" onclick="toggleBuilderProduct(${p.id},this)">
                <div class="prod-pick-emoji">${prodEmoji(p)}</div>
                <div class="prod-pick-info">
                  <div class="prod-pick-brand">${p.brand}</div>
                  <div class="prod-pick-name">${p.name}</div>
                  <div class="prod-pick-cat">${displayCategory(p)}</div>
                </div>
                <div class="prod-pick-check">✓</div>
              </div>
            `).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="prod-selection-meta">${_selectionMetaHtml()}</div>
  `;
  try{if(localStorage.getItem('gp_shelf_dense')==='1'){var _sc=resultsArea.querySelector('.prod-picker-scroll');if(_sc)_sc.classList.add('prod-dense');var _db=document.querySelector('.prod-dense-btn');if(_db){_db.textContent='\u229e';_db.title='Card view';}}}catch(e){}
}

// Over-selection detector — flags categories where the user stacked more than they need.
// The routine engine only uses 1–2 per slot, so extras just rotate and make picks feel random.
function _overSelectedCategories(){
  const sel=PRODUCT_DB.filter(p=>builderState.selectedIds.includes(p.id));
  const counts={};
  sel.forEach(p=>{const c=normalizedCategory(p);counts[c]=(counts[c]||0)+1;});
  const watch={cleanser:3,'oil cleanser':3,moisturizer:3,toner:3,'toner pad':3,essence:3,sunscreen:2,eye:2,'eye cream':2,mist:3,serum:4};
  const over=[];
  Object.keys(counts).forEach(c=>{const th=watch[c];if(th&&counts[c]>=th)over.push({cat:c,n:counts[c]});});
  return over.sort((a,b)=>b.n-a.n);
}
function _selectionMetaHtml(){
  const n=builderState.selectedIds.length;
  const selProds=PRODUCT_DB.filter(p=>builderState.selectedIds.includes(p.id));
  let previewHtml='';
  if(n>0){
    previewHtml='<div class="prod-sel-preview">'+selProds.map(p=>`<span class="prod-sel-chip" title="${p.brand} ${p.name}"><span class="prod-sel-chip-emoji">${prodEmoji(p)}</span><span class="prod-sel-chip-name">${p.name}</span></span>`).join('')+'</div>';
  }
  let html=`<div class="prod-selection-badge">${t('prod_selected_count')}: ${n}</div>${previewHtml}`;
  // Over-selection nudge REMOVED (2026-07-02, Bow): routines build from ALL owned products; the engine
  // will rotate + match per night/phase (deferred engine work). No cap or "too many" message. See memory.
  // Multiple leave-on exfoliating acids (e.g. an AHA and a BHA) → explain they're split across paths, never stacked.
  const _sel=PRODUCT_DB.filter(p=>builderState.selectedIds.includes(p.id));
  const _isCl=p=>/cleanser/.test(normalizedCategory(p)||'');
  const _exf=_sel.filter(p=>hasExfoliantAcid(p)&&p.subcategory!=='spot treatment'&&!_isCl(p)&&normalizedCategory(p)!=='peeling gel');
  const _types=[...new Set(_exf.map(p=>_acidType(p)).filter(Boolean))];
  if(_exf.length>=2||_types.length>=2){
    const _names={bha:'BHA',aha:'AHA',azelaic:'Azelaic',pha:'PHA'};
    const acids=_types.map(x=>_names[x]||x).join(' + ');
    html+=`<div class="info-box amber" style="margin-top:8px;display:flex;align-items:flex-start;gap:8px"><span style="font-size:1.05em;flex-shrink:0">💡</span><div style="font-size:.8rem;line-height:1.5">${tFmt('prod_acid_split_note',{acids})}</div></div>`;
  }
  return html;
}

function handleProdSearch(val){
  builderState.prodSearchQuery=val;
  renderProductList();
}
function toggleBuilderProduct(id,el){
  const i=builderState.selectedIds.indexOf(id);
  if(i===-1){builderState.selectedIds.push(id);el.classList.add('selected');}
  else{builderState.selectedIds.splice(i,1);el.classList.remove('selected');}
  // Update selection counter + over-selection nudge without re-rendering the whole list
  const meta=document.querySelector('.prod-selection-meta');
  if(meta)meta.innerHTML=_selectionMetaHtml();
}
function generateRoutine(){builderState.step=3;renderBuilderStep();}
function builderBack(){
  if(builderState.step===2){
    // Going back to quiz results — clear _isV2 so answers re-adapt from current quiz state
    if(builderState.answers) delete builderState.answers._isV2;
    builderState.step=1;
  } else if(builderState.step===3){
    builderState.step=2;
  } else if(builderState.step===1){
    builderState.step=0;
  }
  renderBuilderStep();
}

/* ═══ PHASE 3 SUB-PATH INFERENCE ═══ */
// Maps quiz goals / skin types to a Phase 3 focus sub-path: 'clarity' | 'tone' | 'renew'.
// Priority (safest + highest-value first): acne / comedones / congested → clarity;
// PIH / hyperpigmentation → tone; texture / aging → renew. No clear signal → renew (legacy default).
function _inferP3Focus(a){
  const goals=(a&&a.goals)||[];
  const skinTypes=(a&&a.skinTypes)||[];
  const has=(k)=>goals.includes(t(k));
  if(has('g_acne')||has('g_comedones')||skinTypes.includes(t('o_congested'))) return 'clarity';
  if(has('g_pih')||has('g_hyperpig')) return 'tone';
  if(has('g_texture')||has('g_antiaging')||has('g_fine_lines')||has('g_wrinkles')) return 'renew';
  return 'renew';
}

/* ═══ ENTRY ASSESSMENT PLACEMENT ═══ */
// Computes the appropriate starting phase based on quiz answers.
// Safety guards always take priority; scoring system handles nuanced cases.
function _computeStartingPhase(a){
  const skinTypes=a.skinTypes||[];

  // ── SAFETY GUARDS (force Phase 1 regardless of score) ──────────────────────
  if(a.barrierCondition===t('o_very_damaged'))          return 'p1';
  if(a.currentIrritation===t('o_irritation_yes'))       return 'p1';
  if(a.redness===t('o_high'))                            return 'p1';
  if(a.acneLevel===t('o_severe'))                        return 'p1';
  if(skinTypes.includes(t('o_reactive')))                return 'p1';

  // ── SCORING ─────────────────────────────────────────────────────────────────
  let score=0;

  // Barrier health — most important signal
  if(a.barrierCondition===t('o_healthy'))               score+=3;
  else if(a.barrierCondition===t('o_unsure'))           score+=1;
  else                                                   score-=2; // slightly damaged

  // Sensitivity level
  if(a.sensitivity===t('o_low'))                        score+=2;
  else if(a.sensitivity===t('o_medium'))                score+=1;
  else                                                   score-=2; // high

  // Current irritation
  if(a.currentIrritation===t('o_irritation_no'))        score+=2;
  else if(a.currentIrritation===t('o_irritation_little'))score+=0;
  // yes already caught by safety guard above

  // Redness
  if(a.redness===t('o_none'))                           score+=1;
  else if(a.redness===t('o_medium'))                    score+=0;
  else                                                   score-=2; // high (not caught above = medium-high)

  // Active experience — key differentiator for Phase 3
  if(a.activeExperience===t('o_exp_regular'))           score+=3;
  else if(a.activeExperience===t('o_exp_tried'))        score+=1;
  // never = 0

  // Skin type modifiers
  if(skinTypes.includes(t('o_sensitive')))              score-=1;
  if(skinTypes.includes(t('o_barrier')))                score-=2;

  // Acne severity modifier
  if(a.acneLevel===t('o_moderate')||a.acneLevel===t('o_severe')) score-=1;

  // ── PLACEMENT ────────────────────────────────────────────────────────────────
  // Phase 3: requires BOTH regular active experience AND a high stability score.
  // Score alone is not enough — retinal/AHA should only go to users already familiar with actives.
  if(score>=7 && a.activeExperience===t('o_exp_regular')) return 'p3';
  // Phase 2: stable enough to skip barrier repair (score ≥ 3)
  if(score>=3) return 'p2';
  // Phase 1: everything else — barrier repair first
  return 'p1';
}

/* ═══ ROUTINE RESULT ═══ */
/* Renders the routine result inside the Routine Builder (with builder-specific actions) */
function renderRoutineResult(c){
  // Preserve id across re-renders of the same session result; only create a new id
  // the first time we land on the result step.
  const existingId=builderState.routineData&&builderState.routineData.id;
  const rd={
    id:existingId||Date.now().toString(),
    name:(builderState.routineData&&builderState.routineData.name)||(typeof _mrrL==='function'?_mrrL('My Glowphase Routine','รูทีน Glowphase ของฉัน'):'My Glowphase Routine'),
    createdAt:(builderState.routineData&&builderState.routineData.createdAt)||new Date().toISOString(),
    updatedAt:new Date().toISOString(),
    goals:builderState.answers.goals||[],
    skinTypes:builderState.answers.skinTypes||[],
    selectedIds:builderState.selectedIds.slice(),
    answers:Object.assign({},builderState.answers)
  };
  // Compute phase count so we can persist it on routineData (used by saved routine cards)
  const _selected=PRODUCT_DB.filter(p=>rd.selectedIds.includes(p.id));
  const _hasActives=_selected.some(p=>hasRetinoid(p)||hasExfoliantAcid(p)||hasBenzoylPeroxide(p));
  const _needsAA=rd.answers.agingConcerns===t('o_yes')||(rd.answers.goals||[]).some(g=>[t('g_antiaging'),t('g_elasticity'),t('g_fine_lines'),t('g_wrinkles')].includes(g));
  rd.phases=(_needsAA||_hasActives)?4:2;   // Maintenance-for-all: any routine with a treatment track ends at P4 Maintenance (not aging-gated)
  // P4 maintenance focus from the user's dominant goal (was always defaulting to 'aging')
  if(!rd.p4Focus){
    const _g=rd.answers.goals||[];
    const _has=k=>_g.includes(t(k));
    if(_needsAA) rd.p4Focus='aging';
    else if(_has('g_barrier')||_has('g_calm')||rd.answers.sensitivity===t('o_high')||rd.answers.barrierCondition===t('o_very_damaged')||rd.answers.barrierCondition===t('o_slightly')) rd.p4Focus='barrier';
    else rd.p4Focus='glow';   // glow = general radiance + clarity/spot maintenance (covers glow/glass/pigment/acne)
  }
  // Entry assessment — compute and persist the starting phase
  if(!rd.startingPhase) rd.startingPhase=_computeStartingPhase(rd.answers);
  // Never place beyond the routine's phase count (e.g. p3 when only 2 phases)
  const _phaseNums={'p1':1,'p2':2,'p3':3,'p4':4};
  if((_phaseNums[rd.startingPhase]||1)>rd.phases) rd.startingPhase='p'+(rd.phases);
  builderState.routineData=rd;

  // Render the full result body + recommendations + builder action buttons
  c.innerHTML=`
    <div class="qv-wrap">
    ${renderRoutineResultBody(rd, true)}
    ${renderRecommendationsHTML(rd)}
    <div class="qv-card" style="margin-top:14px">
      <div class="qv-nav">
        <button class="btn btn-rose" onclick="saveCurrentRoutine()">${t('btn_save_routine')}</button>
        <button class="btn btn-ghost" onclick="initBuilder()">${t('btn_start_over')}</button>
        <button class="btn btn-outline" onclick="showPage('conflict',null)">${t('btn_check_ingredients')}</button>
      </div>
    </div>
    </div>`;
  attachDayInteractions();
}

/* Returns the bha/retinal/aha/peel active-ingredient flags for a given phase.
   p1 = Barrier Repair → no actives; p2 adds BHA; p3/p4 add retinal, AHA, peel.
   data is the object stored in window._glowPhaseData[cardId]. */
function _getPhaseActives(data,pid){
  if(pid==='p1')return{bha:false,retinal:false,aha:false,peel:false};
  if(pid==='p2')return{bha:data.bha,retinal:false,aha:false,peel:false};
  // D-3: Ease-in (active introduction) — ONE gentle exfoliant only, no retinal/peel/spot-BHA. Buffered ramp.
  if(pid==='pei')return{bha:false,retinal:false,aha:data.ahaBHA||data.ahaAZ||data.aha,peel:false};
  if(pid==='p3'){
    const focus=data.p3Focus||(data._answersWithDayProducts&&data._answersWithDayProducts._p3Focus)||'renew';
    // #3 sub-type gating — read the ACTIVE focus's 2b sub-types (empty array → identical to prior behavior).
    const _fs=(data._answersWithDayProducts&&data._answersWithDayProducts._focusSubtype)||{};
    const _st=_fs[focus]||[]; const _has=(k)=>_st.indexOf(k)!==-1;
    // Clarity — BHA-led for acne/clogged pores. Retinal-free. Suppress physical peel on ACTIVE inflamed acne (irritation).
    if(focus==='clarity')return{bha:data.bha,retinal:false,aha:data.ahaBHA||data.ahaAZ||data.aha,peel:(_has('active')?false:data.peel)};
    // Even Tone — PIE (vascular) & melasma need CALMING, not exfoliation (SKINCARE_RESEARCH §2):
    // azelaic-only, suppress AHA / retinal / physical peel to avoid prolonging redness / rebound.
    if(focus==='tone'){
      if(_has('pie')||_has('melasma'))return{bha:false,retinal:false,aha:data.ahaAZ||false,peel:false};
      return{bha:data.bha,retinal:false,aha:data.ahaAZ||data.ahaAHA||data.aha,peel:false};
    }
    // renew (default) → full Phase 3 actives below (paced retinal). Any exfoliant.
  }
  if(pid==='p4'){
    // _glowPhaseData never carries p4Focus, so this silently resolved to 'aging' for EVERY user -
    // a Barrier-focus maintenance routine was being handed retinal, peel and acids it must not get.
    // p3 already read the answers fallback; p4 was missing it.
    const focus=data.p4Focus||(data._answersWithDayProducts&&data._answersWithDayProducts._p4Focus)||'aging';
    if(focus==='barrier')return{bha:false,retinal:false,aha:false,peel:false};
    // Glow — AHA for radiance/texture. Aging — AHA texture + paced retinal.
    if(focus==='glow')return{bha:data.bha,retinal:false,aha:data.ahaAHA||data.ahaAZ||data.aha,peel:false};
    if(focus==='aging')return{bha:data.bha,retinal:data.retinalProd,aha:data.ahaAHA||data.aha,peel:data.peel};
  }
  return{bha:data.bha,retinal:data.retinalProd,aha:data.aha,peel:data.peel};
}

/* Pure renderer — turns a routineData object into the full result HTML.
   Used by BOTH the Routine Builder (after generation) AND My Routine (saved view).
   This is what guarantees a saved routine displays identically to a freshly-built one.
   Uses the Glowphase safety layer (normalizedCategory + isSunscreenProduct + prodEmoji)
   so mislabeled sunscreens are still placed in the SPF slot and no "undefined" icons render. */
function renderRoutineResultBody(rd, _recordUsage, _asParts){
  const selected=PRODUCT_DB.filter(p=>(rd.selectedIds||[]).includes(p.id));
  const a=rd.answers||{};
  const isMature=(a.skinTypes||[]).includes(t('o_mature'));
  const isHighSens=a.sensitivity===t('o_high');
  const isBarrierHealthy=a.barrierCondition===t('o_healthy');
  const isDrySkin=(a.skinTypes||[]).some(s=>s===t('o_dry'));
  const isDamagedBarrier=a.barrierCondition===t('o_slightly')||a.barrierCondition===t('o_very_damaged')||(a.skinTypes||[]).includes(t('o_barrier'));
  const needsExtraOcclusion=isDrySkin||isDamagedBarrier;
  const isSimplePref=a.complexity===t('o_simple');
  const _varSeed=parseInt((rd.id||Date.now().toString()).slice(-2))||0;
  const hasActives=selected.some(p=>hasRetinoid(p)||hasExfoliantAcid(p)||hasBenzoylPeroxide(p));
  const usesDevice=a.usesDevice===t('o_yes');
  const needsAntiAging=a.agingConcerns===t('o_yes')||(a.goals||[]).some(g=>[t('g_antiaging'),t('g_elasticity'),t('g_fine_lines'),t('g_wrinkles')].includes(g));
  const byCategory=(cat)=>selected.find(p=>normalizedCategory(p)===cat||p.subcategory===cat);
  const byCategories=(cats)=>selected.filter(p=>cats.includes(normalizedCategory(p)));
  // Goal-aware product picker: scores each candidate against user answers and picks the best fit.
  // Falls back to first match when scores are tied or only one candidate exists.
  const bestByCategory=(cat)=>{
    const candidates=selected.filter(p=>normalizedCategory(p)===cat||p.subcategory===cat);
    if(!candidates.length)return null;
    if(candidates.length===1)return candidates[0];
    const scored=candidates.map(p=>({p,s:scoreProductForUser(p,a)})).sort((a,b)=>b.s-a.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  };
  // Deterministic best-fit picker for slots that previously used raw database order (.find()).
  // Identical scoring + tie-break to bestByCategory: highest scoreProductForUser(p,a), ties within
  // 2 pts resolved by _varSeed (routine id) — no randomness, one product, stable across re-renders.
  const _bestFit=(cands)=>{
    if(!cands||!cands.length)return null;
    if(cands.length===1)return cands[0];
    const scored=cands.map(p=>({p,s:scoreProductForUser(p,a)})).sort((x,y)=>y.s-x.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  };
  // Oil/balm cleanser first (best-fit), then 'oil cleanser' category, then any cleanser — each rung best-fit, not database order.
  const c1=_bestFit(selected.filter(p=>p.subcategory==='cleansing balm'||p.subcategory==='cleansing oil'))||_bestFit(selected.filter(p=>normalizedCategory(p)==='oil cleanser'||p.subcategory==='oil cleanser'))||_bestFit(selected.filter(p=>normalizedCategory(p)==='cleanser'||p.subcategory==='cleanser'));
  // Water cleanser second (best-fit), excluding whatever c1 resolved to — preserves oil/balm-first separation and no duplication.
  const c2=_bestFit(selected.filter(p=>p.category==='cleanser'&&p.subcategory!=='cleansing balm'&&p.subcategory!=='cleansing oil'&&p!==c1));
  // Toner slot: regular toners + non-exfoliating toner pads (hydrating/calming pads)
  // Exfoliating toner pads (BHA/AHA/PHA) are routed to the exfoliant slot below — they are NOT toners.
  const _isExfPad=p=>normalizedCategory(p)==='toner pad'&&hasExfoliantAcid(p);
  const _isTonerSlotPad=p=>normalizedCategory(p)==='toner pad'&&!hasExfoliantAcid(p);
  // Toner pads must not displace a real liquid toner: only fall back to pads when no real toner is owned
  const _realToners=selected.filter(p=>normalizedCategory(p)==='toner');
  const allToners=_realToners.length?_realToners:selected.filter(p=>_isTonerSlotPad(p));
  const _safeToners=allToners.filter(p=>!hasExfoliantAcid(p));
  const toner=(()=>{if(!_safeToners.length)return allToners[0]||null;if(_safeToners.length===1)return _safeToners[0];const _tScored=_safeToners.map(p=>({p,s:scoreProductForUser(p,a)})).sort((x,y)=>y.s-x.s);const _tTop=_tScored[0].s;const _tTier=_tScored.filter(x=>x.s>=_tTop-2);return _tTier[_varSeed%_tTier.length].p;})();
  const essence=bestByCategory('essence');
  const serum=bestByCategory('serum');
  // Smart night serum: prefer calming+barrier-safe → barrier-safe → night-suitable → last resort
  const allSelectedSerums=selected.filter(p=>['serum','ampoule'].includes(normalizedCategory(p)));
  const nightSerum=(()=>{
    if(!allSelectedSerums.length)return null;
    const scored=allSelectedSerums.map(p=>({p,s:scoreProductForUser(p,a)+(isNightSuitableSerum(p)?2:0)+(isBarrierSafeProduct(p)?1:0)+(hasCalmingIngredient(p)?1:0)+(!p.daytimeOnly?0.5:0)})).sort((a,b)=>b.s-a.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  })();
  // Dry skin: prefer rich/heavy moisturizers by boosting their score
  const moist=(()=>{
    // Moisturizer slot uses real moisturizers; gel creams are a separate optional support layer (Step 10).
    // A gel cream only becomes the moisturizer when no real moisturizer is owned.
    const _realMc=selected.filter(p=>normalizedCategory(p)==='moisturizer'||p.subcategory==='moisturizer');
    const _mc=_realMc.length?_realMc:selected.filter(p=>normalizedCategory(p)==='gel cream');
    if(!_mc.length)return null;
    if(_mc.length===1)return _mc[0];
    const scored=_mc.map(p=>({p,s:scoreProductForUser(p,a)+(isDrySkin&&isHeavyMoisturizer(p)?3:0)})).sort((x,y)=>y.s-x.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  })();
// Sleeping masks/packs are occlusive last-step treatments — detect by category or subcategory
const sleepingPack=_bestFit(selected.filter(p=>normalizedCategory(p)==='sleeping mask'||p.subcategory==='sleeping mask'||p.subcategory==='sleeping pack'))||null;
  const mistProd=_bestFit(selected.filter(p=>normalizedCategory(p)==='mist'))||null;
  // Dedicated sunscreen category preferred first (best-fit), then any SPF-bearing product — mirrors prior priority.
  const spf=_bestFit(selected.filter(p=>normalizedCategory(p)==='sunscreen'||p.subcategory==='sunscreen'))||_bestFit(selected.filter(p=>isSunscreenProduct(p)));
  // Real device-gel category preferred first (best-fit), then any device-compatible (medicubeMode) product — mirrors prior priority.
  const deviceGel=_bestFit(selected.filter(p=>normalizedCategory(p)==='device gel'||p.subcategory==='device gel'))||_bestFit(selected.filter(p=>!!p.medicubeMode))||null;
  const eye=bestByCategory('eye')||bestByCategory('eye cream')||selected.find(p=>p.category==='eye cream'||p.subcategory==='eye cream');
  // Guard: if retinalProd or aha would point to the same product as moist,
  // null them out — a moisturizer containing retinol/AHA must not render twice
  // (once as moist, once as the active step). Use the product as moist only.
  const retinalProd=(()=>{
    const cands=selected.filter(p=>hasRetinoid(p)&&p!==moist&&p.category!=='eye cream'&&p.subcategory!=='eye cream');
    if(!cands.length)return null;
    const scored=cands.map(p=>({p,s:scoreProductForUser(p,a)})).sort((a,b)=>b.s-a.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  })();
  const bha=(()=>{
    const cands=selected.filter(p=>p.subcategory==='spot treatment');
    if(!cands.length)return null;
    const scored=cands.map(p=>({p,s:scoreProductForUser(p,a)})).sort((a,b)=>b.s-a.s);
    const topScore=scored[0].s;
    const tier=scored.filter(x=>x.s>=topScore-2);
    return tier[_varSeed%tier.length].p;
  })();
  // Leave-on chemical exfoliant pool (toner pads incl.; excludes spot treatments, cleansers, toner-slot pads).
  // A salicylic/PHA cleanser delivers its acid during wash-off, never as a leave-on step → excluded.
  const _isCleanserType=p=>/cleanser/.test(normalizedCategory(p)||'')||/cleansing/.test((p.subcategory||'').toLowerCase());
  const _exfPool=selected.filter(p=>(hasExfoliantAcid(p)||_isExfPad(p))&&p.subcategory!=='spot treatment'&&p!==moist&&!_isTonerSlotPad(p)&&!_isCleanserType(p)&&normalizedCategory(p)!=='peeling gel');
  const _pickExf=(pool)=>{if(!pool||!pool.length)return null;const sc=pool.map(p=>({p,s:scoreProductForUser(p,a)})).sort((x,y)=>y.s-x.s);const top=sc[0].s;const tier=sc.filter(x=>x.s>=top-2);return tier[_varSeed%tier.length].p;};
  const aha=_pickExf(_exfPool);
  // Acid-type-specific picks so each sub-path features the right acid (Clarity→BHA, Even Tone/P4→AHA).
  // A user who owns BOTH an AHA and a BHA then gets both used — on their matching paths — instead of one dropped.
  const _ahaBHA=_pickExf(_exfPool.filter(p=>_acidType(p)==='bha'));
  const _ahaAHA=_pickExf(_exfPool.filter(p=>_acidType(p)==='aha'));
  const _ahaAZ=_pickExf(_exfPool.filter(p=>_acidType(p)==='azelaic'));
  // Peeling gels resolve to 'peeling gel' category — treat as exfoliant in routine
  // Step 3 peel slot = PHYSICAL exfoliation only (peeling gel / gommage). Chemical exfoliants (AHA/BHA/PHA, incl. category 'exfoliant') flow to the AHA/BHA active step instead.
  const peel=selected.find(p=>normalizedCategory(p)==='peeling gel');
  // Pre-compute per-day toner/essence/serum for each phase plan using selectBestForDay().
  // This drives day-by-day product rotation: Mon–Sun each score independently by phase type,
  // so users see a variety of their suitable products across the week rather than the same pick daily.
  // moist is intentionally kept fixed — one consistent moisturizer per routine, no duplication or stacking.
  const _dpDayKeys=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  // Day-rotation toner pool excludes exfoliating pads (those rotate through exfoliant slot)
  const _dpTonerCands=_safeToners.length?_safeToners:allToners.filter(p=>!_isExfPad(p));
  const _dpEssenceCands=selected.filter(p=>normalizedCategory(p)==='essence'||p.subcategory==='essence');
  const _dpSerumCands=selected.filter(p=>['serum','ampoule'].includes(normalizedCategory(p)));
  // E-2 D: the moisturizer used to be pinned to a single product for the whole routine. That is
  // right for someone who owns one, but a user with several comparable creams got no variety in
  // the largest step of the night. Rotate across them - still exactly ONE per night, never
  // stacked. Anything that doubles as a strong active is excluded so it cannot render twice
  // (once as the moisturizer, once as the night's active).
  const _dpMoistCands=selected.filter(p=>(normalizedCategory(p)==='moisturizer'||p.subcategory==='moisturizer')
    && !isStrongActive(p) && p!==retinalProd && p!==aha && p!==peel && p!==bha);
  // D-0: journey week index — rotates each week's product assignments so week 2 ≠ week 1
  // (bounded to each slot's already-suitable candidate tier inside selectBestForDay).
  const _wk=_gpWeekIndex(rd);
  const _dayProducts={};
  // E-1 fix A: 'pei' was missing here, so Ease-in got NO per-day rotation and every
  // Ease-in night fell back to the single fixed toner/essence/serum (a direct cause of
  // "same products every night"). E-1 fix B: resolve the FOCUS plan (p3_clarity etc.) so
  // the night types the rotation scores against match the plan that actually renders.
  const _dpFocusKey=(pid)=>pid==='p4'?('p4_'+(rd.p4Focus||'aging'))
                          :(pid==='p3'?('p3_'+(rd.p3Focus||_inferP3Focus(a))):pid);
  ['p1','p2','pei','p3','p4'].forEach(pid=>{
    const _dpPlan=DAY_PLANS[_dpFocusKey(pid)]||DAY_PLANS[pid]||DAY_PLANS.p1;
    _dayProducts[pid]={};
    _dpDayKeys.forEach((d,di)=>{
      const _dpDay=_dpPlan[d];
      const _phType=_dpDay.recovery?'recovery':(_dpDay.retinal||_dpDay.aha)?'active':(_dpDay.device&&usesDevice)?'device':(pid==='p1'?'barrier':'normal');
      const _dayToner   = selectBestForDay(_dpTonerCands,   a, di, _phType, 'toner',   { weekIndex:_wk });
      const _dayEssence = selectBestForDay(_dpEssenceCands, a, di, _phType, 'essence', { alreadySelected: [_dayToner].filter(Boolean), weekIndex:_wk });
      const _daySerum   = selectBestForDay(_dpSerumCands,   a, di, _phType, 'serum',   { alreadySelected: [_dayToner, _dayEssence].filter(Boolean), weekIndex:_wk });
      const _dayMoist   = (_dpMoistCands.length>1)
        ? selectBestForDay(_dpMoistCands, a, di, _phType, 'moisturizer', { alreadySelected: [_dayToner, _dayEssence, _daySerum].filter(Boolean), weekIndex:_wk })
        : undefined;   // one (or none) owned -> leave the routine's fixed pick alone
      _dayProducts[pid][d] = { toner: _dayToner, essence: _dayEssence, serum: _daySerum, moist: _dayMoist };
    });
  });
  // Attach computed rotation map to answers so renderPhase() can read per-day picks
  // Include p4Focus so renderPhase can pick the right day plan
  const _p4FocusInit=rd.p4Focus||'aging';
  // Phase 3 sub-path: use saved focus if present, else auto-infer from goals. Persist it for later renders.
  const _p3FocusInit=rd.p3Focus||_inferP3Focus(a);
  rd.p3Focus=_p3FocusInit;
  // Live barrier signal from the Weekly Skin Check (latest score within 3 days + recovery-mode flag),
  // passed into renderPhase so Phase 2+ suppression follows the weekly check instead of the day-one quiz.
  const _inRecoveryMode=!!rd.inRecoveryMode;
  const _recentWscScore=(()=>{const h=rd.wscHistory;if(!h||!h.length)return null;const last=h[h.length-1];const THREE_DAYS=3*24*60*60*1000;if(!last||!last.date||(Date.now()-new Date(last.date).getTime())>THREE_DAYS)return null;return last.score;})();
  // Barrier-only reading of the same check-in (breakouts excluded), used by the live suppression
  // gate. Kept separate from _recentWscScore so anything still wanting the raw composite is unaffected.
  const _recentWscBarrier=(()=>{const h=rd.wscHistory;if(!h||!h.length)return null;const last=h[h.length-1];const THREE_DAYS=3*24*60*60*1000;if(!last||!last.date||(Date.now()-new Date(last.date).getTime())>THREE_DAYS)return null;return (typeof _wscBarrierScore==='function')?_wscBarrierScore(last):null;})();
  // Daily Skin Check: resolve tonight's adjustment ONLY if an answer was logged for today.
  // Recomputed each evening; a new day with no answer → null → routine renders normally.
  const _dscTonight=(()=>{const dt=rd.dscToday;if(!dt||dt.date!==_getTodayDate())return null;return _dscResolve(dt.reactivity,dt.q2);})();
  const _answersWithDayProducts=Object.assign({},a,{_dayProducts,_dpPools:{toner:_dpTonerCands,essence:_dpEssenceCands,serum:_dpSerumCands},_dpWeek:_wk,_dpAnchor:(rd.phaseStartedAt||rd.createdAt||null),_p4Focus:_p4FocusInit,_p3Focus:_p3FocusInit,_inRecoveryMode,_recentWscScore,_recentWscBarrier,_dscTonight,_addedFocus:(rd.addedFocus||[]),_focusSubtype:(rd.focusSubtype||{})});
  const numPhases=rd.phases||(needsAntiAging?4:(hasActives?3:2));
  const _baseIds=['p1','p2','p3','p4'].slice(0,numPhases);
  // D-3: insert the new "Ease-in" (active introduction) phase between Hydration (p2) and Treatment (p3),
  // but only when the journey actually reaches treatment (numPhases>=3). Barrier/Hydration-only journeys skip it.
  const phaseIds=(numPhases>=3)?['p1','p2','pei'].concat(_baseIds.slice(2)):_baseIds;
  // Entry assessment — determine starting phase
  const _startPid=rd.startingPhase&&phaseIds.includes(rd.startingPhase)?rd.startingPhase:'p1';
  // ── Activate the existing rotation memory (no scoring change) ──────────────────
  // Record the toner/essence/serum actually placed in this week's ACTIVE-phase rotation, so the
  // already-present _gpRotPenalty recency penalty starts working on future generations. Only runs
  // on a fresh BUILD (_recordUsage=true from renderRoutineResult). Saved-view / re-render callers
  // pass nothing → no record → a saved routine still displays identically each time it is opened.
  if(_recordUsage){
    try{
      const _rotWeek=_dayProducts[_startPid]||{};
      const _rotSeen=new Set();
      _dpDayKeys.forEach(d=>{
        const _rd=_rotWeek[d];
        if(_rd){[_rd.toner,_rd.essence,_rd.serum].forEach(pr=>{
          if(pr&&pr.id&&!_rotSeen.has(pr.id)){_rotSeen.add(pr.id);_gpRotMarkUsed(pr);}
        });}
      });
    }catch(_e){/* rotation memory is best-effort; never block render */}
  }
  // Actives available in the starting phase
  const _startBha=_startPid!=='p1'?bha:null;
  const _startRetinal=(_startPid==='p3'||_startPid==='p4')?retinalProd:null;
  const _startAha=(_startPid==='p3'||_startPid==='p4')?aha:null;
  const _startPeel=(_startPid==='p3'||_startPid==='p4')?peel:null;
  // Placement banner text
  const _eaBannerKey='ea_banner_'+_startPid;
  const _eaBanner=_startPid!=='p1'?`<div class="info-box" style="margin-bottom:14px;background:linear-gradient(135deg,rgba(174,239,255,0.18),rgba(221,244,255,0.22));border:1.5px solid rgba(142,200,219,0.4);display:flex;align-items:flex-start;gap:10px"><span style="font-size:1.2em;flex-shrink:0">🎯</span><div><strong>${t(_eaBannerKey+'_title')}</strong><div style="font-size:.82rem;color:#5E6E76;margin-top:3px;line-height:1.5">${t(_eaBannerKey+'_body')}</div></div></div>`:'';
  const conflicts=detectConflicts(selected);
  const analyses=analyzeRoutine(selected,a);

  // Store all computed params keyed by cardId so switchRoutinePhase/selectDay can re-render
  // without recomputing products from scratch. Only one phase + one day panel live in DOM at once.
  const cardId='gc-'+(rd.id||'draft');
  if(!window._glowPhaseData)window._glowPhaseData={};
  window._glowPhaseData[cardId]={
    selected,c1,c2,toner,essence,nightSerum,moist,deviceGel,usesDevice,
    bha,retinalProd,aha,ahaBHA:_ahaBHA,ahaAHA:_ahaAHA,ahaAZ:_ahaAZ,peel,isMature,isHighSens,isBarrierHealthy,
    eye,sleepingPack,mistProd,_answersWithDayProducts,numPhases,phaseIds,_startPid
  };
  // Route the starting-phase actives through _getPhaseActives so the first paint matches tab-switch re-renders
  // (acid-type-aware exfoliant included). _startBha/_startAha below remain for any legacy references.
  const _sa=_getPhaseActives(window._glowPhaseData[cardId],_startPid);
  // ── MY ROUTINE REDESIGN: return named section parts for the tabbed shell ──
  // (default path below is unchanged — the Builder result view still gets the full card string)
  if(_asParts){
    const _hdr=`<div class="builder-step-hd"><div class="step-badge">✓</div><div><div class="step-title">${rd.name||t('result_name_default')}</div><div class="step-sub">${tFmt('result_based_on',{n:selected.length})}</div></div></div>${isMature?`<div class="info-box blue" style="margin-bottom:14px">🌿 <strong>${t('result_mature_label')}</strong> ${t('result_mature_body')}</div>`:''}`;
    const _analyses=`<div class="analysis-wrap">${analyses.map(an=>`<div class="analysis-item"><div class="a-head ${an.type}">${an.icon} ${an.title}</div><div class="a-body">${an.body}</div></div>`).join('')}${conflicts.length?`<div class="analysis-item"><div class="a-head danger">⚠️ ${t('analysis_conflicts')}</div><div class="a-body">${conflicts.map(x=>`<div style="margin-bottom:5px">🚫 <strong>${x.combo}</strong> — ${t(x.reasonKey)}</div>`).join('')}</div></div>`:`<div class="analysis-item"><div class="a-head ok">✅ ${t('analysis_ok')}</div><div class="a-body">${t('result_no_conflict_body')}</div></div>`}</div>`;
    const _morning=renderMorningPhases(selected,toner,essence,serum,moist,spf,c1,c2,isHighSens,eye,a,mistProd);
    const _phaseDots={p1:'#4FB8D6',p2:'#2FB0D8',pei:'#33C6A0',p3:'#9B86E0',p4:'#8AA4B4'};
    const _phaseNav=`<div class="mrr-sellabel">${t('myr_phase_label')}</div><div class="phase-nav mrr-phasenav" id="routine-phase-nav">${phaseIds.map((pid)=>`<button class="phase-tab mrr-pbtn pa-${pid} ${pid===_startPid?'active':''}" data-phase="${pid}" onclick="mrrPhaseTab('${pid}',this)"><span class="mrr-pdot" style="background:${_phaseDots[pid]}"></span>${t('myr_ph'+pid.replace('p',''))}</button>`).join('')}</div>`;
    const _area=`<div class="active-phase-area">${renderPhase(_startPid,selected,c1,c2,toner,essence,nightSerum,moist,deviceGel,usesDevice,_sa.bha,_sa.retinal,_sa.aha,_sa.peel,isMature,isHighSens,'active',_startPid==='p1'&&isBarrierHealthy,eye,sleepingPack,_answersWithDayProducts,mistProd,'Mon')}</div>`;
    const _eve=`<div class="mrr-evening">${_phaseNav}<div class="mrr-steps-wrap"><div class="mrr-stepslock"></div>${_area}</div></div>`;
    const _morn=`<div class="mrr-morning" style="display:none">${_morning}</div>`;
    const _toggle=`<div class="mrr-toggle"><button class="mrr-seg" onclick="mrrToggle(this,'morn')">☀️ ${t('myr_toggle_morning')}</button><button class="mrr-seg active" onclick="mrrToggle(this,'eve')">🌙 ${t('myr_toggle_evening')}</button></div>`;
    const _card=`<div class="builder-card mrr-card-accent pa-${_startPid}" data-card-id="${cardId}">${_hdr}${_eaBanner}${_toggle}${_morn}${_eve}</div>`;
    return { cardId, card:_card, analyses:_analyses };
  }
  return `
    <div class="qv-card" data-card-id="${cardId}">
      <div class="qv-step-hd">
        <div class="qv-badge"><span class="qv-badge-star">✦</span></div>
        <div><div class="qv-title">${rd.name||t('result_name_default')}</div><div class="qv-sub">${tFmt('result_based_on',{n:selected.length})}</div></div>
      </div>
      <div class="qv-tiles">
        <div class="qv-tile"><div class="qv-tile-k">Products</div><div class="qv-tile-v">${selected.length}</div></div>
        <div class="qv-tile"><div class="qv-tile-k">Phases</div><div class="qv-tile-v">${numPhases}</div></div>
        <div class="qv-tile"><div class="qv-tile-k">Starting</div><div class="qv-tile-v">${tFmt('result_phase_label',{n:_phDisp(_startPid)})}</div></div>
      </div>
      ${isMature?`<div class="qv-notice" style="margin-bottom:14px">🌿 <strong>${t('result_mature_label')}</strong> ${t('result_mature_body')}</div>`:''}
      <div class="qv-section-title">Routine Analysis</div>
      ${analyses.map(an=>`<div class="qv-pattern-card"><div class="qv-pattern-name">${an.icon} ${an.title}</div><div class="qv-pattern-desc">${an.body}</div></div>`).join('')}
      ${conflicts.length?`<div class="qv-pattern-card" style="border-color:rgba(184,64,64,0.25)"><div class="qv-pattern-name" style="color:var(--red)">⚠️ ${t('analysis_conflicts')}</div><div class="qv-pattern-desc">${conflicts.map(x=>`<div style="margin-bottom:5px">🚫 <strong>${x.combo}</strong> — ${t(x.reasonKey)}${x.fix?_confFixLine(x.fix):''}</div>`).join('')}</div></div>`:`<div class="qv-pattern-card" style="border-color:rgba(76,175,80,0.3)"><div class="qv-pattern-name" style="color:var(--green)">✅ ${t('analysis_ok')}</div><div class="qv-pattern-desc">${t('result_no_conflict_body')}</div></div>`}
      ${_eaBanner}
      <div class="qv-section-title">${t('morning_routine')}</div>
      <div class="qv-phase-why">${t('result_daily_every_day')}</div>
      ${renderMorningPhases(selected,toner,essence,serum,moist,spf,c1,c2,isHighSens,eye,a,mistProd)}
      <div class="qv-section-title" style="margin-top:22px">${t('night_routine')}</div>
      <div class="phase-nav" id="routine-phase-nav">${phaseIds.map((pid)=>`<button class="phase-tab ${pid===_startPid?'active':''}" data-phase="${pid}" onclick="switchRoutinePhase('${pid}',this)">${tFmt('result_phase_label',{n:_phDisp(pid)})}</button>`).join('')}</div>
      <div style="font-size:0.75rem;color:var(--text-secondary,#8899A6);margin:4px 0 6px;opacity:0.8">${t('phase_tab_hint')}</div>
      <div class="active-phase-area">${renderPhase(_startPid,selected,c1,c2,toner,essence,nightSerum,moist,deviceGel,usesDevice,_sa.bha,_sa.retinal,_sa.aha,_sa.peel,isMature,isHighSens,'active',_startPid==='p1'&&isBarrierHealthy,eye,sleepingPack,_answersWithDayProducts,mistProd,'Mon')}</div>
    </div>`;
}

/* ═══ MORNING PHASES ═══ */
/* Always renders 3 morning phase tabs: Barrier Repair / Normal / Makeup Prep.
   Replaces the old single static morning block. */
function renderMorningPhases(selected,toner,essence,serum,moist,spf,c1,c2,isHighSens,eye,answers,mistProd){
  const _mpIsSimple=answers&&answers.complexity===t('o_simple');
  const _mpMistSub=mistProd?mistSubtype(mistProd):null;
  const _mpMistHydrating=!!(mistProd&&(_mpMistSub==='hydrating'||_mpMistSub==='soothing'||_mpMistSub==='glow'));
  const _mpMistMilky=!!(mistProd&&_mpMistSub==='milky');
  const _mpMistBarrier=!!(mistProd&&_mpMistSub==='barrier');
  const _mpMistSetting=!!(mistProd&&_mpMistSub==='setting');
  const c1IsBalm=c1&&(c1.subcategory==='cleansing balm'||c1.subcategory==='cleansing oil');
  const waterCleanse=c2||(!c1IsBalm&&c1?c1:null);
  const makeupSerum=selected.find(p=>p.makeupPrep&&(p.category==='serum'||p.category==='essence')&&!hasRetinoid(p)&&!hasExfoliantAcid(p))
    ||(serum&&!hasRetinoid(serum)&&!hasExfoliantAcid(serum)?serum:null)
    ||(essence&&!hasRetinoid(essence)&&!hasExfoliantAcid(essence)?essence:null);
  const panelSt='background:var(--off-white);border:1px solid var(--border);border-radius:var(--radius);padding:14px 16px;margin-bottom:22px';
  // Eye cream morning filters: exclude retinoid eye creams (belong at night)
  const morningEye=eye&&!hasRetinoid(eye)?eye:null;

  /* Barrier Repair Phase */
  let bn=0;const bs=(tp,e,b,n,note)=>makeStep(tp,++bn,e,b,n,note);
  // Barrier Repair morning: show toner unless it contains exfoliant acids (AHA/BHA/PHA) — same logic as normal morning
  const barrierToner = toner && !hasExfoliantAcid(toner) ? toner : null;
  const barrierHtml=`
    <div class="info-box rose" style="margin-bottom:10px;font-size:0.82rem;font-weight:500">ℹ️ ${t('morning_phase_barrier_note')}</div>
    ${bs('re','💧','',t('water_rinse'),t('no_cleanser_note'))}
    ${barrierToner?bs('n',prodEmoji(barrierToner),barrierToner.brand,barrierToner.name,normalizedCategory(barrierToner)==='toner pad'?t('morning_toner_pad_note'):t('morning_toner_note')):''}
    ${moist?bs('n',prodEmoji(moist),moist.brand,moist.name,t('morning_moist_note')):''}
    ${!spf?`<div class="info-box spf-cta"><span class="spf-cta-icon">☀️</span><span class="spf-cta-text">${t('missing_spf_note')}</span></div>`:bs('n',prodEmoji(spf),spf.brand,spf.name,t('morning_spf_note'))}`;

  // Morning-safe filtering — retinoids and strong acid serums belong at night only
  const morningToner=toner&&!hasExfoliantAcid(toner)?toner:null;
  const morningEssence=essence&&!hasRetinoid(essence)&&!hasExfoliantAcid(essence)?essence:null;
  const morningSerum=serum&&!hasRetinoid(serum)&&!hasExfoliantAcid(serum)?serum:null;

  /* Normal Phase */
  let nn=0;const ns=(tp,e,b,n,note)=>makeStep(tp,++nn,e,b,n,note);
  const normalHtml=`
    ${waterCleanse?ns('n',prodEmoji(waterCleanse),waterCleanse.brand,waterCleanse.name,t('morning_cleanser_optional')):ns('re','💧','',t('water_rinse'),t('no_cleanser_note'))}
    ${morningToner?ns('n',prodEmoji(morningToner),morningToner.brand,morningToner.name,normalizedCategory(morningToner)==='toner pad'?t('morning_toner_pad_note'):t('morning_toner_note')):''}
    ${_mpMistHydrating&&morningToner?ns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Mist onto face after toner for deeper hydration.'):''}
    ${morningEssence&&!_mpIsSimple?ns('n',prodEmoji(morningEssence),morningEssence.brand,morningEssence.name,''):''}
    ${morningSerum?ns('n',prodEmoji(morningSerum),morningSerum.brand,morningSerum.name,''):''}
    ${_mpMistMilky?ns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Apply milky mist after serum before moisturizer.'):''}
    ${morningEye&&!_mpIsSimple?ns('n',prodEmoji(morningEye),morningEye.brand,morningEye.name,t('step_eye_morning_note')):''}
    ${moist?ns('n',prodEmoji(moist),moist.brand,moist.name,t('morning_moist_note')):''}
    ${_mpMistBarrier?ns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Barrier mist after moisturizer to seal before SPF.'):''}
    ${!spf?`<div class="info-box spf-cta"><span class="spf-cta-icon">☀️</span><span class="spf-cta-text">${t('missing_spf_note')}</span></div>`:ns('n',prodEmoji(spf),spf.brand,spf.name,t('morning_spf_note'))}
    ${_mpMistSetting?ns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Setting mist as final step to lock in morning routine.'):''}`;

  /* Makeup Prep Phase */
  let mn=0;const mns=(tp,e,b,n,note)=>makeStep(tp,++mn,e,b,n,note);
  const makeupHtml=`
    ${waterCleanse?mns('n',prodEmoji(waterCleanse),waterCleanse.brand,waterCleanse.name,t('morning_makeup_cleanser_note')):mns('re','💧','',t('water_rinse'),t('morning_water_rinse_makeup_note'))}
    ${morningToner?mns('n',prodEmoji(morningToner),morningToner.brand,morningToner.name,normalizedCategory(morningToner)==='toner pad'?t('morning_toner_pad_note'):t('morning_toner_note')):''}
    ${_mpMistHydrating&&morningToner?mns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Mist onto face after toner for deeper hydration.'):''}
    ${makeupSerum?mns('n',prodEmoji(makeupSerum),makeupSerum.brand,makeupSerum.name,t('morning_makeup_serum_note')):''}
    ${morningEye&&!_mpIsSimple?mns('n',prodEmoji(morningEye),morningEye.brand,morningEye.name,t('step_eye_morning_note')):''}
    ${moist?mns('n',prodEmoji(moist),moist.brand,moist.name,t('morning_makeup_moist_note')):''}
    ${!spf?`<div class="info-box spf-cta"><span class="spf-cta-icon">☀️</span><span class="spf-cta-text">${t('missing_spf_note')}</span></div>`:mns('n',prodEmoji(spf),spf.brand,spf.name,t('morning_spf_note'))}
    ${_mpMistSetting?mns('n',prodEmoji(mistProd),mistProd.brand,mistProd.name,'Setting mist as final step to lock in makeup and SPF.'):''}
    <div class="info-box rose" style="margin-top:8px;font-size:0.82rem">${t('morning_makeup_spf_tip')}</div>`;

  return `<div class="morning-phases-container">
    <div class="phase-nav morning-phase-nav" style="margin-bottom:0">
      <button class="phase-tab active" onclick="switchMorningPhase('barrier',this)">${t('morning_phase_barrier_tab')}</button>
      <button class="phase-tab" onclick="switchMorningPhase('normal',this)">${t('morning_phase_normal_tab')}</button>
      <button class="phase-tab" onclick="switchMorningPhase('makeup',this)">${t('morning_phase_makeup_tab')}</button>
    </div>
    <div style="font-size:0.78rem;color:var(--text-secondary,#8899A6);text-align:center;margin:6px 0 2px;opacity:0.85">${t('morning_subtab_hint')}</div>
    <div class="morning-phase-panel" data-mphase="barrier" style="${panelSt}">${barrierHtml}</div>
    <div class="morning-phase-panel" data-mphase="normal" style="${panelSt};display:none">${normalHtml}</div>
    <div class="morning-phase-panel" data-mphase="makeup" style="${panelSt};display:none">${makeupHtml}</div>
  </div>`;
}

/* Tab switcher for morning phases — scoped to .morning-phases-container so
   multiple saved routines on the same page don't interfere with each other. */
function switchMorningPhase(mid,btn){
  const scope=btn?btn.closest('.morning-phases-container'):null;
  if(!scope)return;
  scope.querySelectorAll('.morning-phase-panel').forEach(p=>{p.style.display='none';});
  scope.querySelectorAll('.morning-phase-nav .phase-tab').forEach(b=>b.classList.remove('active'));
  const panel=scope.querySelector('[data-mphase="'+mid+'"]');
  if(panel)panel.style.display='';
  if(btn)btn.classList.add('active');
}

// Returns the last WSC score (0-8) if completed within 3 days, else null
function _getRecentWscScore(btn){
  try{
    const card=btn?btn.closest('.builder-card,.qv-card'):null;
    if(!card)return null;
    const cardId=card.dataset.cardId;
    if(!cardId||cardId==='gc-draft')return null;
    const routineId=cardId.replace('gc-','');
    const r=getSavedRoutines().find(function(x){return x.id===routineId;});
    if(!r||!r.wscHistory||!r.wscHistory.length)return null;
    const last=r.wscHistory[r.wscHistory.length-1];
    const THREE_DAYS=3*24*60*60*1000;
    if(!last||!last.date||(Date.now()-new Date(last.date).getTime())>THREE_DAYS)return null;
    return last.score;
  }catch(e){return null;}
}

function switchRoutinePhase(pid,btn){
  // Only gate forward progression (p2, p3, p4)
  if(pid==='p2'||pid==='p3'||pid==='p4'){
    const recentScore=_getRecentWscScore(btn);

    if(recentScore!==null&&recentScore<=2){
      // Recent WSC was great — skip gate, show graduation directly
      const card=btn?btn.closest('.builder-card,.qv-card'):null;
      const phasePanel=card?card.querySelector('.phase-panel'):null;
      const fromPid=phasePanel?phasePanel.dataset.pid:null;
      const _phaseOrder={p1:1,p2:2,pei:3,p3:4,p4:5};
      const isForward=fromPid&&(_phaseOrder[pid]||0)>(_phaseOrder[fromPid]||0);
      const isRecoveryReturn=!!(_sbState.cardId&&_sbState.originalPid===pid);
      if(isForward||isRecoveryReturn){
        showGraduation(fromPid,pid,isRecoveryReturn,function(){_doSwitchRoutinePhase(pid,btn);});
      } else {
        _doSwitchRoutinePhase(pid,btn);
      }
      return;
    }

    if(recentScore!==null&&recentScore>=3&&recentScore<=5){
      // Recent WSC showed mild concern — show single caution screen, no questions
      _showWscCautionGate(pid,btn);
      return;
    }

    // No recent WSC or score ≥ 6 — run full gate
    openSkinGate(pid,btn);
    return;
  }
  _doSwitchRoutinePhase(pid,btn);
}

// Single-screen caution gate when WSC score was 3-5
function _showWscCautionGate(pid,btn){
  const box=document.getElementById('skin-gate-box');
  if(!box){openSkinGate(pid,btn);return;}
  _sgState.targetPid=pid;
  _sgState.targetBtn=btn;
  box.innerHTML=`
    <div>
      <div class="sg-header" style="padding:0 0 18px">
        <div class="sg-phase-badge">🌿 ${t(pid==='p2'?'sg_badge_p2':pid==='p3'?'sg_badge_p3':'sg_badge_p4')}</div>
        <div class="sg-title">${t('sg_wsc_caution_title')}</div>
        <div class="sg-subtitle">${t('sg_wsc_caution_msg')}</div>
      </div>
      <div class="sg-footer" style="position:static">
        <button class="sg-btn-check" onclick="sgProceed()">${t('sg_wsc_caution_proceed')}</button>
        <button class="sg-btn-skip" onclick="closeSkinGate()">${t('sg_wsc_caution_stay')}</button>
      </div>
    </div>`;
  document.getElementById('skin-gate-modal').classList.add('open');
}

function _doSwitchRoutinePhase(pid,btn){
  const card=btn?btn.closest('.builder-card,.qv-card'):null;
  if(!card)return;
  const cardId=card.dataset.cardId;
  // Only deactivate night-phase tabs — must NOT touch morning phase tabs (barrier/normal/makeup)
  // which also carry the .phase-tab class but live inside .morning-phase-nav.
  card.querySelectorAll('.phase-nav:not(.morning-phase-nav) .phase-tab').forEach(b=>b.classList.remove('active'));
  if(btn)btn.classList.add('active');
  const data=window._glowPhaseData&&window._glowPhaseData[cardId];
  if(!data)return;
  const pa=_getPhaseActives(data,pid);
  const isOptional=pid==='p1'&&data.isBarrierHealthy;
  const phaseArea=card.querySelector('.active-phase-area');
  if(!phaseArea)return;
  // Re-render only the selected phase into the active-phase-area — no other phases touch the DOM.
  phaseArea.innerHTML=renderPhase(
    pid,data.selected,data.c1,data.c2,
    data.toner,data.essence,data.nightSerum,data.moist,
    data.deviceGel,data.usesDevice,
    pa.bha,pa.retinal,pa.aha,pa.peel,
    data.isMature,data.isHighSens,'active',isOptional,
    data.eye,data.sleepingPack,data._answersWithDayProducts,data.mistProd,data.selectedDay||_gpTodayWd()
  );
  // Re-apply amount guides and wait chips to newly rendered steps, then reflow into sidebar+detail
  setTimeout(function(){enhanceRoutineSteps();if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();},0);
  // Auto-save active phase — no user action needed
  _gpAutoSavePhaseState(cardId,pid,false);
  // Clean up recovery state if this switch completes a recovery exit
  if(_sbState.cardId===cardId&&_sbState.originalPid===pid){_sbState.cardId=null;_sbState.originalPid=null;}
  // My Routine redesign: an actual switch (incl. a gate pass) unlocks the phase + refreshes chrome.
  try{
    if(!window._mrrUnlock)window._mrrUnlock={};
    window._mrrUnlock[cardId+'|'+pid]=1;
    var _mp=document.getElementById('page-myroutine');
    if(_mp&&_mp.classList.contains('active')&&card.querySelector('.mrr-steps-wrap'))_mrrUpdateChrome(card,pid,false);
  }catch(_e){}
}

/* ═══ PHASE 4 FOCUS ═══ */
function switchP4Focus(focus,btn){
  const card=btn?btn.closest('.builder-card,.qv-card'):null;
  if(!card)return;
  const cardId=card.dataset.cardId;
  const data=window._glowPhaseData&&window._glowPhaseData[cardId];
  if(!data)return;

  // Update runtime state
  data.p4Focus=focus;
  // Propagate to answers so renderPhase picks up the new plan
  if(data._answersWithDayProducts)data._answersWithDayProducts._p4Focus=focus;

  // Save focus to localStorage
  const routineId=cardId.replace('gc-','');
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(r){return r.id===routineId;});
  if(idx!==-1){routines[idx].p4Focus=focus;setSavedRoutines(routines);}

  // Update focus tab active state
  card.querySelectorAll('.p4focus-tab').forEach(function(b){b.classList.remove('active');});
  if(btn)btn.classList.add('active');

  // Update focus description text
  const descEl=card.querySelector('.p4focus-desc');
  if(descEl)descEl.textContent=t('p4focus_'+focus+'_desc');

  // Re-render the active phase with new focus actives + plan
  const pa=_getPhaseActives(data,'p4');
  const phaseArea=card.querySelector('.active-phase-area');
  if(!phaseArea)return;
  phaseArea.innerHTML=renderPhase(
    'p4',data.selected,data.c1,data.c2,
    data.toner,data.essence,data.nightSerum,data.moist,
    data.deviceGel,data.usesDevice,
    pa.bha,pa.retinal,pa.aha,pa.peel,
    data.isMature,data.isHighSens,'active',false,
    data.eye,data.sleepingPack,data._answersWithDayProducts,data.mistProd,data.selectedDay||_gpTodayWd()
  );
  // Sub-path switch re-renders the area with RAW steps — must reflow into the compact
  // sidebar+detail card (and re-anchor the lock overlay) like phase/day switches do,
  // otherwise the locked overlay covers the whole tall raw step list.
  setTimeout(function(){
    enhanceRoutineSteps();
    if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();
    if(typeof _mrrPositionLock==='function' && card.querySelector('.mrr-steps-wrap.locked')){
      requestAnimationFrame(function(){ _mrrPositionLock(card); });
    }
  },0);
}

// 2a — which P3 sub-paths the user has a concern for (→ unlocked). Others render LOCKED.
function _p3Unlocked(a){
  a=a||{};
  var goals=((a.goals||[]).join(' ')).toLowerCase();
  var types=((a.skinTypes||[]).join(' ')).toLowerCase();
  var acne=(a.acneLevel||'').toLowerCase();
  var aging=(a.agingConcerns||'').toLowerCase();
  var clarity = (acne && acne.indexOf('none')===-1) || /acne|oily|congest|combinat/.test(types) || /acne|clarity|breakout|pore|congest|blemish/.test(goals);
  var tone    = /even tone|bright|dark spot|dark mark|pigment|hyperpig|glow|radian|dull/.test(goals);
  var renew   = (aging.indexOf('yes')!==-1) || /aging|age|texture|firm|line|wrinkle|smooth|elastic|renew/.test(goals);
  return {clarity:!!clarity, tone:!!tone, renew:!!renew};
}
// 2a — tap a LOCKED sub-path: first ask which sub-type of the concern (2b popup), THEN commit.
// The btn ref stays valid because nothing re-renders until _gp2aCommitUnlock runs switchP3Focus.
function gp2aUnlock(focus,btn){
  if(!btn)return;
  if(typeof _GP2B_TYPES==='object' && _GP2B_TYPES[focus]){ gp2bOpen(focus,btn); return; }
  _gp2aCommitUnlock(focus,btn,[]);
}
// 2a commit — PERSIST the added concern (+ its 2b sub-types) on the routine (stays across reloads),
// keep the render bundle in sync, then switch focus (re-picks the products for that focus).
// `subtypes` = ARRAY of selected sub-type keys (a user can have several — e.g. PIH + PIE).
function _gp2aCommitUnlock(focus,btn,subtypes){
  if(!btn)return;
  var subs=Array.isArray(subtypes)?subtypes:(subtypes?[subtypes]:[]);
  var card=btn.closest('.builder-card[data-card-id]');
  var cardId=card?card.dataset.cardId:'';
  var rid = cardId ? cardId.replace('gc-','') : (localStorage.getItem('gp_current_routine_id')||'');
  // 1) persist on the routine so it stays unlocked across reloads
  if(rid && typeof getSavedRoutines==='function'){
    var rs=getSavedRoutines(); var i=rs.findIndex(function(x){return x.id===rid;});
    if(i!==-1){ var af=rs[i].addedFocus||[]; if(af.indexOf(focus)===-1)af.push(focus);
      rs[i].addedFocus=af;
      if(subs.length){ var fs=rs[i].focusSubtype||{}; fs[focus]=subs; rs[i].focusSubtype=fs; }
      if(typeof setSavedRoutines==='function')setSavedRoutines(rs); }
  }
  // 2) keep the in-session render bundle in sync (switchP3Focus re-renders the tabs from it)
  var data=(cardId&&window._glowPhaseData)?window._glowPhaseData[cardId]:null;
  if(data&&data._answersWithDayProducts){ var b=data._answersWithDayProducts;
    var af2=b._addedFocus||[]; if(af2.indexOf(focus)===-1)af2.push(focus); b._addedFocus=af2;
    if(subs.length){ var fs2=b._focusSubtype||{}; fs2[focus]=subs; b._focusSubtype=fs2; } }
  // 3) switch focus to it (re-picks products + re-renders tabs → now unlocked)
  if(typeof switchP3Focus==='function') switchP3Focus(focus,btn);
}
// 2b — sub-type popup. Asks which kind of the concern so the engine (concern→active map) can pick
// the right active. The pick is stored on the routine as focusSubtype[focus], then unlock commits.
var _GP2B_TYPES={
  tone:['pih','pie','melasma','sunspot','dullness'],
  clarity:['active','clogged','oil','texture'],
  renew:['lines','firmness','texture','radiance']
};
function _gp2bContent(focus){
  function L(en,th){return (typeof _mrrL==='function')?_mrrL(en,th):en;}
  var C={
    tone:{title:L('Even Tone','ผิวสม่ำเสมอ'),
      sub:L('Which of these do you have? This helps us pick the right brightening actives — and skip the wrong ones.','คุณมีอาการไหนบ้าง? ช่วยให้เราเลือกสารช่วยเรื่องผิวได้ถูก'),
      opts:[
        ['pih',L('Brown marks (PIH)','รอยสีน้ำตาล (PIH)'),L('Flat brown or tan spots left after a breakout heals','รอยแบนสีน้ำตาลหลังสิวหาย')],
        ['pie',L('Red marks (PIE)','รอยแดง (PIE)'),L('Flat pink or red marks where a spot used to be','รอยแดง/ชมพูตรงที่เคยเป็นสิว')],
        ['melasma',L('Larger patches (melasma)','ฝ้า (melasma)'),L('Symmetrical brown–grey patches, often cheeks or forehead','ปื้นสีน้ำตาลเทา มักที่แก้มหรือหน้าผาก')],
        ['sunspot',L('Sun spots','จุดกระแดด'),L('Small defined brown spots from sun exposure','จุดน้ำตาลเล็กจากแดด')],
        ['dullness',L('Overall dullness','ผิวหมองคล้ำ'),L('No distinct spots — skin just looks tired or uneven','ไม่มีจุดชัด ผิวดูหมองหรือไม่สม่ำเสมอ')]
      ]},
    clarity:{title:L('Clarity','เคลียร์ผิว'),
      sub:L('What are you mainly dealing with? This tunes the exfoliant and treatment.','ปัญหาหลักคืออะไร? ช่วยปรับตัวผลัดผิวและทรีตเมนต์')
,
      opts:[
        ['active',L('Active breakouts','สิวอักเสบ'),L('Current pimples, whiteheads or inflamed spots','สิว หัวขาว หรือสิวอักเสบที่เป็นอยู่')],
        ['clogged',L('Clogged pores & blackheads','รูขุมขนอุดตัน & สิวหัวดำ'),L('Congestion and blackheads, not much redness','การอุดตันและสิวหัวดำ ไม่ค่อยแดง')],
        ['oil',L('Oil & shine','ความมัน'),L('Excess sebum, midday shine, enlarged pores','ผิวมัน รูขุมขนกว้าง')],
        ['texture',L('Bumpy texture','ผิวไม่เรียบ'),L('Rough or bumpy skin, closed comedones','ผิวสาก/เป็นตุ่ม สิวอุดตันหัวปิด')]
      ]},
    renew:{title:L('Texture & Aging','ผิวเรียบเนียน & ริ้วรอย'),
      sub:L('What matters most to you? This sets the strength and pace of the treatment.','อะไรสำคัญที่สุด? ช่วยตั้งความแรงและจังหวะของทรีตเมนต์'),
      opts:[
        ['lines',L('Fine lines & wrinkles','ริ้วรอย'),L('Early lines, expression creases','ริ้วรอยเริ่มแรก รอยพับจากการแสดงสีหน้า')],
        ['firmness',L('Firmness & elasticity','ความกระชับ'),L('Skin feels less bouncy or firm','ผิวหย่อนคล้อย ไม่กระชับ')],
        ['texture',L('Rough texture','ผิวสาก'),L('Uneven surface, roughness, large pores','ผิวไม่เรียบ สาก รูขุมขนกว้าง')],
        ['radiance',L('Radiance','ผิวกระจ่างใส'),L('Mainly want smoother, more glowing skin','อยากให้ผิวเนียนและกระจ่างใสขึ้น')]
      ]}
  };
  return C[focus]||null;
}
function gp2bClose(){var o=document.getElementById('gp2b-ov');if(o)o.remove();window._gp2bPending=null;}
function gp2bOpen(focus,btn){
  var c=_gp2bContent(focus); if(!c){_gp2aCommitUnlock(focus,btn,[]);return;}
  gp2bClose(); // clears any prior overlay + pending FIRST, so we don't wipe what we set below
  window._gp2bPending={focus:focus,btn:btn};
  window._gp2bSel=[]; // multi-select: users can have several sub-types (e.g. PIH + PIE)
  var ov=document.createElement('div'); ov.className='gp2b-ov'; ov.id='gp2b-ov';
  ov.onclick=function(e){if(e.target===ov)gp2bClose();};
  ov.innerHTML='<div class="gp2b-modal" role="dialog" aria-modal="true"><div class="gp2b-star">✦</div>'+
    '<div class="gp2b-title">'+c.title+'</div>'+
    '<div class="gp2b-sub">'+c.sub+'</div>'+
    '<div class="gp2b-hint">'+_mrrL('Select all that apply','เลือกได้มากกว่าหนึ่ง')+'</div>'+
    '<div class="gp2b-opts">'+c.opts.map(function(o){
      return '<button type="button" class="gp2b-opt" data-k="'+o[0]+'" onclick="gp2bToggle(\''+o[0]+'\',this)">'+
        '<span class="gp2b-tick">✓</span>'+
        '<span class="gp2b-txt"><span class="gp2b-opt-name">'+o[1]+'</span>'+
        '<span class="gp2b-opt-desc">'+o[2]+'</span></span></button>';
    }).join('')+'</div>'+
    '<div class="gp2b-foot">'+
      '<button type="button" class="gp2b-proceed" onclick="gp2bProceed()">'+
        _mrrL('Proceed','ดำเนินการ')+'</button>'+
      '<button type="button" class="gp2b-unlock" onclick="gp2bJustUnlock()">'+
        _mrrL('Not sure — just unlock','ไม่แน่ใจ — ปลดล็อกเลย')+'</button>'+
    '</div>'+
    '<button type="button" class="gp2b-stay" onclick="gp2bClose()">'+
      _mrrL('Stay on current focus','คงโฟกัสเดิมไว้')+'</button>'+
    '</div>';
  document.body.appendChild(ov);
}
// 2b — "Not sure": unlock the concern but store NO sub-type (engine falls back to a general active).
function gp2bJustUnlock(){
  var p=window._gp2bPending||{}; var rid=_gp2bRidFromBtn(p.btn); gp2bClose(); window._gp2bSel=[];
  if(!p.focus||!p.btn)return;
  _gp2aCommitUnlock(p.focus,p.btn,[]);
  if(rid)setTimeout(function(){ if(typeof openTreatmentGuide==='function')openTreatmentGuide(rid); },60);
}
// 2b — toggle a sub-type on/off (multi-select).
function gp2bToggle(key,el){
  var sel=window._gp2bSel||(window._gp2bSel=[]);
  var i=sel.indexOf(key);
  if(i===-1){sel.push(key);} else {sel.splice(i,1);}
  if(el)el.classList.toggle('selected',sel.indexOf(key)!==-1);
}
// 2b — confirm: commit all selected sub-types (or none → unlock without a sub-type), then close.
function gp2bProceed(){
  var p=window._gp2bPending||{}; var sel=(window._gp2bSel||[]).slice();
  var rid=_gp2bRidFromBtn(p.btn);
  gp2bClose(); window._gp2bSel=[];
  if(!p.focus||!p.btn)return;
  _gp2aCommitUnlock(p.focus,p.btn,sel);
  if(rid)setTimeout(function(){ if(typeof openTreatmentGuide==='function')openTreatmentGuide(rid); },60);
}
function _gp2bRidFromBtn(btn){var c=btn&&btn.closest?btn.closest('.builder-card[data-card-id]'):null;return c?c.dataset.cardId.replace('gc-',''):'';}
// 2a — "Add a concern to unlock" hint: briefly draw attention to the locked tabs.
function gp2aUnlockHint(btn){
  var wrap=btn&&btn.closest('.p4focus-wrap'); if(!wrap)return;
  wrap.querySelectorAll('.gp2a-tab.locked').forEach(function(t){
    t.classList.add('gp2a-flash'); setTimeout(function(){t.classList.remove('gp2a-flash');},1400);
  });
}

/* ═══ #3 CONCERN → ACTIVE MAP + TREATMENT PLAN GUIDE ═══
   Evidence-based (see SKINCARE_RESEARCH.md): order barrier→acne→pigment→aging,
   which maps to P3 sub-paths Clarity → Even Tone → Renew. Each sub-type has a
   ranked prefer-list of actives; the guide consolidates to multi-taskers. */
var GPG_ACT={azelaic:'🎯 Azelaic acid',bha:'🔬 BHA',niacinamide:'✨ Niacinamide',retinal:'🕰 Retinal',vitc:'🍋 Vitamin C',aha:'🔬 AHA',pha:'🔬 PHA',tranexamic:'🎨 Tranexamic acid',arbutin:'🌓 Arbutin',peptides:'💪 Peptides',spf:'☀️ SPF',calming:'🌿 Centella'};
var GPG_MAP={
  clarity:{active:['azelaic','bha'],clogged:['bha','retinal','azelaic'],oil:['niacinamide','bha'],texture:['retinal','bha','azelaic']},
  tone:{pie:['niacinamide','azelaic','calming'],pih:['azelaic','retinal','vitc'],melasma:['tranexamic','azelaic','arbutin'],sunspot:['vitc','retinal','azelaic'],dullness:['vitc','pha','niacinamide']},
  renew:{lines:['retinal','peptides'],firmness:['peptides','retinal','vitc'],texture:['retinal','pha'],radiance:['vitc','pha']}
};
// avoid / hold-back per sub-type (research: PIE & melasma dislike harsh acids/retinal)
var GPG_AVOID={tone:{pie:['aha','peel','retinal'],melasma:['aha','peel','retinal']}};
var GPG_ORDER={clarity:['active','clogged','oil','texture'],tone:['pie','pih','melasma','sunspot','dullness'],renew:['lines','firmness','texture','radiance']};
var GPG_CONCERN_ORDER=['clarity','tone','renew'];
function _gpgL(en,th){return (typeof _mrrL==='function')?_mrrL(en,th):en;}
function _gpgSubLabel(k){var M={active:_gpgL('Active breakouts','สิวอักเสบ'),clogged:_gpgL('Clogged pores','รูขุมขนอุดตัน'),oil:_gpgL('Oil & shine','ความมัน'),texture:_gpgL('Rough texture','ผิวสาก'),pie:_gpgL('Red marks (PIE)','รอยแดง'),pih:_gpgL('Brown marks (PIH)','รอยสีน้ำตาล'),melasma:_gpgL('Melasma','ฝ้า'),sunspot:_gpgL('Sun spots','จุดกระแดด'),dullness:_gpgL('Dullness','ผิวหมองคล้ำ'),lines:_gpgL('Fine lines','ริ้วรอย'),firmness:_gpgL('Firmness','ความกระชับ'),radiance:_gpgL('Radiance','ผิวกระจ่างใส')};return M[k]||k;}
function _gpgConcernMeta(c){var M={
  clarity:{name:_gpgL('Clear','เคลียร์ผิว'),desc:_gpgL('breakouts & congestion','สิว & การอุดตัน'),why:_gpgL('We calm breakouts first — this also stops new marks forming.','จัดการสิวก่อน — ช่วยไม่ให้เกิดรอยใหม่')},
  tone:{name:_gpgL('Even out','ปรับผิวสม่ำเสมอ'),desc:_gpgL('marks & tone','รอย & สีผิว'),why:_gpgL('Once skin is clear, fade what\'s left — red marks calm first, then brown.','เมื่อผิวเคลียร์แล้ว ค่อยจัดการรอย — รอยแดงก่อน แล้วรอยน้ำตาล')},
  renew:{name:_gpgL('Refine','ผิวเนียน & กระจ่างใส'),desc:_gpgL('texture & glow','ผิวเรียบ & กระจ่างใส'),why:_gpgL('Last — smoothing & glow work best on calm, even skin.','ท้ายสุด — ผลลัพธ์ดีที่สุดบนผิวที่สงบและสม่ำเสมอ')}};return M[c];}
// "Not sure" fallback — derive sub-types from routine-builder answers
function _gpgDerive(a){a=a||{};var goals=((a.goals||[]).join(' ')).toLowerCase(),types=((a.skinTypes||[]).join(' ')).toLowerCase(),acne=(a.acneLevel||'').toLowerCase(),aging=(a.agingConcerns||'').toLowerCase(),b=goals+' '+types+' '+acne+' '+aging;function h(re){return re.test(b);}
  var c=[];if(h(/acne|breakout|blemish|pimple|inflam/)||/[1-9]/.test(acne))c.push('active');if(h(/congest|blackhead|clog|comedone|pore/))c.push('clogged');if(h(/oil|shine|sebum/))c.push('oil');if(h(/bumpy|rough|texture/))c.push('texture');
  var t=[];if(h(/red|redness|rosacea|erythema|\bpie\b/))t.push('pie');if(h(/dark mark|dark spot|pih|post.?acne|brown|hyperpig/))t.push('pih');if(h(/melasma|patch/))t.push('melasma');if(h(/sun spot|freckle|uv spot/))t.push('sunspot');if(h(/dull|uneven|glow|radian|bright/))t.push('dullness');
  var r=[];if(h(/line|wrinkle/))r.push('lines');if(h(/firm|elasticity|sag|bounce/))r.push('firmness');if(h(/texture|rough|smooth/))r.push('texture');if(h(/glow|radian|dull/))r.push('radiance');
  return {clarity:c,tone:t,renew:r};}
// per-concern sub-types: use stored 2b focusSubtype[concern] if present, else derived
function _gpgSubtypes(rd){var a=rd._answersWithDayProducts||rd.answers||rd||{};var der=_gpgDerive(a);var fs=rd.focusSubtype||{};var out={};
  GPG_CONCERN_ORDER.forEach(function(c){var s=(fs[c]&&fs[c].length)?fs[c].slice():(der[c]||[]);
    // keep only known keys, ordered
    out[c]=GPG_ORDER[c].filter(function(k){return s.indexOf(k)!==-1;});});
  return out;}
// show each sub-type's LEAD active (prefer[0]); dedupe identical leads (multi-tasker covers several); cap 3.
function _gpgPick(concern,subs){var m=GPG_MAP[concern]||{};var byAct={},order=[];
  subs.forEach(function(s){var hero=(m[s]||[])[0];if(!hero)return;if(!byAct[hero]){byAct[hero]={act:hero,covers:[]};order.push(hero);}byAct[hero].covers.push(s);});
  return order.slice(0,3).map(function(a){return byAct[a];});}

/* \u2550\u2550\u2550 \u00a7E-3 \u00b7 GAP-FLAG + RECOMMEND (2026-09-16) \u2550\u2550\u2550
   Answers "which of my concerns has nothing owned to serve it?".
   Coverage is GRADED, not boolean, and every detector below mirrors the predicate the NIGHT
   ENGINE actually uses to schedule that class of product - eye creams excluded from retinoids
   (see `retinalProd`), cleansers excluded from the leave-on acid pool (see `_exfPool`), vitamin C
   via the INCI-position `hasStrongVitaminC` - so this note can never contradict the routine it
   sits beside. Reports only: it never changes a pick, a schedule, or saved data.
   Two rules that matter:
     - ANY acceptable active in a sub-type's prefer-list counts as covered. Hero-only over-flagged
       (owning the #2 active still produced a "consider adding" for #1).
     - A suggestion is never made for an active GPG_AVOID holds back for that sub-type
       (PIE / melasma never get told to buy an AHA, a peel or a retinal). */
var _GP_ACT_TAG={azelaic:'azelaic acid',bha:'bha',aha:'aha',pha:'pha',niacinamide:'niacinamide',retinal:'retinal',vitc:'vitamin c',tranexamic:'tranexamic acid',arbutin:'arbutin',peptides:'peptides',calming:'centella',spf:'spf'};
var _GP_ACT_RE={niacinamide:/niacinamide/,tranexamic:/tranexamic/,arbutin:/arbutin/,peptides:/peptide|matrixyl|palmitoyl|argireline/,calming:/centella|cica|madecass|asiatic|panthenol|allantoin/};
var _GP_SOFT_ACTS=['niacinamide','tranexamic','arbutin','peptides','calming'];
var _GP_COV_CACHE={};
function _gpCovL(en,th){return (typeof _gpgL==='function')?_gpgL(en,th):en;}
function _gpCovCat(p){return ((typeof normalizedCategory==='function')?normalizedCategory(p):((p&&p.category)||''))||'';}
function _gpCovIng(p){return (((p&&p.ingredients)||'')+' '+(((p&&p.activeIngredients)||[]).join(' '))).toLowerCase();}
function _gpCovTagged(p,act){
  var ai=((p&&p.activeIngredients)||[]).map(function(x){return String(x).toLowerCase();});
  var t=_GP_ACT_TAG[act];
  if(t&&ai.indexOf(t)!==-1)return true;
  if(act==='calming')return ai.indexOf('centella')!==-1||ai.indexOf('panthenol')!==-1||ai.indexOf('madecassoside')!==-1;
  return false;
}
/* Does this product REALLY carry the active? Uses the detector that is reliable for its class -
   tag-only for acids (per the vitamin-C audit: hasExfoliantAcid tag-only is CORRECT), INCI-position
   for vitamin C, curated tag vs loose regex for the soft actives. */
function _gpCovHas(p,act){
  if(!p)return false;
  switch(act){
    case 'azelaic': return (typeof hasAzelaicAcid==='function'&&hasAzelaicAcid(p))||(typeof _acidType==='function'&&_acidType(p)==='azelaic');
    case 'bha':     return (typeof hasBHA==='function'&&hasBHA(p))||(typeof _acidType==='function'&&_acidType(p)==='bha');
    case 'aha':     return (typeof _acidType==='function'&&_acidType(p)==='aha');
    case 'pha':     return (typeof hasPHA==='function'&&hasPHA(p));
    case 'retinal': return (typeof hasRetinoid==='function'&&hasRetinoid(p));
    case 'vitc':    return (typeof hasStrongVitaminC==='function'&&hasStrongVitaminC(p));
    case 'spf':     return (typeof isSunscreenProduct==='function'&&isSunscreenProduct(p))||_gpCovCat(p)==='sunscreen';
    default:        return _gpCovTagged(p,act)||(_GP_ACT_RE[act]?_GP_ACT_RE[act].test(_gpCovIng(p)):false);
  }
}
function _gpCovEye(p){var c=_gpCovCat(p);return c==='eye'||c==='eye cream'||((p&&p.subcategory)||'')==='eye cream';}
function _gpCovRinse(p){var c=_gpCovCat(p);return /cleanser/.test(c)||/cleansing/.test(((p&&p.subcategory)||'').toLowerCase())||c==='peeling gel'||c==='wash-off mask';}
function _gpCovSpot(p){return ((p&&p.subcategory)||'')==='spot treatment';}
function _gpCovReasonTxt(r){
  if(r==='eye')     return _gpCovL('eye product only','\u0e40\u0e09\u0e1e\u0e32\u0e30\u0e23\u0e2d\u0e1a\u0e14\u0e27\u0e07\u0e15\u0e32');
  if(r==='rinseoff')return _gpCovL('rinse-off only','\u0e41\u0e1a\u0e1a\u0e25\u0e49\u0e32\u0e07\u0e2d\u0e2d\u0e01');
  if(r==='spot')    return _gpCovL('spot use only','\u0e43\u0e0a\u0e49\u0e40\u0e09\u0e1e\u0e32\u0e30\u0e08\u0e38\u0e14');
  if(r==='trace')   return _gpCovL('trace amount','\u0e1b\u0e23\u0e34\u0e21\u0e32\u0e13\u0e19\u0e49\u0e2d\u0e22');
  return '';
}
/* -> {state:'full'|'partial'|'none', via:product|null, reason:'eye'|'rinseoff'|'spot'|'trace'|null} */
function _gpActiveCoverage(sel,act){
  sel=sel||[];
  var key=act+'|'+sel.map(function(p){return p&&p.id;}).join(',');
  if(_GP_COV_CACHE[key])return _GP_COV_CACHE[key];
  var best={state:'none',via:null,reason:null};
  for(var i=0;i<sel.length;i++){
    var p=sel[i];
    if(!_gpCovHas(p,act))continue;
    var reason=null;
    if(_gpCovEye(p))reason='eye';
    else if(_gpCovRinse(p))reason='rinseoff';
    else if(_gpCovSpot(p))reason='spot';
    else if(_GP_SOFT_ACTS.indexOf(act)!==-1&&!_gpCovTagged(p,act))reason='trace';
    if(!reason){best={state:'full',via:p,reason:null};break;}
    if(best.state==='none')best={state:'partial',via:p,reason:reason};
  }
  _GP_COV_CACHE[key]=best;
  return best;
}
/* How many ethos-clean products in the LIBRARY carry this active. Tag-only on purpose: this is the
   count the Product Library filter will actually show, so the number never over-promises. */
function _gpLibCount(act){
  if(typeof PRODUCT_DB==='undefined')return 0;
  var tag=_GP_ACT_TAG[act];
  return PRODUCT_DB.filter(function(p){
    if(p.fragranceFree===false||p.alcoholFree===false||p.eoFree===false)return false;
    if(act==='spf')return (typeof isSunscreenProduct==='function'&&isSunscreenProduct(p))||_gpCovCat(p)==='sunscreen';
    var ai=(p.activeIngredients||[]).map(function(x){return String(x).toLowerCase();});
    return !!(tag&&ai.indexOf(tag)!==-1);
  }).length;
}
/* Walks every unlocked concern's sub-types and grades each one. */
function _gpConcernGaps(rd,sel){
  rd=rd||{};sel=sel||[];
  var subs=(typeof _gpgSubtypes==='function')?_gpgSubtypes(rd):{};
  var out={rows:[],gaps:[],partials:[],spf:null};
  (GPG_CONCERN_ORDER||[]).forEach(function(c){
    var st=subs[c]||[];
    if(!st.length)return;
    st.forEach(function(k){
      var pref=((GPG_MAP[c]||{})[k])||[];
      if(!pref.length)return;
      var avoid=((GPG_AVOID[c]||{})[k])||[];
      var hit=null,hitAct=null,i;
      for(i=0;i<pref.length;i++){
        var cov=_gpActiveCoverage(sel,pref[i]);
        if(cov.state==='full'){hit=cov;hitAct=pref[i];break;}
        if(cov.state==='partial'&&!hit){hit=cov;hitAct=pref[i];}
      }
      var state=hit?hit.state:'none';
      var suggest=null;
      if(state!=='full'){
        for(i=0;i<pref.length;i++){
          var a=pref[i];
          if(avoid.indexOf(a)!==-1)continue;
          if(_gpActiveCoverage(sel,a).state==='full')continue;
          if(_gpLibCount(a)<1)continue;
          suggest=a;break;
        }
      }
      var row={concern:c,sub:k,pref:pref,state:state,act:hitAct,via:hit?hit.via:null,
               reason:hit?hit.reason:null,suggest:suggest,count:suggest?_gpLibCount(suggest):0};
      out.rows.push(row);
      if(state==='none')out.gaps.push(row);
      else if(state==='partial')out.partials.push(row);
    });
  });
  var s=_gpActiveCoverage(sel,'spf');
  out.spf={state:s.state,via:s.via,count:_gpLibCount('spf')};
  return out;
}
function _gpSelOf(rd){
  if(typeof PRODUCT_DB==='undefined')return [];
  var ids=(rd&&rd.selectedIds)||[];
  return PRODUCT_DB.filter(function(p){return ids.indexOf(p.id)!==-1;});
}
function _gpGapBtn(act,count){
  return '<button type="button" class="gpg-note-link" onclick="gpOpenLibraryFor(\''+act+'\')">'
    +_gpCovL(count+' fragrance-free options','\u0e15\u0e31\u0e27\u0e40\u0e25\u0e37\u0e2d\u0e01 '+count+' \u0e23\u0e32\u0e22\u0e01\u0e32\u0e23')
    +' \u2192</button>';
}
function _gpGapLine(g){
  var sub=(typeof _gpgSubLabel==='function')?_gpgSubLabel(g.sub).replace(/\s*\(.*\)/,''):g.sub;
  var act=GPG_ACT[g.suggest]||g.suggest;
  return _gpCovL('Nothing on your shelf targets '+sub.toLowerCase()+' - your plan points to '+act+'.',
                 '\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e21\u0e35\u0e2a\u0e34\u0e19\u0e04\u0e49\u0e32\u0e2a\u0e33\u0e2b\u0e23\u0e31\u0e1a'+sub+' - \u0e41\u0e1c\u0e19\u0e41\u0e19\u0e30\u0e19\u0e33 '+act)
    +' '+_gpGapBtn(g.suggest,g.count);
}
function _gpSpfLine(count){
  return _gpCovL('No SPF in your routine - it protects every result, especially your marks.',
                 '\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e21\u0e35\u0e04\u0e23\u0e35\u0e21\u0e01\u0e31\u0e19\u0e41\u0e14\u0e14\u0e43\u0e19\u0e23\u0e39\u0e17\u0e35\u0e19 - \u0e0a\u0e48\u0e27\u0e22\u0e1b\u0e01\u0e1b\u0e49\u0e2d\u0e07\u0e17\u0e38\u0e01\u0e1c\u0e25\u0e25\u0e31\u0e1e\u0e18\u0e4c \u0e42\u0e14\u0e22\u0e40\u0e09\u0e1e\u0e32\u0e30\u0e23\u0e2d\u0e22')
    +' '+_gpGapBtn('spf',count);
}
/* Gap rows for ONE concern inside the Treatment Guide card. */
function _gpGuideGapHtml(concern,subs,sel){
  var rows='';
  (subs||[]).forEach(function(k){
    if(rows.split('gpg-note-row').length>2)return; // max 2 rows per concern
    var pref=((GPG_MAP[concern]||{})[k])||[];
    if(!pref.length)return;
    var covered=pref.some(function(a){return _gpActiveCoverage(sel,a).state==='full';});
    if(covered)return;
    var anyPartial=pref.some(function(a){return _gpActiveCoverage(sel,a).state==='partial';});
    if(anyPartial)return; // partial is shown on the pill itself, not as a gap row
    var avoid=((GPG_AVOID[concern]||{})[k])||[];
    var suggest=null;
    for(var i=0;i<pref.length;i++){
      if(avoid.indexOf(pref[i])!==-1)continue;
      if(_gpLibCount(pref[i])<1)continue;
      suggest=pref[i];break;
    }
    if(!suggest)return;
    rows+='<div class="gpg-note-row">\u2726 '+_gpGapLine({sub:k,suggest:suggest,count:_gpLibCount(suggest)})+'</div>';
  });
  return rows;
}
/* Deep-link into Product Library, pre-filtered to the missing active + fragrance-free.
   Reuses the library's own activeFilters/renderLibrary path - the same one toggleChip uses. */
function gpOpenLibraryFor(act){
  try{
    if(typeof closeTreatmentGuide==='function')closeTreatmentGuide();
    var tag=_GP_ACT_TAG[act]||'';
    /* All three ethos filters, not just fragrance-free: _gpLibCount counts products that pass
       all three, so applying only one made the library show MORE than the number we promised. */
    activeFilters={category:(act==='spf'?['sunscreen']:[]),concern:[],
                   formula:['fragrance-free','alcohol-free','eo-free'],
                   active:(act==='spf'?[]:(tag?[tag]:[]))};
    var si=document.getElementById('lib-search');if(si)si.value='';
    Array.prototype.forEach.call(document.querySelectorAll('.chip'),function(ch){
      var f=ch.dataset?ch.dataset.filter:null,v=ch.dataset?ch.dataset.value:null;
      var on=!!(f&&v&&activeFilters[f]&&activeFilters[f].indexOf(v)!==-1);
      ch.classList.toggle('active',on);
    });
    if(typeof showPage==='function')showPage('library');
    var tg=document.getElementById('lib-refine-toggle'),pn=document.getElementById('lib-refine-panel');
    if(tg&&pn&&!tg.classList.contains('open')){tg.classList.add('open');pn.classList.add('open');tg.setAttribute('aria-expanded','true');}
    if(typeof renderLibrary==='function')renderLibrary();
  }catch(e){}
}

function _gpgBuild(rd){
  var subs=_gpgSubtypes(rd);
  var seq=GPG_CONCERN_ORDER.filter(function(c){return (subs[c]||[]).length;});
  if(!seq.length)seq=['clarity']; // safety
  var _grad=rd.concernsGraduated||[];
  var _cur=rd.p3Focus||(seq.filter(function(c){return _grad.indexOf(c)===-1;})[0])||seq[0];
  var _gpSel=(typeof _gpSelOf==='function')?_gpSelOf(rd):[];
  var steps=seq.map(function(concern,i){
    var s=subs[concern];
    var chips=s.map(function(k,j){return (j?'<span class="gpg-arrow">→</span>':'')+'<span class="gpg-chip'+(j===0?' first':'')+'">'+_gpgSubLabel(k)+'</span>';}).join('');
    /* E-3: the pill now says whether she OWNS this active. Covered = mint tick, partial =
       owned-but-not-as-a-leave-on (eye / rinse-off / spot / trace), gap = amber. */
    var acts=_gpgPick(concern,s).map(function(x){
      var cov=(typeof _gpActiveCoverage==='function')?_gpActiveCoverage(_gpSel,x.act):{state:'none',reason:null};
      /* A hero she doesn't own is only a GAP if the sub-types it covers have no acceptable
         alternative on her shelf. Owning the #2 active means the concern is served - showing
         that pill in amber would read as "you're missing 4 things" when she is missing none. */
      var alt=null,altReason=null;
      if(cov.state!=='full'){
        var served=x.covers.every(function(k){
          var pref=((GPG_MAP[concern]||{})[k])||[],found=null,foundReason=null;
          // a FULL alternative first; a partial one still counts (Bow's rule: partial is
          // covered-with-a-caveat, not a gap) so the pill agrees with the gap rows below.
          pref.forEach(function(a){if(!found&&a!==x.act&&_gpActiveCoverage(_gpSel,a).state==='full')found=a;});
          if(!found)pref.forEach(function(a){
            if(found||a===x.act)return;
            var c2=_gpActiveCoverage(_gpSel,a);
            if(c2.state==='partial'){found=a;foundReason=c2.reason;}
          });
          if(found&&!alt){alt=found;altReason=foundReason;}
          return !!found;
        });
        if(!served){alt=null;altReason=null;}
      }
      var cls=cov.state==='full'?' owned':((cov.state==='partial'||alt)?' owned partial':' gap');
      var mark=cov.state==='full'?'\u2713 ':(alt?'\u21bb ':(cov.state==='partial'?'\u25cb ':'\u2726 '));
      var covers=x.covers.map(function(k){return _gpgSubLabel(k).replace(/\s*\(.*\)/,'');}).join(', ');
      var tail=cov.state==='full'?''
        :(alt?(' <small>\u00b7 '+_gpCovL('via '+(GPG_ACT[alt]||alt),'\u0e43\u0e0a\u0e49 '+(GPG_ACT[alt]||alt))+(altReason?(' ('+_gpCovReasonTxt(altReason)+')'):'')+'</small>')
        :(cov.state==='partial'?(' <small>\u00b7 '+_gpCovReasonTxt(cov.reason)+'</small>')
        :(' <small>\u00b7 '+_gpCovL('not on your shelf','\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e21\u0e35\u0e43\u0e19\u0e04\u0e25\u0e31\u0e07')+'</small>')));
      return '<span class="gpg-actpill'+cls+'">'+mark+GPG_ACT[x.act]+' <small>('+covers+')</small>'+tail+'</span>';
    }).join('');
    var _gapRows=(typeof _gpGuideGapHtml==='function')?_gpGuideGapHtml(concern,s,_gpSel):'';
    var M=_gpgConcernMeta(concern);
    var isGrad=_grad.indexOf(concern)!==-1;
    var isNow=(concern===_cur)&&!isGrad;
    var st=isGrad?'done':(isNow?'now':'next');
    var pill=isGrad?('✓ '+_gpgL('Done','สำเร็จ')):(isNow?_gpgL('Start here','เริ่มที่นี่'):_gpgL('Next','ถัดไป'));
    return '<div class="gpg-step '+st+'"><div class="gpg-node">'+(isGrad?'✓':(i+1))+'</div><div class="gpg-card">'
      +'<div class="gpg-head"><div class="gpg-name">'+M.name+' <span>'+M.desc+'</span></div><span class="gpg-pill '+st+'">'+pill+'</span></div>'
      +'<div class="gpg-chips">'+chips+'</div>'
      +'<div class="gpg-act">'+acts+'</div>'+_gapRows
      +'<div class="gpg-why">'+M.why+'</div>'
      +(isNow?'<button type="button" class="gpg-setup" onclick="gpgSetup(\''+concern+'\')">'+_gpgL('Set up my '+_gpgSubLabel(s[0]).toLowerCase().replace(/\s*\(.*\)/,''),'ตั้งค่า')+' →</button>':'')
      +'</div></div>';
  }).join('');
  return '<div class="gpg-modal" role="dialog" aria-modal="true"><div class="gpg-star">✦</div>'
    +'<div class="gpg-title">'+_gpgL('Your Skin Plan','แผนผิวของคุณ')+'</div>'
    +'<div class="gpg-sub">'+_gpgL('Your adaptive path — matched to your skin, one phase at a time. Dates shift with your check-ins.','เส้นทางที่ปรับตามผิวคุณ — ทีละเฟส วันที่จะปรับตามการเช็คอิน')+'</div>'
    +_gpJourneyHtml(rd, '<div class="gpg-steps">'+steps+'</div>')
    +'<div class="gpg-spf">☀️ '+_gpgL('SPF every morning — it protects every result, especially your marks.','ครีมกันแดดทุกเช้า — ปกป้องทุกผลลัพธ์ โดยเฉพาะรอย')+'</div>'
    +'<button type="button" class="gpg-done" onclick="closeTreatmentGuide()">'+_gpgL('Got it','เข้าใจแล้ว')+' ✦</button>'
    +'</div>';
}
function closeTreatmentGuide(){var o=document.getElementById('gpg-ov');if(o)o.remove();}
function _gpJourneyHtml(rd, treatmentInner){
  try{
    if(typeof projectPhaseTimeline!=='function')return '';
    var tl=projectPhaseTimeline(rd); if(!tl||!tl.phases||!tl.phases.length)return '';
    var DOT={p1:'#4FB8D6',p2:'#2FB0D8',pei:'#33C6A0',p3:'#9B86E0',p4:'#8AA4B4'};
    var FULL={p1:_gpgL('Barrier Repair','ซ่อมเกราะผิว'),p2:_gpgL('Hydration','เติมน้ำ'),pei:_gpgL('Ease-in','ค่อยๆ เริ่ม'),p3:_gpgL('Treatment','รักษา'),p4:_gpgL('Maintenance','ดูแลต่อเนื่อง')};
    var EXPL={
      p1:_gpgL('Calm and rebuild a compromised barrier before any actives.','ปลอบและซ่อมเกราะผิวก่อนใช้ actives'),
      p2:_gpgL('Deeply hydrate and strengthen so skin can handle more.','เติมน้ำและเสริมความแข็งแรงให้ผิวพร้อม'),
      pei:_gpgL('Introduce one active slowly so skin adapts without irritation.','ค่อยๆ เพิ่มทีละ active เพื่อให้ผิวปรับตัว'),
      p3:_gpgL('Target your concerns — one focus at a time.','จัดการปัญหาผิวทีละอย่าง'),
      p4:_gpgL('Sustain your results and protect your glow.','รักษาผลลัพธ์และปกป้องผิวสวย')
    };
    var MOA=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    function fd(ms){if(ms==null)return '';var d=new Date(ms);return d.getDate()+' '+MOA[d.getMonth()];}
    var startPid=rd.startingPhase||'p1';
    var rows=tl.phases.map(function(p){
      var col=DOT[p.phase]||'#AEEFFF',name=FULL[p.phase]||p.phase,num=(typeof _phDisp==='function')?_phDisp(p.phase):'';
      var skip=(p.status==='skipped'),isCur=(p.status==='current'),isStart=(p.phase===startPid);
      var stCls=skip?'skip':(p.status==='done'?'done':(isCur?'now':'next'));
      var lbl=skip?_gpgL('Not needed','ไม่จำเป็น'):(p.status==='done'?_gpgL('Done','เสร็จ'):(isCur?_gpgL('Now','ตอนนี้'):_gpgL('Upcoming','ถัดไป')));
      var range=skip?'':((p.startMs?fd(p.startMs):'')+(p.endMs?(' – '+fd(p.endMs)):(p.startMs?' → '+_gpgL('ongoing','ต่อเนื่อง'):'')));
      var est=(p.estimated&&p.status!=='done'&&!skip)?'~ ':'';
      var meta=range?'<span class="gpg-jmeta">'+est+range+'</span>':'';
      var note='';
      if(skip) note='<div class="gpg-jnote">'+_gpgL('Your skin doesn’t need this right now.','ผิวคุณยังไม่จำเป็นต้องทำตอนนี้')+'</div>';
      else if(isStart && p.phase!=='p1') note='<div class="gpg-jnote start">★ '+_gpgL('You start here — matched to your skin.','คุณเริ่มที่นี่ — เหมาะกับผิวคุณ')+'</div>';
      var nest=(p.phase==='p3'&&treatmentInner&&!skip)?('<details class="gpg-jdetails"'+(isCur?' open':'')+'><summary>'+_gpgL('Your concern focus','โฟกัสปัญหาของคุณ')+'</summary>'+treatmentInner+'</details>'):'';
      return '<div class="gpg-jrow '+stCls+(isStart?' is-start':'')+'">'+
        '<span class="gpg-jdot" style="background:'+col+'"></span>'+
        '<div class="gpg-jmain"><b>'+_gpgL('Phase','เฟส')+' '+num+' · '+name+'</b>'+
        '<div class="gpg-jexpl">'+(EXPL[p.phase]||'')+'</div>'+meta+note+nest+'</div>'+
        '<span class="gpg-jst '+stCls+'">'+lbl+'</span></div>';
    }).join('');
    return '<div class="gpg-journey"><div class="gpg-jlist">'+rows+'</div></div>';
  }catch(e){return '';}
}
function openTreatmentGuide(ref){
  var rd=null,rid='';
  if(ref&&ref.closest){var card=ref.closest('.builder-card[data-card-id]');if(card)rid=card.dataset.cardId.replace('gc-','');}
  else if(typeof ref==='string'){rid=ref.replace('gc-','');}
  if(rid&&typeof getSavedRoutines==='function')rd=getSavedRoutines().find(function(x){return x.id===rid;});
  if(!rd)rd=(typeof getSavedRoutines==='function')?(getSavedRoutines().find(function(x){return x.id===(localStorage.getItem('gp_current_routine_id')||'');})||getSavedRoutines()[0]):null;
  if(!rd)return;
  window._gpgRid=rd.id;
  closeTreatmentGuide();
  var ov=document.createElement('div');ov.id='gpg-ov';ov.className='gpg-ov';
  ov.onclick=function(e){if(e.target===ov)closeTreatmentGuide();};
  ov.innerHTML=_gpgBuild(rd);
  document.body.appendChild(ov);
}
// "Set up my …" → open the 2b sub-type quiz for that concern, anchored to this routine's card
function gpgSetup(concern){
  var rid=window._gpgRid||'';var card=document.querySelector('.builder-card[data-card-id="gc-'+rid+'"]')||document.querySelector('.builder-card[data-card-id]');
  closeTreatmentGuide();
  if(card&&typeof gp2bOpen==='function')gp2bOpen(concern,card);
}
// #Progression — next concern in the roadmap (Clarity→Tone→Renew) the user HAS and hasn't graduated.
function _gpNextConcern(rd){
  if(!rd)return null;
  var a=rd._answersWithDayProducts||rd.answers||rd||{};
  var u=(typeof _p3Unlocked==='function')?_p3Unlocked(a):{};
  var added=rd.addedFocus||[]; var grad=rd.concernsGraduated||[];
  var order=['clarity','tone','renew']; var cur=rd.p3Focus||'clarity';
  var has=function(f){return !!(u[f]||added.indexOf(f)!==-1);};
  for(var i=order.indexOf(cur)+1;i<order.length;i++){ if(has(order[i])&&grad.indexOf(order[i])===-1) return order[i]; }
  return null;
}
function _gpAdvanceClose(){var o=document.getElementById('gpadv-ov');if(o)o.remove();}
// Concern-done NOTICE — never auto-advances; the user chooses. Fired after a weekly check where the
// active concern reads Controlled and a next concern exists (queued in wscSubmit, shown on closeWscSheet).
function _gpAdvanceNotice(rid,fromFocus,toFocus){
  if(!fromFocus||!toFocus||typeof _gpgConcernMeta!=='function')return;
  var fromD=_gpgConcernMeta(fromFocus), toD=_gpgConcernMeta(toFocus);
  _gpAdvanceClose();
  var ov=document.createElement('div');ov.className='gpg-ov';ov.id='gpadv-ov';
  ov.onclick=function(e){if(e.target===ov)_gpAdvanceClose();};
  ov.innerHTML='<div class="gpg-modal" style="max-width:378px;text-align:center">'
    +'<div class="gpg-star">✦</div>'
    +'<div class="gpg-title">'+_mrrL('Nice progress','คืบหน้าดีมาก')+'</div>'
    +'<div class="gpg-sub">'+_mrrL('Your '+fromD.desc+' look under control. Ready to start on your '+toD.desc+'?','ผิวส่วน'+fromD.desc+'ดูควบคุมได้แล้ว พร้อมเริ่มดูแล'+toD.desc+'ไหม?')+'</div>'
    +'<div class="gpg-foot"><button type="button" class="gpg-proceed" onclick="gpAdvanceConcern(\''+rid+'\',\''+fromFocus+'\',\''+toFocus+'\')">'+_mrrL('Move to '+toD.name,'ไปที่ '+toD.name)+' →</button></div>'
    +'<button type="button" class="gpg-stay" onclick="_gpAdvanceStay(\''+rid+'\')">'+_mrrL('Stay a bit longer','อยู่ต่ออีกสักพัก')+'</button>'
    +'</div>';
  document.body.appendChild(ov);
}
function gpAdvanceConcern(rid,fromFocus,toFocus){
  var rs=getSavedRoutines();var i=rs.findIndex(function(x){return x.id===rid;});
  if(i!==-1){var g=rs[i].concernsGraduated||[];if(g.indexOf(fromFocus)===-1)g.push(fromFocus);rs[i].concernsGraduated=g;rs[i].p3Focus=toFocus;if(rs[i].focusSubtype){} delete rs[i].advanceSnoozedLen;setSavedRoutines(rs);}
  _gpAdvanceClose();
  if(typeof renderMyRoutines==='function')renderMyRoutines();
  setTimeout(function(){if(typeof openTreatmentGuide==='function')openTreatmentGuide(rid);},320);
}
function _gpAdvanceStay(rid){
  var rs=getSavedRoutines();var i=rs.findIndex(function(x){return x.id===rid;});
  if(i!==-1){rs[i].advanceSnoozedLen=(rs[i].wscHistory||[]).length;setSavedRoutines(rs);}
  _gpAdvanceClose();
}
function switchP3Focus(focus,btn){
  const card=btn?btn.closest('.builder-card'):null;
  if(!card)return;
  const cardId=card.dataset.cardId;
  const data=window._glowPhaseData&&window._glowPhaseData[cardId];
  if(!data)return;

  // Update runtime state
  data.p3Focus=focus;
  // Propagate to answers so renderPhase picks up the new plan
  if(data._answersWithDayProducts)data._answersWithDayProducts._p3Focus=focus;

  // Save focus to localStorage
  const routineId=cardId.replace('gc-','');
  const routines=getSavedRoutines();
  const idx=routines.findIndex(function(r){return r.id===routineId;});
  if(idx!==-1){routines[idx].p3Focus=focus;setSavedRoutines(routines);}

  // Update focus tab active state (p3 tabs reuse the p4focus-tab class)
  card.querySelectorAll('.p4focus-tab').forEach(function(b){b.classList.remove('active');});
  if(btn)btn.classList.add('active');

  // Update focus description text
  const descEl=card.querySelector('.p4focus-desc');
  if(descEl)descEl.textContent=t('p3focus_'+focus+'_desc');

  // Re-render the active phase with new focus actives + plan
  const pa=_getPhaseActives(data,'p3');
  const phaseArea=card.querySelector('.active-phase-area');
  if(!phaseArea)return;
  phaseArea.innerHTML=renderPhase(
    'p3',data.selected,data.c1,data.c2,
    data.toner,data.essence,data.nightSerum,data.moist,
    data.deviceGel,data.usesDevice,
    pa.bha,pa.retinal,pa.aha,pa.peel,
    data.isMature,data.isHighSens,'active',false,
    data.eye,data.sleepingPack,data._answersWithDayProducts,data.mistProd,data.selectedDay||_gpTodayWd()
  );
  // Sub-path switch re-renders the area with RAW steps — must reflow into the compact
  // sidebar+detail card (and re-anchor the lock overlay) like phase/day switches do.
  setTimeout(function(){
    enhanceRoutineSteps();
    if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();
    if(typeof _mrrPositionLock==='function' && card.querySelector('.mrr-steps-wrap.locked')){
      requestAnimationFrame(function(){ _mrrPositionLock(card); });
    }
  },0);
}

/* ═══ PHASE RENDER ═══ */
const DAY_PLANS={
  // D-3: Ease-in (active introduction) ramp week — gentle, ONE active worked in on two spaced nights,
  // recovery nights between, no retinal/peel. Buffered (sandwich) via the ease-in actives set.
  pei:{Mon:{type:'normal',goal:'Hydration + prep',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Ease in — first active night',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Wed:{type:'recovery',goal:'Recovery + repair',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'normal',goal:'Calm + hydrate',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'active',goal:'Second gentle active night',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Sat:{type:'recovery',goal:'Recovery + repair',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'recovery',goal:'Full recovery night',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}},
  p1:{Mon:{type:'normal',goal:'Deep hydration + barrier sealing',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'device',goal:'Device-boosted hydration',device:true,deviceModes:['booster','air'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Wed:{type:'recovery',goal:'Rest + deep repair overnight',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'normal',goal:'Hydration + soothing',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'device',goal:'Booster mode hydration infusion',device:true,deviceModes:['booster'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Sat:{type:'recovery',goal:'Skin reset + moisture lock',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'recovery',goal:'Full recovery + week prep',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}},
  p2:{Mon:{type:'normal',goal:'Hydration + spot acne control',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Tue:{type:'device',goal:'PDRN device treatment for PIH',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery from device treatment',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'normal',goal:'Glow boost + hydration',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Fri:{type:'device',goal:'Booster + PDRN treatment',device:true,deviceModes:['booster','mc'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Sat:{type:'recovery',goal:'Deep moisture + skin reset',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'normal',goal:'Gentle prep for next week',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false}},
  p3:{Mon:{type:'normal',goal:'Hydration + spot acne',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Retinal introduction — eye area only',device:false,recovery:false,bha:false,retinal:true,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery after retinal',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'PDRN device + optional peel',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:true},Fri:{type:'active',goal:'Second retinal night',device:false,recovery:false,bha:false,retinal:true,aha:false,peel:false},Sat:{type:'normal',goal:'Spot acne + glow',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Sun:{type:'recovery',goal:'Full recovery night',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}},
  // p4 is an alias — actual plan is looked up via p4Focus in renderPhase
  p4:{Mon:{type:'normal',goal:'Peptide + anti-aging hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Retinal maintenance',device:false,recovery:false,bha:false,retinal:true,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery + barrier maintenance',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'Anti-aging device treatment',device:true,deviceModes:['booster','mc'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'active',goal:'AHA texture refinement',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Sat:{type:'recovery',goal:'Collagen support recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'normal',goal:'Full moisturize + week prep',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false}},
  // Phase 4 focus plans
  p4_aging:{Mon:{type:'normal',goal:'Peptide + anti-aging hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Retinal maintenance',device:false,recovery:false,bha:false,retinal:true,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery + barrier maintenance',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'Anti-aging device treatment',device:true,deviceModes:['booster','mc'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'active',goal:'AHA texture refinement',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Sat:{type:'recovery',goal:'Collagen support recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'normal',goal:'Full moisturize + week prep',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false}},
  p4_barrier:{Mon:{type:'normal',goal:'Barrier protection + deep hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'device',goal:'Booster mode — hydration infusion',device:true,deviceModes:['booster','air'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Wed:{type:'recovery',goal:'Barrier banking + recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'normal',goal:'Calming hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'device',goal:'Booster mode — hydration infusion',device:true,deviceModes:['booster'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Sat:{type:'recovery',goal:'Barrier banking + recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'normal',goal:'Gentle radiance + moisture seal',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false}},
  p4_glow:{Mon:{type:'normal',goal:'Clarity + spot control',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Tue:{type:'device',goal:'PDRN device — PIH + radiance',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Wed:{type:'recovery',goal:'Barrier banking + recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'active',goal:'AHA texture refinement + glow',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Fri:{type:'device',goal:'Booster + glow treatment',device:true,deviceModes:['booster','mc'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Sat:{type:'recovery',goal:'Barrier banking + recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'normal',goal:'Radiance prep + hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false}},
  // Phase 3 focus plans (sub-paths). p3_renew is a byte-identical copy of legacy p3 (default — no behavior change).
  p3_renew:{Mon:{type:'normal',goal:'Hydration + spot acne',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Retinal introduction — eye area only',device:false,recovery:false,bha:false,retinal:true,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery after retinal',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'PDRN device treatment',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'normal',goal:'Calm + spot control',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Sat:{type:'active',goal:'Peeling gel exfoliation',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:true},Sun:{type:'recovery',goal:'Full recovery night',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}},
  p3_clarity:{Mon:{type:'normal',goal:'Hydration + spot BHA',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Leave-on BHA exfoliation',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Wed:{type:'recovery',goal:'Recovery + repair',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'PDRN device treatment',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'normal',goal:'Calm + spot control',device:false,recovery:false,bha:true,retinal:false,aha:false,peel:false},Sat:{type:'active',goal:'Peeling gel exfoliation',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:true},Sun:{type:'recovery',goal:'Full recovery night',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}},
  p3_tone:{Mon:{type:'normal',goal:'Vitamin C + hydration',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Tue:{type:'active',goal:'Tone night — azelaic',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Wed:{type:'recovery',goal:'Recovery + repair',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false},Thu:{type:'device',goal:'PDRN device for PIH',device:true,deviceModes:['mc','derma'],recovery:false,bha:false,retinal:false,aha:false,peel:false},Fri:{type:'active',goal:'Gentle AHA + glow',device:false,recovery:false,bha:false,retinal:false,aha:true,peel:false},Sat:{type:'normal',goal:'Niacinamide + moisture',device:false,recovery:false,bha:false,retinal:false,aha:false,peel:false},Sun:{type:'recovery',goal:'Full recovery night',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false}}
};
const DAY_NAMES={Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday',Sun:'Sunday'}; function _gpTodayWd(){var _k=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];return _k[(new Date().getDay()+6)%7];}
function _gpRecoveryWindow(rd,d){
  if(!rd)return null;
  var dt=(d instanceof Date)?d:new Date(d);
  var iso=dt.getFullYear()+'-'+('0'+(dt.getMonth()+1)).slice(-2)+'-'+('0'+dt.getDate()).slice(-2);
  var _tn=new Date(); var tISO=_tn.getFullYear()+'-'+('0'+(_tn.getMonth()+1)).slice(-2)+'-'+('0'+_tn.getDate()).slice(-2);
  if(iso<tISO)return null; /* recovery is forward-looking — never repaint past days */
  var rec=rd.recovery;
  if(rec&&(rec.tier==='mild'||rec.tier==='medium')&&rec.startedAt&&rec.until){ if(iso>=rec.startedAt.slice(0,10)&&iso<rec.until.slice(0,10))return rec.tier; }
  return null;
}
function _gpPhaseForDate(rd,d){try{if(typeof projectPhaseTimeline!=='function')return null;var tl=projectPhaseTimeline(rd);if(!tl||!tl.phases||!tl.phases.length)return null;var t=(d instanceof Date?d.getTime():new Date(d).getTime());var ph=tl.phases;for(var i=0;i<ph.length;i++){if(ph[i].status==='skipped')continue;var s=ph[i].startMs,e=ph[i].endMs;if(s==null&&e==null)continue;if((s==null||t>=s)&&(e==null||t<e))return ph[i].phase;}var first=null;for(var j=0;j<ph.length;j++){if(ph[j].status!=='skipped'&&(ph[j].startMs!=null||ph[j].endMs!=null)){first=ph[j];break;}}if(!first)return (rd&&(rd.activePhase||rd.startingPhase))||'p1';return t<(first.startMs||Infinity)?first.phase:ph[ph.length-1].phase;}catch(e){return null;}}
/* Barrier-banking override: a check-in nudge (accepted) swaps 1–2 active weeknights for
   recovery/barrier-banking nights until rd.barrierBankingUntil. Read by planForDate (calendar)
   and the weekday routine render so both show the same recovery night. */
function _gpBankDp(weekday){
  return null; /* retired — mild recovery now uses the pearl recovery window, not barrier-banking swaps */
  try{
    if(typeof getSavedRoutines!=='function')return null;
    var rs=getSavedRoutines(); if(!rs||!rs.length)return null;
    var id=(typeof localStorage!=='undefined')?localStorage.getItem('gp_current_routine_id'):null;
    var rd=(id&&rs.find(function(r){return r.id===id;}))||rs[0];
    if(!rd||!rd.barrierBankingUntil)return null;
    var t=new Date(); var ti=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);
    if(ti>rd.barrierBankingUntil)return null;
    if((rd.barrierBankingSwap||[]).indexOf(weekday)<0)return null;
    return {type:'recovery',goal:'Barrier banking + recovery',device:false,recovery:true,bha:false,retinal:false,aha:false,peel:false};
  }catch(e){return null;}
}

// ── D-1: date → routine position (headless spine for the Calendar pillar) ──────
// Maps a real calendar DATE onto the coordinates the engine already uses:
//   journey week index (same anchor as D-0's _gpWeekIndex) + weekday (Mon–Sun key
//   into DAY_PLANS) + the routine's phase/focus + that night's plan + a coarse
//   nightType. NOTHING renders from this yet — it's the contract the calendar view
//   (D-3) will read, and D-2 will later swap the flat "current phase" for a
//   projected-by-date phase. Pure add: no existing call site touches it, so there
//   is zero behavioral or visual change today.
//
// Returns null on bad input. `phase` here is the routine's CURRENT active phase for
// every date (no timeline projection yet — that's D-2); `weekIndex` is per-date so
// it already advances correctly across the calendar.
// _gpWeekIndexForDate + _gpDayNum are defined up near the rotation helpers (shared with D-0).
const _GP_WK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
// D-3: display phase number decoupled from internal id — Ease-in (pei) is Phase 3, so the old
// Treatment (p3) shows as 4 and Maintenance (p4) as 5, matching the 5-phase model. No renumber
// of internal ids/saved data — this only affects the "PHASE N" label the user sees.
function _phDisp(pid){return ({p1:1,p2:2,pei:3,p3:4,p4:5})[pid]||(pid||'').replace('p','');}

/* ============================================================================
   E-1 . Night-purpose treatment slot + week-index ramp            (2026-08-12)
   ----------------------------------------------------------------------------
   The old model: DAY_PLANS hard-codes which WEEKDAY carries an active, and that
   7-day template loops forever, so journey week 5 was byte-identical to week 1.
   Worse, most of the night flags it produced only reached the header LABEL, so
   an "active" night and a "recovery" night could render the same product list.

   The new model plans by JOURNEY WEEK:
     _gpRamp       how many STRONG active nights this phase runs in that week
     _gpWeekShape  which weekdays those land on - maximum spacing, rotated each
                   week, with a recovery night forced after every active night
     _gpNightPlan  a DAY_PLANS-shaped night object for one night, carrying at
                   most ONE armed strong active, plus a `gentle` flag

   Returning the SAME SHAPE as a DAY_PLANS entry is deliberate: every downstream
   consumer (badges, avoid-chips, load strip, device overlays, calendar tiles,
   the conflict-checker CLASH gate) keeps reading `dp` exactly as before.

   Safety invariants are enforced HERE, not left to downstream guards:
     - at most ONE strong active on a night, ever
     - a recovery night always follows an active night
     - phases that schedule zero strong actives (p1 Barrier, p2 Hydration) are
       not reshaped at all - their hand-designed hydration/device weeks stand
     - pearl recovery mode owns the whole week; the ramp never runs over it
   Cadence confirmed with Bow 2026-08-12 (ROADMAP_HANDOFF section E-1).
   ========================================================================== */

/* Strong = leave-on exfoliant / retinoid / physical peel / spot BHA. Counts against the ramp.
   Gentle = non-acid treatment (niacinamide, azelaic, vitamin C, peptides, tranexamic).
   Gentle NEVER counts against the ramp - it is what carries the non-active nights, so a
   collection with no exfoliants still gets a real, varied treatment layer. */
const GP_RAMP={
  p1 :function( ){ return {strong:0,               gentle:false}; }, // barrier repair - add nothing
  p2 :function( ){ return {strong:0,               gentle:true }; }, // hydration - gentle support only
  pei:function(w){ return {strong:(w<=0?1:2),      gentle:true }; }, // ease-in - 1 night, then 2
  p3 :function(w){ return {strong:(w<5?2:3),       gentle:true }; }, // treatment - 2 rising to 3 over ~10wk
  p4 :function( ){ return {strong:2,               gentle:true }; }  // maintenance - steady 2 a week
};
function _gpRamp(pid,weekIndex){
  const f=GP_RAMP[pid]||GP_RAMP.p1;
  return f(Math.max(0,parseInt(weekIndex,10)||0));
}

/* Maximally-spaced active weekdays for N actives (Mon=0 .. Sun=6), before rotation.
   1 -> Tue . 2 -> Tue+Fri . 3 -> Mon+Wed+Fri. Rotating the whole set by the journey week
   keeps the spacing (the gaps are preserved under rotation) while stopping any one weekday
   from being "acid night" forever - and it is what makes week 3 differ from week 1. */
const _GP_SLOTS={0:[],1:[1],2:[1,4],3:[0,2,4]};
const _GP_WKD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
/* Rotation STEP is 2, not 1, and that matters for safety. With a step of 1, a week whose last
   night is active is always followed by a week whose FIRST night is active (6+1=0), putting two
   strong actives on back-to-back dates across the week seam. With a step of 2, a seam collision
   would need slots 5 AND 6 in the same week - impossible, because actives are never closer than
   2 days apart. Step 2 is also coprime with 7, so the set still visits every offset. */
function _gpActiveSlots(pid,weekIndex){
  const r=_gpRamp(pid,weekIndex);
  if(!r.strong) return null;
  const w=Math.max(0,parseInt(weekIndex,10)||0);
  return (_GP_SLOTS[Math.min(3,r.strong)]||[]).map(i=>(i+2*w)%7).sort((x,y)=>x-y);
}
function _gpWeekShape(pid,weekIndex){
  const act=_gpActiveSlots(pid,weekIndex);
  if(!act) return null;                      // zero-active phases keep their hand-built template
  const w=Math.max(0,parseInt(weekIndex,10)||0);
  const rec=act.filter(function(i){ return i<6; }).map(function(i){ return i+1; });
  /* An active on the last night of a week earns its recovery on the FIRST night of the next
     week, not on this week's Monday - carry it across the seam instead of wrapping it. */
  const prev=w>0?_gpActiveSlots(pid,w-1):null;
  if(prev&&prev.indexOf(6)!==-1&&act.indexOf(0)===-1) rec.push(0);
  const shape={_active:act};
  _GP_WKD.forEach(function(d,i){
    shape[d]=act.indexOf(i)!==-1?'active':(rec.indexOf(i)!==-1?'recovery':'normal');
  });
  return shape;
}

/* The week SHAPE is keyed Mon..Sun, so the week it indexes must also start on a Monday.
   _gpWeekIndexForDate is anchored to phaseStartedAt, which is whatever weekday the user began
   on - for a Saturday start, one shape straddles two calendar rows, and the "recovery follows
   every active" guarantee breaks at the join. This indexes whole Mon-Sun rows since the Monday
   of the week the journey started, so a shape never spans a row boundary. Product rotation keeps
   using the journey-anchored index (_gpWeekIndexForDate) - that one is not weekday-shaped. */
function _gpShapeWeekForDate(rd,ms){
  const anchor=rd&&(rd.phaseStartedAt||rd.createdAt);
  if(!anchor||typeof _gpDayNum!=='function') return null;
  const t=new Date(anchor).getTime();
  if(!t||isNaN(t)||!ms||isNaN(ms)) return null;
  const mondayOfAnchor=_gpDayNum(t)-((new Date(t).getDay()+6)%7);
  const days=_gpDayNum(ms)-mondayOfAnchor;
  return days<0?0:Math.floor(days/7);
}

/* Gentlest strong active first, so an ease-in week opens on the mildest thing owned. */
const _GP_STRONG_ORDER=['bha','aha','peel','retinal'];

/* Absolute back-stop for "never two strong actives on consecutive nights". The week shapes
   already guarantee this inside a week and across week seams, but two DIFFERENT shapes meet
   wherever the projected timeline changes phase mid-week, and that join is not something the
   shape maths can see. So we simply look at last night. One day back only (_noRecurse), wrapped
   in try/catch - a planning nicety must never be able to break a render. */
/* Every date the planner touches is normalised to LOCAL noon first. A bare 'YYYY-MM-DD' parses
   as UTC midnight while getDay()/_gpDayNum read the LOCAL day, so mixing the two forms made the
   same calendar day resolve differently depending on how it was passed - and the memo below
   cached one under the other's key. Local noon is also DST-safe. */
function _gpLocalNoon(x){
  const d=(x instanceof Date)?x:new Date(String(x).slice(0,10)+'T12:00:00');
  if(!d||isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(),d.getMonth(),d.getDate(),12,0,0);
}
function _gpLocalISO(x){
  const d=_gpLocalNoon(x); if(!d) return '';
  return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
}
const _GP_PREV_CACHE={};
function _gpPrevNightWasActive(rd,dateISO){
  try{
    const _ck=((rd&&rd.id)||'_')+'|'+((rd&&rd.phaseStartedAt)||'')+'|'+_gpLocalISO(dateISO);
    if(_ck in _GP_PREV_CACHE) return _GP_PREV_CACHE[_ck];
    const _v=_gpPrevNightWasActiveRaw(rd,dateISO);
    if(Object.keys(_GP_PREV_CACHE).length>400){ for(const k in _GP_PREV_CACHE) delete _GP_PREV_CACHE[k]; }
    _GP_PREV_CACHE[_ck]=_v; return _v;
  }catch(e){ return false; }
}
function _gpPrevNightWasActiveRaw(rd,dateISO){
  try{
    const d0=_gpLocalNoon(dateISO); if(!d0) return false;
    const y=_gpLocalNoon(new Date(d0.getFullYear(),d0.getMonth(),d0.getDate()-1,12,0,0));
    if(!y) return false;
    if(typeof _gpRecoveryWindow==='function'&&_gpRecoveryWindow(rd,y)) return false;
    const ypid=(typeof _gpPhaseForDate==='function'&&_gpPhaseForDate(rd,y))||(rd&&rd.activePhase)||'p1';
    const yf=ypid==='p4'?(rd&&rd.p4Focus||'aging'):(ypid==='p3'?(rd&&rd.p3Focus||'renew'):'');
    const yplan=(typeof DAY_PLANS!=='undefined')?(DAY_PLANS[yf?ypid+'_'+yf:ypid]||DAY_PLANS[ypid]||DAY_PLANS.p1):null;
    if(!yplan) return false;
    const ywd=_GP_WKD[(y.getDay()+6)%7];
    const ywk=(typeof _gpWeekIndexForDate==='function')?_gpWeekIndexForDate(rd,y.getTime()):0;
    const ydp=_gpNightPlan(rd,ypid,ywd,ywk,yplan,null,y,true);
    return !!(ydp&&(ydp.retinal||ydp.aha||ydp.bha||ydp.peel));
  }catch(e){ return false; }
}

/* One night, planned. `avail` is the resolved {bha,retinal,aha,peel} from _getPhaseActives -
   products or falsy. Returns a DAY_PLANS-shaped object, or null to fall through to the template. */
function _gpNightPlan(rd,pid,weekday,weekIndex,tmplPlan,avail,dateISO,_noRecurse){
  if(!tmplPlan) return null;
  const base=tmplPlan[weekday];
  if(!base) return null;
  /* Pearl recovery mode owns the nights INSIDE its window - never ramp over those. Dates beyond
     the window are a different matter: recovery is temporary, so the forward calendar must still
     show the real ramped plan the user is coming back to, not a frozen flat template. With no
     date context (the steps render) we stay conservative and stand down. */
  if(rd&&rd.inRecoveryMode){
    const _inWin=!dateISO||(typeof _gpRecoveryWindow==='function'&&!!_gpRecoveryWindow(rd,dateISO));
    if(_inWin) return Object.assign({},base,{type:'recovery',recovery:true,device:false,deviceModes:[],
      bha:false,retinal:false,aha:false,peel:false,gentle:false,goal:'Recovery + repair'});
  }
  /* Resolve the Mon-aligned shape week whenever we have a real date; fall back to the passed
     journey week index when we do not (older call paths). */
  const _swMs=dateISO?(function(){const _d=_gpLocalNoon(dateISO);return _d?_d.getTime():null;})():null;
  const _sw=(_swMs!=null&&typeof _gpShapeWeekForDate==='function'&&_gpShapeWeekForDate(rd,_swMs)!=null)
    ? _gpShapeWeekForDate(rd,_swMs) : weekIndex;
  const r=_gpRamp(pid,_sw);
  const shape=_gpWeekShape(pid,_sw);
  /* Did last night use a strong active? Resolved before anything else, because the answer has
     to hold even for the zero-active phases below - a projected phase change can land a Barrier
     or Hydration night straight after a Treatment active night. */
  const _prevActive=(!_noRecurse&&!!dateISO)?_gpPrevNightWasActive(rd,dateISO):false;
  const _recDp=function(){ return Object.assign({},base,{type:'recovery',recovery:true,device:false,deviceModes:[],
    bha:false,retinal:false,aha:false,peel:false,gentle:false,goal:'Recovery + repair'}); };
  if(!shape){
    if(_prevActive&&!base.recovery) return _recDp();
    return Object.assign({},base,{gentle:!!r.gentle&&!base.recovery});
  }
  const wi=_GP_WKD.indexOf(weekday);
  if(wi<0) return null;
  const kind=shape[weekday];
  const tmplWasActive=!!(base.retinal||base.aha||base.bha||base.peel);
  const dp=Object.assign({},base,{recovery:false,bha:false,retinal:false,aha:false,peel:false,gentle:false});

  /* Every strong-active night earns the night after it. Where two shapes meet (a projected
     phase change mid-week) the follow-on recovery can land on the wrong side of the join, so
     enforce it here as well - the same back-stop as the no-two-in-a-row rule, other direction. */
  const _oweRecovery=(kind!=='active')&&_prevActive;
  if(kind==='recovery'||_oweRecovery){
    dp.type='recovery'; dp.recovery=true; dp.device=false; dp.deviceModes=[];
    dp.goal='Recovery + repair';
    return dp;
  }

  if(kind==='active'){
    /* Last night was already a strong-active night (a phase boundary put two shapes together).
       Skin gets the recovery night it is owed instead - never two in a row. */
    if(_prevActive){
      dp.type='recovery'; dp.recovery=true; dp.device=false; dp.deviceModes=[];
      dp.goal='Recovery + repair';
      return dp;
    }
    dp.type='active'; dp.device=false; dp.deviceModes=[];
    const pool=_GP_STRONG_ORDER.filter(function(k){ return avail&&avail[k]; });
    if(!pool.length){
      /* Scheduled for an active but the user owns nothing strong for this phase. Arm the
         exfoliant flag anyway so the existing "consider adding a BHA/AHA" note fires, and
         run the night gently - an honest gap, never a dead night. */
      dp.aha=true; dp.gentle=!!r.gentle;
      return dp;
    }
    const ord=shape._active.indexOf(wi);
    const w=Math.max(0,parseInt(_sw,10)||0);
    const key=pool[(((ord<0?0:ord)+w)%pool.length)];
    dp[key]=true;                              // exactly one strong active - the no-stacking guarantee
    dp.goal = key==='retinal' ? 'Retinal maintenance'
            : key==='peel'    ? 'Peeling gel exfoliation'
            : key==='bha'     ? 'Hydration + spot acne'
            : 'Leave-on BHA exfoliation';      // aha: renderPhase relabels with the real acid type
    return dp;
  }

  /* normal night - keep a template device night, otherwise a calm hydration night */
  dp.type=base.device?'device':'normal';
  dp.gentle=!!r.gentle;
  if(tmplWasActive) dp.goal=base.device?'PDRN device treatment':'Hydration + soothing';
  return dp;
}

/* A gentle treatment product that can carry a non-active night. Deliberately excludes
   anything that exfoliates or retinises - those are strong actives and belong to the ramp. */
function _gpIsGentleTreatment(p){
  if(!p) return false;
  if(hasRetinoid(p)||hasExfoliantAcid(p)||hasBenzoylPeroxide(p)) return false;
  if(typeof hasAzelaicAcid==='function'&&hasAzelaicAcid(p)) return true;
  const role=(typeof _funcRole==='function')?_funcRole(p):'general';
  if(role==='niacinamide'||role==='vitamin_c'||role==='peptide') return true;
  const tx=((p.ingredients||'')+' '+((p.activeIngredients||[]).join(' '))).toLowerCase();
  return /tranexamic|alpha.?arbutin|\barbutin\b|azelaic/.test(tx);
}
function _gpGentlePick(selected,a,dayIndex,weekIndex,exclude){
  if(!selected||!selected.length) return null;
  const ex=exclude||[];
  const pool=selected.filter(function(p){
    return _gpIsGentleTreatment(p)
      && ['serum','ampoule','essence'].indexOf(normalizedCategory(p))!==-1
      && ex.indexOf(p)===-1
      && (typeof isNightSuitableSerum!=='function'||isNightSuitableSerum(p));
  });
  if(!pool.length) return null;
  if(pool.length===1) return pool[0];
  const sc=pool.map(function(p){ return {p:p,s:scoreProductForUser(p,a)}; }).sort(function(x,y){ return y.s-x.s; });
  const top=sc[0].s, tier=sc.filter(function(x){ return x.s>=top-2; });
  return tier[(((dayIndex|0)+(weekIndex|0))%tier.length)].p;
}

/* Recovery nights swap the BASE layers to the gentlest owned products, so a recovery night
   genuinely looks different rather than just "the same night minus actives" (Bow 2026-08-12). */
function _gpGentleBase(cands,cur,dayIndex,weekIndex){
  if(!cands||!cands.length) return cur;
  const soft=cands.filter(function(p){
    if(!isBarrierSafeProduct(p)) return false;
    const role=(typeof _funcRole==='function')?_funcRole(p):'general';
    return (typeof hasCalmingIngredient==='function'&&hasCalmingIngredient(p))
        || role==='calming' || role==='barrier_lipid' || role==='deep_hydration';
  });
  if(!soft.length) return cur;                       // owns nothing gentler - keep the current pick
  if(soft.indexOf(cur)!==-1) return cur;             // already the gentle choice
  return soft[(((dayIndex|0)+(weekIndex|0))%soft.length)];
}

function planForDate(rd, targetDate){
  if(!rd) return null;
  // Normalise to local noon so a 'YYYY-MM-DD' string (UTC midnight) and a local Date resolve to
  // the SAME calendar day - otherwise weekday, week index and night type can disagree by one day.
  const d = (typeof _gpLocalNoon==='function' ? _gpLocalNoon(targetDate) : ((targetDate instanceof Date)?targetDate:new Date(targetDate)));
  if(!d || isNaN(d.getTime())) return null;
  const weekday   = _GP_WK[(d.getDay()+6)%7];               // JS Sun=0 → Mon-first
  const weekIndex = _gpWeekIndexForDate(rd, d.getTime());
  if(typeof _gpRecoveryWindow==='function' && _gpRecoveryWindow(rd, d)){
    return { date:d, weekday, weekIndex, phase:'rec', focus:'', dayPlan:{type:'recovery',goal:'Barrier reset',recovery:true,device:false}, nightType:'recovery' };
  }
  const pid       = _gpPhaseForDate(rd, d) || rd.activePhase || rd.startingPhase || 'p1';
  const focus     = pid==='p4' ? (rd.p4Focus||'aging') : (pid==='p3' ? (rd.p3Focus||'renew') : '');
  const plan      = (typeof DAY_PLANS!=='undefined')
    ? (DAY_PLANS[focus?pid+'_'+focus:pid] || DAY_PLANS[pid] || DAY_PLANS.p1)
    : null;
  // E-1: the calendar tile must show the night the RAMP plans for that date, not the looping
  // template. No resolved products here (headless) - the night KIND is all a tile needs.
  const dp = (typeof _gpNightPlan==='function' ? _gpNightPlan(rd,pid,weekday,weekIndex,plan,null,d) : null)
           || _gpBankDp(weekday) || (plan ? plan[weekday] : null);
  const nightType = dp
    ? (dp.recovery ? 'recovery'
      : (dp.retinal||dp.aha||dp.bha||dp.peel) ? 'active'
      : (dp.device ? 'device' : 'normal'))
    : null;
  return { date:d, weekday, weekIndex, phase:pid, focus, dayPlan:dp, nightType };
}

// ── D-2: projected phase timeline (headless "look-ahead" brain for the Calendar) ──
// Projects WHEN the user will move through phases, as ESTIMATES that re-plan on
// check-ins — the science behind the calendar's soft "~" transition dates. NOTHING
// renders from this yet (headless); it NEVER changes the user's real phase (that stays
// the existing suggest-not-auto graduation engine). It only produces a display timeline.
//
// Typical per-phase durations (weeks) grounded in SKINCARE_RESEARCH.md §9. These map to
// the CURRENT 4-phase engine (p1 Barrier, p2 Hydration, p3 Treatment, p4 Maintenance);
// when the 5-phase renumber lands with the calendar rebuild (D-3/D-4) the P3 Active-
// Introduction ramp slots in here as its own ~4-week stage — the code is list-driven,
// so it extends without change.
const PHASE_DURATION_WK = { p1:3, p2:3, pei:3, p3:10, p4:0 }; // p4 = maintenance = open-ended destination
// One known pin (phaseStartedAt) + the journey start (createdAt); future stacks forward.
function projectPhaseTimeline(rd){
  if(!rd) return null;
  const startMs = rd.createdAt ? _gpDayNum(new Date(rd.createdAt).getTime())*86400000 : null;
  const curStartRaw = rd.phaseStartedAt || rd.createdAt;
  const curStartMs = curStartRaw ? _gpDayNum(new Date(curStartRaw).getTime())*86400000 : startMs;
  if(curStartMs==null) return null;
  const numPhases = rd.phases || 4;
  const _baseJ = ['p1','p2','p3','p4'].slice(0, Math.max(1, Math.min(4, numPhases)));
  const journey = (numPhases>=3) ? ['p1','p2','pei'].concat(_baseJ.slice(2)) : _baseJ;
  const cur = rd.activePhase || rd.startingPhase || journey[0];
  let curIdx = journey.indexOf(cur); if(curIdx<0) curIdx=0;
  const startPid = rd.startingPhase || journey[0]; let startIdx = journey.indexOf(startPid); if(startIdx<0) startIdx=0;
  // ── check-in nudge: recent stress pushes the current phase's end LATER; a strong
  //    recent check-in can pull it a little earlier. Honest, gentle, suggest-not-auto. ──
  let nudgeWk = 0;
  const h = rd.wscHistory;
  const last = (h && h.length) ? h[h.length-1] : null;
  const lastMs = last && last.date ? new Date(last.date).getTime() : 0;
  const recent = lastMs && (Date.now()-lastMs) < 14*86400000; // within ~2 weeks
  if(rd.inRecoveryMode) nudgeWk = 2;
  else if(recent && typeof last.score==='number'){
    if(last.score >= 6) nudgeWk = 2;        // struggling → slide later
    else if(last.score <= 2) nudgeWk = -1;  // going great → maybe a touch sooner
  }
  const DAY=86400000, WK=7*DAY;
  const phases = [];
  // past phases (done) — back-stack estimates behind the known current start
  let backMs = curStartMs;
  for(let i=curIdx-1;i>=0;i--){
    const w = PHASE_DURATION_WK[journey[i]]||3;
    const end = backMs, start = backMs - w*WK; backMs = start;
    var _sk=(i<startIdx); phases.unshift({ phase:journey[i], status:_sk?'skipped':'done', startMs:_sk?null:start, endMs:_sk?null:end, weeks:w, estimated:true });
  }
  // current phase — start is KNOWN (phaseStartedAt); end is estimated (+nudge)
  const curW = PHASE_DURATION_WK[cur]||3;
  const curEnd = (cur===journey[journey.length-1]) ? null : (curStartMs + Math.max(1,(curW+nudgeWk))*WK);
  phases.push({ phase:cur, status:'current', startMs:curStartMs, endMs:curEnd, weeks:curW, estimated:false, endEstimated:curEnd!=null, nudgeWk });
  // future phases — stack forward from the current phase's projected end
  let fwd = curEnd;
  for(let i=curIdx+1;i<journey.length;i++){
    const w = PHASE_DURATION_WK[journey[i]]||3;
    const isLast = i===journey.length-1;
    const start = fwd;
    const end = (isLast || w===0) ? null : (start!=null ? start + w*WK : null);
    phases.push({ phase:journey[i], status:'upcoming', startMs:start, endMs:end, weeks:w, estimated:true });
    fwd = end;
  }
  const iso = ms => ms==null ? null : new Date(ms).toISOString().slice(0,10);
  return {
    anchorDate: iso(startMs), currentPhase: cur, nudgeWk,
    phases: phases.map(p => ({ ...p, startDate: iso(p.startMs), endDate: iso(p.endMs) }))
  };
}

function renderPhase(pid,selected,c1,c2,toner,essence,serum,moist,deviceGel,usesDevice,bha,retinal,aha,peel,isMature,isHighSens,activeClass,isOptional,eye,sleepingPack,answers,mistProd,selectedDay){
  // For p4, use the focus-specific day plan based on answers or _p4CurrentFocus
  const _p4Focus=(pid==='p4')?(answers&&answers._p4Focus)||'aging':'';
  const _p3Focus=(pid==='p3')?(answers&&answers._p3Focus)||'renew':'';
  const _planKey=pid==='p4'?('p4_'+_p4Focus):(pid==='p3'?('p3_'+_p3Focus):pid);
  const plan=DAY_PLANS[_planKey]||DAY_PLANS[pid]||DAY_PLANS.p1;
  const _rpA=answers||{};
  const _rpIsDry=(_rpA.skinTypes||[]).some(s=>s===t('o_dry'));
  const _rpDamagedBarrierRaw=_rpA.barrierCondition===t('o_slightly')||_rpA.barrierCondition===t('o_very_damaged')||(_rpA.skinTypes||[]).includes(t('o_barrier'));
  const _rpNeedsExtraOcclusion=_rpIsDry||_rpDamagedBarrierRaw;  // occlusion always tracks the raw barrier/dryness state
  // Live barrier signal from the Weekly Skin Check — the up-to-date read, vs the stale day-one assessment.
  // Threshold 5 on the 0-8 barrier scale: an all-middle weekly check (4) no longer means
  // "suppress everything", while a genuinely stressed week still does. Falls back to the old
  // raw-composite reading only for routines saved before the barrier score existed.
  const _liveBarrierStress=!!_rpA._inRecoveryMode
    || (_rpA._recentWscBarrier!=null ? (_rpA._recentWscBarrier>=5)
                                     : (_rpA._recentWscScore!=null&&_rpA._recentWscScore>=5));
  // ── Daily Skin Check (tonight-only) flags — recomputed each evening; never change phase/WSC. ──
  // _dscSuppress folds into the barrier-suppression flag below so tonight's actives are eased off
  // exactly like a barrier-recovery night (reusing the existing suppression path).
  const _dscT=_rpA._dscTonight||null;
  const _dscSuppress=!!(_dscT&&(_dscT.tonightState==='barrier'||_dscT.tonightState==='soften'));
  const _dscHydration=!!(_dscT&&_dscT.hydrationBoost);
  const _dscKeepLight=!!(_dscT&&_dscT.keepLight);
  const _dscWarn=!!(_dscT&&_dscT.warn);
  // Tonight-only banner explaining the DSC adjustment (kept honest + reassuring).
  const _dscBanner=(()=>{
    if(!_dscT)return '';
    let key=null,cls='rose';
    if(_dscT.tonightState==='barrier'){key='dsc_night_barrier';cls='amber';}
    else if(_dscT.tonightState==='soften'){key='dsc_night_soften';}
    else if(_dscT.keepLight){key='dsc_night_oily';}
    else if(_dscT.hydrationBoost){key='dsc_night_hydra';}
    if(!key)return '';
    return `<div class="info-box ${cls}" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">🌙 ${t(key)}</div></div>`;
  })();
  // Effective (phase-aware) damaged-barrier flag used by every treatment-suppression gate below.
  // P1 = still rebuilding → day-one assessment OR live weekly stress. P2+ = phase presumes a healed/stable
  // barrier, so trust the journey and suppress ONLY when the live weekly check currently says stressed.
  // DSC adds a tonight-only suppression on top, without touching phase or the weekly read.
  const _rpDamagedBarrier=((pid==='p1')?(_rpDamagedBarrierRaw||_liveBarrierStress):_liveBarrierStress)||_dscSuppress;
  const _rpIsSimple=_rpA.complexity===t('o_simple');
const _rpIsModerate=_rpA.complexity===t('o_moderate_r');
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  // E-1: the journey week this render is for. Normally the week baked in at build time, but
  // when the calendar is previewing another date we resolve the week index FOR THAT DATE, so
  // a future week previews its own plan instead of silently repeating this week's.
  const _rpWeekIdx=(function(){
    const baked=_rpA._dpWeek||0;
    if(!_rpA._selDate||!_rpA._dpAnchor||typeof _gpWeekIndexForDate!=='function')return baked;
    const ms=new Date(_rpA._selDate+'T12:00:00').getTime();
    if(!ms||isNaN(ms))return baked;
    return _gpWeekIndexForDate({phaseStartedAt:_rpA._dpAnchor},ms);
  })();
  // What the ramp is allowed to arm tonight. These are the phase-resolved actives the caller
  // already filtered through _getPhaseActives, so sub-path safety (PIE/melasma calm-only,
  // retinal-free Clarity, etc.) is inherited rather than re-derived.
  const _rpAvail={bha:bha,retinal:retinal,aha:aha,peel:peel};
  const _rpRd={inRecoveryMode:!!_rpA._inRecoveryMode,phaseStartedAt:_rpA._dpAnchor||null};
  // The date this panel represents: the calendar's selected date, else today. Used only to
  // resolve which Mon-Sun week the shape belongs to.
  const _rpDateISO=(function(){ if(_rpA._selDate)return _rpA._selDate;
    const n=new Date(); return n.getFullYear()+'-'+('0'+(n.getMonth()+1)).slice(-2)+'-'+('0'+n.getDate()).slice(-2); })();
  const phases={p1:{title:t('phase1_title'),desc:t('phase1_desc'),dur:t('phase1_dur'),cls:'p1'},p2:{title:t('phase2_title'),desc:t('phase2_desc'),dur:t('phase2_dur'),cls:'p2'},pei:{title:t('phaseei_title'),desc:t('phaseei_desc'),dur:t('phaseei_dur'),cls:'pei'},p3:{title:t('phase3_title'),desc:t('phase3_desc'),dur:t('phase3_dur'),cls:'p3'},p4:{title:t('phase4_title'),desc:t('phase4_desc'),dur:t('phase4_dur'),cls:'p4'}};
  const ph=phases[pid];
  const dayBtns=days.map(d=>{
    const dp=_gpNightPlan(_rpRd,pid,d,_rpWeekIdx,plan,_rpAvail,_rpDateISO)||_gpBankDp(d)||plan[d];let cls='day-btn';
    if(dp.recovery)cls+=' recovery';
    else if(dp.retinal||dp.aha)cls+=' active-night';
    else if(dp.device&&usesDevice)cls+=' device-day';
    return `<button class="${cls} ${d===(selectedDay||_gpTodayWd())?'active':''}" data-phase="${pid}" data-day="${d}" onclick="selectDay('${pid}','${d}',this)">${d}${dp.recovery?' 🌿':((dp.retinal||dp.aha)?' 🌙':(dp.device&&usesDevice&&!_rpDamagedBarrier?' 💡':''))}</button>`;
  }).join('');
  const dayPanels=[selectedDay||_gpTodayWd()].map(d=>{
    const dp=_gpNightPlan(_rpRd,pid,d,_rpWeekIdx,plan,_rpAvail,_rpDateISO)||_gpBankDp(d)||plan[d];
    const _dayIdx=days.indexOf(d);
    // Per-day rotation: read pre-computed toner/essence/serum for this day, fall back to fixed values.
    // E-1 fix D: if the calendar is previewing a DIFFERENT journey week than the one baked in at
    // build time, re-pick this night's base layers for that week (same pools, same safety tiers).
    const _phDayProds=(function(){
      const baked=(_rpA._dayProducts&&_rpA._dayProducts[pid]&&_rpA._dayProducts[pid][d])||{};
      const pools=_rpA._dpPools;
      if(!pools||_rpWeekIdx===(_rpA._dpWeek||0)||typeof selectBestForDay!=='function')return baked;
      const _pt=dp.recovery?'recovery':(dp.retinal||dp.aha)?'active':(dp.device&&usesDevice)?'device':(pid==='p1'?'barrier':'normal');
      const _t=selectBestForDay(pools.toner,_rpA,_dayIdx,_pt,'toner',{weekIndex:_rpWeekIdx});
      const _e=selectBestForDay(pools.essence,_rpA,_dayIdx,_pt,'essence',{alreadySelected:[_t].filter(Boolean),weekIndex:_rpWeekIdx});
      const _s=selectBestForDay(pools.serum,_rpA,_dayIdx,_pt,'serum',{alreadySelected:[_t,_e].filter(Boolean),weekIndex:_rpWeekIdx});
      return {toner:_t,essence:_e,serum:_s};
    })();
    let _effToner=_phDayProds.toner!==undefined?_phDayProds.toner:toner;
    let _effEssence=_phDayProds.essence!==undefined?_phDayProds.essence:essence;
    let _effSerum=_phDayProds.serum!==undefined?_phDayProds.serum:serum;
    // E-1: on a recovery night swap the BASE layers to the gentlest owned products, so a recovery
    // night genuinely reads as one rather than "the same night minus actives" (Bow 2026-08-12).
    // Falls back to the current pick when the user owns nothing gentler.
    // E-2 D: the moisturizer for THIS night (falls back to the routine's fixed pick).
    const dayMoist=(_phDayProds.moist!==undefined&&_phDayProds.moist)?_phDayProds.moist:moist;
    if(dp.recovery&&_rpA._dpPools&&typeof _gpGentleBase==='function'){
      _effToner  =_gpGentleBase(_rpA._dpPools.toner,  _effToner,  _dayIdx,_rpWeekIdx);
      _effEssence=_gpGentleBase(_rpA._dpPools.essence,_effEssence,_dayIdx,_rpWeekIdx);
      _effSerum  =_gpGentleBase(_rpA._dpPools.serum,  _effSerum,  _dayIdx,_rpWeekIdx);
    }
    const isRec=dp.recovery,isDev=dp.device&&usesDevice,isRet=dp.retinal&&retinal,isBHA=dp.bha&&bha,isPeel=dp.peel&&peel,isAHA=dp.aha&&aha;
    const _isRetinalSerum=retinal&&['serum','ampoule'].includes(normalizedCategory(retinal));
    const isBarrierPhase=pid==='p1';
    const isBarrierRecovery=isRec&&isBarrierPhase;
    // E-1 safety: retinal was the ONE strong active whose render guards never consulted
    // _rpDamagedBarrier - the leave-on exfoliant (_exfShow) and the physical peel (_peelShown)
    // both did. So a barrier-stressed or recovery night in Treatment/Maintenance still applied
    // a retinoid. Gate it exactly like the others, and explain the omission via the existing
    // "treatment paused" banner rather than dropping it silently.
    const _retOk=isRet&&!isBarrierRecovery&&!_dscSuppress&&!_rpDamagedBarrier;
    const c1IsBalm=c1&&(c1.subcategory==='cleansing balm'||c1.subcategory==='cleansing oil');
    const oilCleanser=c1IsBalm?c1:null;
    const waterCleanser=c2||(!c1IsBalm&&c1?c1:null);
    const cardType=isRec?'recovery':isRet||isAHA?'actives':isDev?'device':'normal';
    // avoidList is computed further down, after _peelShown/_deviceShown are known,
    // so the "avoid tonight" chips match what actually renders (no peel-shown + avoid-peel contradiction).
    // Day-safe product filtering — one active focus per night, no stacking
    // Phase 1 (Barrier Repair): ALL days use isBarrierSafeProduct — no exceptions
    // Gap 1d: guaranteed toner fallbacks so the toner step never silently disappears
    // when the rotated pick is ineligible for the night type. Pool prefers real toners.
    const _rpTonerPool=(()=>{const r=(selected||[]).filter(p=>normalizedCategory(p)==='toner');return r.length?r:(selected||[]).filter(p=>normalizedCategory(p)==='toner pad'&&!hasExfoliantAcid(p));})();
    const _rpBestToner=(arr)=>{if(!arr||!arr.length)return null;if(arr.length===1)return arr[0];return arr.map(p=>({p,s:scoreProductForUser(p,_rpA)})).sort((x,y)=>y.s-x.s)[0].p;};
    const _fallbackTonerSafe=_rpBestToner(_rpTonerPool.filter(isBarrierSafeProduct));
    const _fallbackTonerAcidFree=_rpBestToner(_rpTonerPool.filter(p=>!hasExfoliantAcid(p)));
    // Gap 1c: optional toner-pad (Step 5) — a non-exfoliating pad shown after the toner, never replacing it
    const _dayTonerPadCand=_rpBestToner((selected||[]).filter(p=>normalizedCategory(p)==='toner pad'&&!hasExfoliantAcid(p)&&isBarrierSafeProduct(p)));
    const dayToner=isRec
      ?(_effToner&&isBarrierSafeProduct(_effToner)?_effToner:(_fallbackTonerSafe||null))  // Recovery: barrier-safe toners only — no AHA/BHA/PHA/vitamin C
      :(isBarrierPhase||isRet||isAHA||isBHA||isPeel)
        ?(_effToner&&isBarrierSafeProduct(_effToner)?_effToner:(_fallbackTonerSafe||null))
        :(_effToner&&!hasExfoliantAcid(_effToner)?_effToner:(_fallbackTonerAcidFree||null));  // Normal nights: acid-free toners only
    let dayTonerPad=(_dayTonerPadCand&&_dayTonerPadCand!==dayToner&&!_rpIsSimple&&!isBarrierRecovery)?_dayTonerPadCand:null;
    // Gap 2: optional Sheet Mask (Step 9) — advanced routines only, gentle/normal/device nights, never daily on active nights
    const _daySheetMask=_rpBestToner((selected||[]).filter(p=>normalizedCategory(p)==='sheet mask'));
    let _showSheetMask=!!(_daySheetMask&&!_rpIsSimple&&!_rpIsModerate&&!isBarrierRecovery&&!isRet&&!isAHA&&!isBHA&&!isPeel);
    // Gap 3: optional Gel Cream (Step 10) — lightweight support layer, never the main moisturizer
    const _dayGelCream=_rpBestToner((selected||[]).filter(p=>normalizedCategory(p)==='gel cream'&&p!==dayMoist));
    let _showGelCream=!!(_dayGelCream&&!isBarrierRecovery&&(!_rpIsSimple||_dscHydration));
    const dayEssence=isRec
      ?(_effEssence&&isBarrierSafeProduct(_effEssence)?_effEssence:null)  // Recovery: barrier-safe essences only
      :(isBarrierPhase||isRet||isAHA||isBHA||isPeel)
        ?(_effEssence&&isBarrierSafeProduct(_effEssence)?_effEssence:null)
        :(_effEssence&&!isStrongActive(_effEssence)?_effEssence:null);
    // On barrier-phase nights: suppress ampoule-weight serums when paired with
    // a heavy occlusive moisturizer — prevents the "2 moisturizers" sensation.
    // Lightweight hydrating/calming serums are always allowed alongside a rich cream.
    const serumBlockedByHeavyMoist=isBarrierPhase&&isHeavyMoisturizer(dayMoist)&&isAmpouleWeightSerum(_effSerum);
    const daySerum=isRec
      ?(_effSerum&&isBarrierSafeProduct(_effSerum)&&hasCalmingIngredient(_effSerum)&&isNightSuitableSerum(_effSerum)&&!serumBlockedByHeavyMoist?_effSerum:null)  // Recovery: calming barrier-safe serums only (centella/ceramide/panthenol etc.)
      :(isBarrierPhase||isRet||isAHA||isBHA||isPeel)
        ?(_effSerum&&isBarrierSafeProduct(_effSerum)&&isNightSuitableSerum(_effSerum)&&!serumBlockedByHeavyMoist?_effSerum:null)
        :(_effSerum&&!isStrongActive(_effSerum)&&isNightSuitableSerum(_effSerum)?_effSerum:null);
    // Eye cream evening: barrier-safe on recovery/barrier days; no retinoid eye creams on retinal nights; no acid eye creams on AHA/BHA nights
    const _normalDayEye=eye&&!hasRetinoid(eye)?(isRec||isBarrierPhase)?(isBarrierSafeProduct(eye)?eye:null):(isAHA||isBHA)?(!hasExfoliantAcid(eye)?eye:null):isRet?null:eye:null;
    const _retinoidDayEye=eye&&hasRetinoid(eye)&&_retOk?eye:null;
    const dayEye=_normalDayEye;
    // E-1: GENTLE treatment slot. On nights the ramp did NOT arm with a strong active, a
    // non-acid concern-worker (niacinamide / azelaic / vitamin C / peptides / tranexamic)
    // carries the treatment layer. It never counts against the weekly active ramp, so a
    // gentle-only collection still gets a real, varied treatment step. Suppressed on
    // recovery nights, and narrowed to barrier-safe picks whenever the barrier is protected.
    // Is a STRONG active genuinely going to render tonight? (Spot BHA is deliberately still
    // allowed on a stressed barrier - it is targeted, not full-face.) If the barrier gate has
    // taken the night's active away, the night must degrade to a gentle treatment rather than
    // collapse into "same as every other night", which is what the flat template used to do.
    const _gpStrongTonight=(isBHA&&bha&&!isBarrierRecovery&&!_dscSuppress)
      ||((isAHA||isPeel||isRet)&&!isBarrierRecovery&&!_rpDamagedBarrier&&!_dscSuppress);
    const _gpGentleProd=(function(){
      if(isRec||isBarrierRecovery||_rpIsSimple)return null;
      if(!dp.gentle&&_gpStrongTonight)return null;
      if(typeof _gpGentlePick!=='function')return null;
      const p=_gpGentlePick(selected,_rpA,_dayIdx,_rpWeekIdx,[_effSerum,_effEssence].filter(Boolean));
      if(!p)return null;
      if((_rpDamagedBarrier||_dscSuppress)&&!isBarrierSafeProduct(p))return null;
      return p;
    })();
    // ── Rule 4: Moderate step-count cap — max 7 steps per night routine ─────────
    // Pre-compute optional step visibility for moderate users before building HTML.
    // Mandatory steps are counted first; optional slots (up to 7 total) are filled
    // in priority order: essence → eye. Serum/actives/device/moist are non-negotiable.
    let _showEssence=!!(dayEssence&&!isBarrierRecovery&&!_rpIsSimple);
    let _showEye=!!(dayEye&&!isBarrierRecovery&&!_rpIsSimple);
    // ── Mist placement logic ──────────────────────────────────────────────────
    // Mist is optional — hidden on all active/recovery nights, barrier recovery, and simple complexity
    const _mistOkNight=!!(mistProd&&!isRec&&!isBarrierRecovery&&((!isPeel&&!isAHA&&!isBHA&&!isRet&&!_rpIsSimple)||_dscHydration));
    const _mistSub=_mistOkNight?mistSubtype(mistProd):null;
    let _showMistStep=_mistOkNight;
    // Unified step budget. The old cap counted only SOME steps - toner pad, sheet mask, gel cream
    // and the sleeping pack bypassed it entirely - so a "Moderate (5-7)" routine routinely rendered
    // 8-9 steps and the user's own complexity choice was quietly ignored. Count every step that will
    // actually render, then drop optional layers from the bottom of the priority order until the
    // night fits. Cleansers, toner, the night's active, serum and moisturizer are never dropped.
    const _stepCap=_rpIsSimple?5:(_rpIsModerate?7:Infinity);
    if(_stepCap!==Infinity){
      let _mand=0;
      if(oilCleanser)_mand++;
      _mand++;                                                                      // water cleanser (or its reminder line)
      if(isPeel&&peel&&!isRet&&!isBarrierRecovery&&!_rpDamagedBarrier)_mand++;       // peeling gel
      if(dayToner)_mand++;
      if(isAHA&&aha&&!isBarrierRecovery&&!_rpDamagedBarrier)_mand++;                 // leave-on exfoliant
      if(daySerum)_mand++;
      if(_gpGentleProd)_mand++;                                                      // gentle treatment
      if(_retOk&&retinal)_mand++;
      if(_retinoidDayEye)_mand++;
      if(isBHA&&bha&&!isBarrierRecovery&&!_dscSuppress)_mand++;                      // spot BHA
      if(dayMoist&&!(sleepingPack&&!_rpNeedsExtraOcclusion))_mand++;
      if(sleepingPack&&!isBarrierRecovery&&!_dscKeepLight&&(!_rpIsSimple||_rpNeedsExtraOcclusion)&&(!_rpIsModerate||_rpNeedsExtraOcclusion))_mand++;
      let _left=_stepCap-_mand;
      const _take=(want)=>{ if(want&&_left>0){_left--;return true;} return false; };
      _showEssence =_take(_showEssence);      // prep/hydration layer - most valuable optional
      _showEye     =_take(_showEye);
      dayTonerPad  =_take(!!dayTonerPad)?dayTonerPad:null;
      _showGelCream=_take(_showGelCream);
      _showSheetMask=_take(_showSheetMask);
      _showMistStep=_take(_showMistStep);     // lowest priority - first to go
    } else if(!_rpIsModerate&&(_showEssence||_showEye||_showMistStep)){
      let _base=0;
      if(oilCleanser)_base++;
      _base++;
      if(isPeel&&peel&&!isRet&&!isBarrierRecovery&&!_rpDamagedBarrier)_base++;
      if(dayToner)_base++;
      if(daySerum)_base++;
      if(isAHA&&aha&&!isBarrierRecovery&&!_rpDamagedBarrier)_base++;
      if(isBHA&&bha&&!isBarrierRecovery&&!_dscSuppress)_base++;
      if(dayMoist&&!(sleepingPack&&!_rpNeedsExtraOcclusion))_base++;
      if(_retOk&&retinal)_base++;
      if(_retinoidDayEye)_base++;
      if(_gpGentleProd)_base++;                                                                    // E-1 gentle treatment
      const _slots=7-_base;
      const _usedOptional=(_showEssence?1:0)+(_showEye?1:0);
      _showMistStep=_showMistStep&&(_slots-_usedOptional)>=1;
    }
    const _showMistHydrating=_showMistStep&&(_mistSub==='hydrating'||_mistSub==='soothing'||_mistSub==='glow');
    const _showMistMilky=_showMistStep&&_mistSub==='milky';
    const _showMistBarrier=_showMistStep&&_mistSub==='barrier';
    // Setting mist: AM only — never shown in night routine
    // ── Device overlay compatibility ─────────────────────────────────────────────
    // Device modes are instruction overlays that attach to skincare products.
    // They do NOT receive step numbers and do NOT consume step slots.
    const _devModes=isDev?(dp.deviceModes||[]):[];
    // Booster Mode (orange): after toner or essence, blocked on actives/recovery nights
    const _boosterOk=_devModes.includes('booster')&&!isBarrierRecovery&&!isPeel&&!isRet&&!isAHA&&!isBHA;
    const _boosterTarget=_boosterOk?(dayToner&&!hasExfoliantAcid(dayToner)&&!hasBenzoylPeroxide(dayToner)?dayToner:(dayEssence&&!hasExfoliantAcid(dayEssence)?dayEssence:null)):null;
    const _showBooster=_boosterOk&&!!_boosterTarget;
    // Air Shot (neon blue): on dry skin before toner, blocked on recovery/damaged barrier/actives
    const _showAirShot=_devModes.includes('air')&&!isBarrierRecovery&&!isRec&&!_rpDamagedBarrier&&!isPeel&&!isRet&&!isAHA;
    // MC Mode (green): after PDRN gel or serum, blocked on recovery/damaged barrier/any exfoliant night
    const _mcOk=_devModes.includes('mc')&&!isBarrierRecovery&&!isRec&&!_rpDamagedBarrier&&!isPeel&&!isAHA&&!isBHA;
    const _mcTarget=_mcOk?(deviceGel||daySerum):null;
    const _showMC=_mcOk&&!!_mcTarget;
    // Derma Shot (red): after serum or moisturizer, blocked on recovery/peel/retinal/aha nights
    const _dermaOk=_devModes.includes('derma')&&!isBarrierRecovery&&!isRec&&!isPeel&&!isRet&&!isAHA;
    const _dermaTarget=_dermaOk?(daySerum||dayMoist):null;
    const _showDerma=_dermaOk&&!!_dermaTarget;
    // Honest badges — only badge a peel/device step that will actually render below.
    const _peelShown=isPeel&&peel&&!isRet&&!isBarrierRecovery&&!_rpDamagedBarrier;
    const _deviceShown=_showBooster||_showAirShot||_showMC||_showDerma;
    // A peel/device step was dropped specifically because the barrier is recovering → explain it.
    const _barrierPausedTreatment=(_rpDamagedBarrier||isBarrierRecovery)&&((isPeel&&!_peelShown)||(isDev&&!_deviceShown)||(isRet&&retinal&&!_retOk)||(isAHA&&aha));
    // Adaptive exfoliant night: this day is scheduled for a leave-on exfoliant, but the user owns none →
    // run it as a gentle hydration night and tell them what to add. (Generalizes to every aha-night / sub-path.)
    // Adaptive treatment nights — name the night by the active that actually renders; if the user owns none,
    // run gentle and say what to add. A matching acid CLEANSER counts as partial cover (acknowledged, not "missing").
    const _exfTypeLabel=(_p3Focus==='clarity')?'BHA':'AHA';
    const _exfActiveType=isAHA?_acidType(aha):null;
    // Format-aware exfoliant placement: route the night's chemical exfoliant to the step that matches
    // its PRODUCT FORMAT (toner/pad → toner zone with swipe; serum/ampoule/other → serum zone, leave-on).
    // Never a fixed late "leave on" slot. Safety: only when not recovery / barrier-suppressed.
    const _exfShow=isAHA&&!isBarrierRecovery&&!_rpDamagedBarrier;
    // Effective actives ACTUALLY applied tonight (mirror the step guards below) — feed THESE to the
    // load strip so DSC-suppressed / barrier-paused nights don't over-warn about actives the engine removed.
    const _effRet  = isRet && retinal && !isBarrierRecovery && !_dscSuppress;
    const _effAHA  = _exfShow;
    const _effBHA  = isBHA && bha && !isBarrierRecovery && !_dscSuppress;
    const _effPeel = _peelShown;
    const _effDev  = _deviceShown;
    const _exfCat=isAHA?normalizedCategory(aha):null;
    const _exfAtToner=_exfShow&&(_exfCat==='toner'||_exfCat==='toner pad');
    const _exfAtSerum=_exfShow&&!_exfAtToner;
    // The barrier-paused banner used to be a fixed "Peeling gel and device treatments are paused"
    // line, which fired on nights where what actually got removed was the exfoliant or the retinoid.
    // Name the real products so the message matches the routine in front of the user.
    const _barrierPausedMsg=(()=>{
      const names=[];
      if(isPeel&&peel&&!_peelShown) names.push(peel.name);
      if(isRet&&retinal&&!_retOk) names.push(retinal.name);
      if(isAHA&&aha&&!_exfShow) names.push(aha.name);
      if(isDev&&!_deviceShown) names.push(_mrrL('device treatments','\u0e17\u0e23\u0e35\u0e15\u0e40\u0e21\u0e19\u0e15\u0e4c\u0e14\u0e49\u0e27\u0e22\u0e40\u0e04\u0e23\u0e37\u0e48\u0e2d\u0e07'));
      if(!names.length) return t('barrier_paused_treatment');
      const list=names.length===1?names[0]:(names.slice(0,-1).join(', ')+' '+_mrrL('and','\u0e41\u0e25\u0e30')+' '+names[names.length-1]);
      return _mrrL('Paused tonight:','\u0e04\u0e37\u0e19\u0e19\u0e35\u0e49\u0e1e\u0e31\u0e01\u0e43\u0e0a\u0e49:')+' '+list+' '+_mrrL('- your barrier is still settling. They come back once your skin feels calm.','\u0e40\u0e1e\u0e23\u0e32\u0e30\u0e40\u0e01\u0e23\u0e32\u0e30\u0e1c\u0e34\u0e27\u0e22\u0e31\u0e07\u0e1f\u0e37\u0e49\u0e19\u0e15\u0e31\u0e27 \u0e08\u0e30\u0e01\u0e25\u0e31\u0e1a\u0e21\u0e32\u0e40\u0e21\u0e37\u0e48\u0e2d\u0e1c\u0e34\u0e27\u0e2a\u0e07\u0e1a\u0e14\u0e35');
    })();
    const _notSuppressed=!isBarrierRecovery&&!_rpDamagedBarrier;
    const _hasMatchingCleanser=(selected||[]).some(p=>/cleanser/.test(normalizedCategory(p)||'')&&_acidType(p)===_exfTypeLabel.toLowerCase());
    const _exfViaCleanser  = !!dp.aha && !isAHA && _notSuppressed && _hasMatchingCleanser;
    const _exfFullyMissing = !!dp.aha && !isAHA && _notSuppressed && !_hasMatchingCleanser;
    const _retMissing      = !!dp.retinal && !retinal && _notSuppressed;
    const _peelMissingNote = !!dp.peel && !peel && _notSuppressed;
    const _gentleGoal      = _exfFullyMissing || _retMissing || (!!dp.peel && !dp.device && !peel && _notSuppressed);
    const _exfGoalLabel    = _exfActiveType==='bha'?t('goal_bha_exf'):_exfActiveType==='aha'?t('goal_aha_exf'):_exfActiveType==='azelaic'?t('goal_azelaic_treat'):null;
    // Avoid-tonight chips — keyed to what actually renders (peel before device, using the *shown* flags).
    let avoidList=[];
    if(isRet)avoidList=[t('avoid_all_devices'),t('avoid_aha_toner'),t('avoid_bha_acne_gel'),t('avoid_peeling_gel')];
    else if(_peelShown)avoidList=[t('avoid_retinal_label'),t('avoid_aha_toner'),t('avoid_air_shot_label'),t('avoid_acne_gel_label')];
    else if(_deviceShown)avoidList=[t('avoid_retinal_label'),t('avoid_aha_label'),t('avoid_bha_acne_gel'),t('avoid_peeling_gel')];
    else if(isBHA)avoidList=[t('avoid_retinal_label'),t('avoid_aha_toner'),t('avoid_peeling_gel'),t('avoid_device_label')];
    else if(isAHA)avoidList=[t('avoid_retinal_label'),t('avoid_bha_acne_gel'),t('avoid_all_devices'),t('avoid_peeling_gel')];
    else if(isRec)avoidList=[t('avoid_all_actives'),t('avoid_all_device_modes')];
    else avoidList=[t('avoid_actives'),t('avoid_device_phase1')];
    // Precompute overlay note strings (avoids backtick nesting issues in the template)
    const _airNote='Pat skin completely dry after cleansing. Use Air Shot on dry clean skin before toner — 1–2 smooth passes across cheeks and forehead.'+(isHighSens||isMature?' Max 1 pass for sensitive/mature skin.':'');
    const _boosterNote=_boosterTarget?('Apply '+_boosterTarget.name+' to damp skin, then glide Booster Mode across face for deeper hydration absorption.'):'';
    const _mcNote=_mcTarget?('Apply '+(_mcTarget===deviceGel&&deviceGel?deviceGel.name:(_mcTarget?_mcTarget.name:'treatment'))+' to targeted areas, then use MC Mode on '+(isPeel||isBHA?'congested and textured areas.':'acne marks and spots.')):'';
    const _dermaNote=_dermaTarget?('After applying '+(_dermaTarget?_dermaTarget.name:'serum')+', use Derma Shot along jawline and cheeks with upward lifting motions.'):'';
    // Device overlay renderer — colored instructional callout, no step number
    const _devOvl=(label,color,note)=>`<div style="display:flex;align-items:flex-start;gap:9px;padding:7px 10px 7px 12px;margin:2px 0 5px 10px;border-left:3px solid ${color};border-radius:0 8px 8px 0;background:${color}1a"><span style="font-size:1em;flex-shrink:0;margin-top:1px">&#x1F4A1;</span><div style="flex:1"><div style="display:flex;align-items:center;gap:6px;margin-bottom:3px"><span style="font-size:.7em;font-weight:600;color:#999;text-transform:uppercase;letter-spacing:.04em">Medicube Booster Pro</span><span style="font-size:.7em;font-weight:700;color:#fff;background:${color};border-radius:20px;padding:2px 8px">${label}</span></div><div style="font-size:.78em;color:#666;line-height:1.4">${note}</div></div></div>`;
    // Debug trace (inspect via window._glowPhaseDebug in console)
    if(typeof window!=='undefined'){if(!window._glowPhaseDebug)window._glowPhaseDebug=[];window._glowPhaseDebug.push({phase:pid,day:d,modes:_devModes,air:{show:_showAirShot,blocked:!_showAirShot&&_devModes.includes('air')?{recovery:isBarrierRecovery,rec:isRec,damaged:_rpDamagedBarrier,peel:isPeel,ret:isRet,aha:isAHA}:null},booster:{show:_showBooster,target:_boosterTarget?_boosterTarget.name:null,blocked:!_showBooster&&_devModes.includes('booster')?{peel:isPeel,ret:isRet,aha:isAHA,bha:isBHA,noCompat:_boosterOk&&!_boosterTarget}:null},mc:{show:_showMC,target:_mcTarget?_mcTarget.name:null},derma:{show:_showDerma,target:_dermaTarget?_dermaTarget.name:null}});}
    let stepNum=0;
    const sn=(type='n')=>`<div class="rs-num ${type}">${++stepNum}</div>`;
    return `
      <div class="day-panel active" data-day="${d}">
        <div class="day-card">
          <div class="day-card-head ${cardType}">
            <div><div class="day-name">${tDayName(d)}</div><div class="day-goal">🎯 ${_barrierPausedTreatment?t('day_goal_barrier_paused'):(_gentleGoal?t('day_goal_gentle'):(_exfGoalLabel||tDayGoal(dp.goal)))}</div></div>
            <div class="day-badges">
              ${isRec?`<span class="dbadge recovery">${t('dbadge_recovery')}</span>`:''}
              ${_deviceShown?`<span class="dbadge device">${t('dbadge_device')}</span>`:''}
              ${isRet?`<span class="dbadge retinal">${t('dbadge_retinal')}</span>`:''}
              ${isBHA?`<span class="dbadge actives">${t('dbadge_bha')}</span>`:''}
              ${_peelShown?`<span class="dbadge actives">${t('dbadge_peel')}</span>`:''}
              ${isAHA?`<span class="dbadge actives">${_exfActiveType==='bha'?'BHA':_exfActiveType==='azelaic'?'Azelaic':'AHA'}</span>`:''}
            </div>
          </div>
          <div class="day-card-body">
            <div class="label-xs">${isRec?t('recovery_night_label'):(isRet||isAHA||isBHA||isPeel)?t('treatment_night_label'):t('night_routine')}</div>
            ${!isRec?renderLoadStrip(_effRet,_effAHA,_effBHA,_effPeel,_effDev,isHighSens,_rpDamagedBarrier):''}
            ${_dscBanner}
            ${_barrierPausedTreatment?`<div class="info-box amber" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">${_barrierPausedMsg}</div></div>`:''}
            ${_exfFullyMissing?`<div class="info-box amber" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">${tFmt('night_missing_exfoliant_body',{type:_exfTypeLabel})}</div></div>`:''}
            ${_exfViaCleanser?`<div class="info-box amber" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">${tFmt('night_acid_via_cleanser_body',{type:_exfTypeLabel})}</div></div>`:''}
            ${_retMissing?`<div class="info-box amber" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">${t('night_missing_retinal_body')}</div></div>`:''}
            ${_peelMissingNote?`<div class="info-box amber" style="margin:8px 0;display:flex;align-items:flex-start;gap:8px"><div style="font-size:.8rem;line-height:1.5">${t('night_missing_peel_body')}</div></div>`:''}
            ${oilCleanser?`<div class="routine-step ${isRec?'r-recovery':''}">${sn(isRec?'re':'n')}<div class="rs-emoji">${prodEmoji(oilCleanser)}</div><div class="rs-body"><div class="rs-brand">${oilCleanser.brand}</div><div class="rs-name">${oilCleanser.name}</div><div class="rs-note">${isRec?t('step_c1_recovery_note'):t('step_c1_note')}</div></div></div>`:''}
            ${waterCleanser?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(waterCleanser)}</div><div class="rs-body"><div class="rs-brand">${waterCleanser.brand}</div><div class="rs-name">${waterCleanser.name}</div><div class="rs-note">${t('step_c2_note')}</div></div></div>`:`<div class="routine-step">${sn('re')}<div class="rs-emoji">💧</div><div class="rs-body"><div class="rs-name">${t('step_cleanser_reminder')}</div><div class="rs-note">${t('step_cleanser_reminder_note')}</div></div></div>`}
            ${_showAirShot?_devOvl('Air Shot','#00C2FF',_airNote):''}
            ${isPeel&&peel&&!isRet&&!isBarrierRecovery&&!_rpDamagedBarrier?`<div class="routine-step r-active">${sn('ac')}<div class="rs-emoji">${prodEmoji(peel)}</div><div class="rs-body"><div class="rs-brand">${peel.brand}</div><div class="rs-name">${peel.name}</div><div class="rs-note">${t('step_peel_note')}</div></div></div>`:''}
            ${dayToner?`<div class="routine-step ${isRec?'r-recovery':''}">${sn(isRec?'re':'n')}<div class="rs-emoji">${prodEmoji(dayToner)}</div><div class="rs-body"><div class="rs-brand">${dayToner.brand}</div><div class="rs-name">${dayToner.name}</div><div class="rs-note">${normalizedCategory(dayToner)==='toner pad'?(isRec?t('step_toner_pad_recovery_note'):t('step_toner_pad_note')):(isRec?t('step_toner_recovery_note'):t('step_toner_note'))}</div></div></div>`:''}
            ${dayTonerPad?`<div class="routine-step ${isRec?'r-recovery':''}">${sn(isRec?'re':'n')}<div class="rs-emoji">${prodEmoji(dayTonerPad)}</div><div class="rs-body"><div class="rs-brand">${dayTonerPad.brand}</div><div class="rs-name">${dayTonerPad.name}</div><div class="rs-note">${isRec?t('step_toner_pad_recovery_note'):t('step_toner_pad_note')}</div></div></div>`:''}
            ${_exfAtToner?`<div class="routine-step r-active">${sn('ac')}<div class="rs-emoji">${prodEmoji(aha)}</div><div class="rs-body"><div class="rs-brand">${aha.brand}</div><div class="rs-name">${aha.name}</div><div class="rs-note">${t('step_exf_swipe_note')}</div></div></div>`:''}
            ${(!dayToner&&_effToner&&normalizedCategory(_effToner)==='toner pad'&&hasExfoliantAcid(_effToner)&&isRec)?`<div class="info-box amber" style="margin:4px 0 6px">${t('caution_exf_pad_skipped')}</div>`:''}
            ${_showBooster&&_boosterTarget===dayToner?_devOvl('Booster Mode','#FF8C00',_boosterNote):''}
            ${_showMistHydrating&&dayToner?`<div class="routine-step">${sn()}<div class="rs-emoji">💦</div><div class="rs-body"><div class="rs-brand">${mistProd.brand}</div><div class="rs-name">${mistProd.name}</div><div class="rs-note">Mist onto skin after toner — hold 15–20 cm away, 2 light passes.</div></div></div>`:''}
            ${_showEssence?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(dayEssence)}</div><div class="rs-body"><div class="rs-brand">${dayEssence.brand}</div><div class="rs-name">${dayEssence.name}</div></div></div>`:''}
            ${_showBooster&&_boosterTarget!==dayToner&&!!_boosterTarget?_devOvl('Booster Mode','#FF8C00',_boosterNote):''}
            ${daySerum?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(daySerum)}</div><div class="rs-body"><div class="rs-brand">${daySerum.brand}</div><div class="rs-name">${daySerum.name}</div></div></div>`:''}
            ${_exfAtSerum?`<div class="routine-step r-active">${sn('ac')}<div class="rs-emoji">${prodEmoji(aha)}</div><div class="rs-body"><div class="rs-brand">${aha.brand}</div><div class="rs-name">${aha.name}</div><div class="rs-note">${t('step_exf_serum_note')}</div></div></div>`:''}
            ${_gpGentleProd?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(_gpGentleProd)}</div><div class="rs-body"><div class="rs-brand">${_gpGentleProd.brand}</div><div class="rs-name">${_gpGentleProd.name}</div><div class="rs-note">${t('step_gentle_treat_note')}</div></div></div>`:''}
            ${_retOk&&retinal&&_isRetinalSerum?`<div class="routine-step r-retinal">${sn('rt')}<div class="rs-emoji">${prodEmoji(retinal)}</div><div class="rs-body"><div class="rs-brand">${retinal.brand}</div><div class="rs-name">${retinal.name}</div><div class="rs-note">${t('step_retinal_note')}</div></div></div>`:''}
            ${_showMC?_devOvl('MC Mode','#27AE60',_mcNote):''}
            ${_showDerma&&_dermaTarget===daySerum?_devOvl('Derma Shot','#E74C3C',_dermaNote):''}
            ${_showSheetMask?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(_daySheetMask)}</div><div class="rs-body"><div class="rs-brand">${_daySheetMask.brand}</div><div class="rs-name">${_daySheetMask.name}</div><div class="rs-note">${t('step_sheet_note')}</div></div></div>`:''}
            ${_showGelCream?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(_dayGelCream)}</div><div class="rs-body"><div class="rs-brand">${_dayGelCream.brand}</div><div class="rs-name">${_dayGelCream.name}</div><div class="rs-note">${t('step_gel_cream_note')}</div></div></div>`:''}
            ${_showMistMilky?`<div class="routine-step">${sn()}<div class="rs-emoji">💦</div><div class="rs-body"><div class="rs-brand">${mistProd.brand}</div><div class="rs-name">${mistProd.name}</div><div class="rs-note">Apply milky mist after serum to seal in actives before moisturizer.</div></div></div>`:''}
            ${_showMistBarrier?`<div class="routine-step">${sn()}<div class="rs-emoji">💦</div><div class="rs-body"><div class="rs-brand">${mistProd.brand}</div><div class="rs-name">${mistProd.name}</div><div class="rs-note">Barrier mist before moisturizer to add a hydrating, barrier-supporting layer.</div></div></div>`:''}
            ${_showEye?`<div class="routine-step">${sn()}<div class="rs-emoji">${prodEmoji(dayEye)}</div><div class="rs-body"><div class="rs-brand">${dayEye.brand}</div><div class="rs-name">${dayEye.name}</div><div class="rs-note">${t('step_eye_note')}</div></div></div>`:''}
            ${'' /* chemical exfoliant moved to format-aware position (toner/serum zone) above — no late leave-on slot */}
            ${isBHA&&bha&&!isBarrierRecovery&&!_dscSuppress?`<div class="routine-step r-active">${sn('ac')}<div class="rs-emoji">${prodEmoji(bha)}</div><div class="rs-body"><div class="rs-brand">${bha.brand}</div><div class="rs-name">${bha.name}</div><div class="rs-note">${t('step_bha_note')}</div></div></div>`:''}
            ${(dayMoist&&!(sleepingPack&&!_rpNeedsExtraOcclusion))?`<div class="routine-step ${isRec?'r-recovery':''}">${sn(isRec?'re':'n')}<div class="rs-emoji">${prodEmoji(dayMoist)}</div><div class="rs-body"><div class="rs-brand">${dayMoist.brand}</div><div class="rs-name">${dayMoist.name}</div>${_retOk&&retinal&&!_isRetinalSerum?`<div class="rs-note">${t('step_moisturizer_before_retinal_note')}</div>`:''}</div></div>`:''}
            ${_showDerma&&_dermaTarget===dayMoist?_devOvl('Derma Shot','#E74C3C',_dermaNote):''}
            ${_retOk&&retinal&&!_isRetinalSerum&&retinal!==_retinoidDayEye?`<div class="routine-step r-retinal">${sn('rt')}<div class="rs-emoji">${prodEmoji(retinal)}</div><div class="rs-body"><div class="rs-brand">${retinal.brand}</div><div class="rs-name">${retinal.name}</div><div class="rs-note">${t('step_retinal_note')}</div></div></div>`:''}
            ${_retinoidDayEye?`<div class="routine-step r-retinal">${sn('rt')}<div class="rs-emoji">${prodEmoji(_retinoidDayEye)}</div><div class="rs-body"><div class="rs-brand">${_retinoidDayEye.brand}</div><div class="rs-name">${_retinoidDayEye.name}</div><div class="rs-note">${t('step_eye_note')}</div></div></div>`:''}
            ${sleepingPack&&!isBarrierRecovery&&!_dscKeepLight&&(!_rpIsSimple||_rpNeedsExtraOcclusion)&&(!_rpIsModerate||_rpNeedsExtraOcclusion)?`<div class="routine-step">${sn()}<div class="rs-emoji">🌙</div><div class="rs-body"><div class="rs-brand">${sleepingPack.brand}</div><div class="rs-name">${sleepingPack.name}</div></div></div>`:''}
            <div class="avoid-box"><div class="avoid-title">${t('avoid_tonight')}</div><div class="avoid-chips">${avoidList.map(a=>`<span class="avoid-chip">${a}</span>`).join('')}</div></div>
            ${isRet?`<div class="skin-note"><div class="skin-note-title">${t('retinal_rule')}</div>${t('retinal_rule_body')}</div>`:''}
            ${isRec?`<div class="skin-note"><div class="skin-note-title">${t('recovery_note')}</div>${t('recovery_note_body')}</div>`:''}
            ${isMature&&isDev?`<div class="skin-note"><div class="skin-note-title">${t('mature_skin_note_label')}</div>${t('mature_skin_note_body')}</div>`:''}
          </div>
        </div>
      </div>`;
  }).join('');
  const _sbStrip=(pid==='p2'||pid==='p3'||pid==='p4')?`<div class="sb-strip" onclick="openStepBackSheet(this)"><div class="sb-ic">🌿</div><div class="sb-txt"><div class="sb-t">${_mrrL('Skin reacting?','ผิวกำลังตอบสนอง?')}</div><div class="sb-s">${_mrrL('Step back to a gentler phase — progress saved','ถอยกลับไปเฟสที่อ่อนโยนกว่า — ความก้าวหน้าถูกบันทึก')}</div></div><button class="sb-go" onclick="event.stopPropagation();openStepBackSheet(this)">${_mrrL('Step back','ถอยกลับ')} →</button></div>`:'';

  // Phase 4 focus tabs
  const _focusTabs=pid==='p4'?`<div class="p4focus-wrap">
    <div class="p4focus-label">${_mrrL('FOCUS','โฟกัส')}</div>
    <div class="p4focus-tabs gp2a-tabs">
      <button class="p4focus-tab gp2a-tab ${_p4Focus==='barrier'?'active':''}" onclick="switchP4Focus('barrier',this)"><span class="gp2a-name">${t('p4focus_barrier_label')}</span><span class="gp2a-desc">${t('p4focus_barrier_desc')}</span></button>
      <button class="p4focus-tab gp2a-tab ${_p4Focus==='glow'?'active':''}" onclick="switchP4Focus('glow',this)"><span class="gp2a-name">${t('p4focus_glow_label')}</span><span class="gp2a-desc">${t('p4focus_glow_desc')}</span></button>
      <button class="p4focus-tab gp2a-tab ${_p4Focus==='aging'?'active':''}" onclick="switchP4Focus('aging',this)"><span class="gp2a-name">${t('p4focus_aging_label')}</span><span class="gp2a-desc">${t('p4focus_aging_desc')}</span></button>
    </div>
    <div class="p4focus-note">${t('p4focus_switch_note')}</div>
  </div>`:'';

  // Phase 3 focus tabs (sub-paths) — reuse p4focus styling
  // Fragile barrier profile → warn (don't block) when on the retinal Renew path
  const _p3Fragile=(_rpA.barrierCondition===t('o_slightly')||_rpA.barrierCondition===t('o_very_damaged')||_rpA.sensitivity===t('o_high')||_rpA.redness===t('o_high')||(_rpA.skinTypes||[]).some(s=>s===t('o_barrier')||s===t('o_reactive')||s===t('o_rosacea')));
  const _2aU=_p3Unlocked(_rpA);
  const _2aAdded=_rpA._addedFocus||[];
  const _2aTab=function(f,name,desc){
    var active=(_p3Focus===f);
    var unlocked=_2aU[f]||active||(_2aAdded.indexOf(f)!==-1);
    var cls='p4focus-tab gp2a-tab'+(active?' active':'')+(unlocked?'':' locked');
    var oc=unlocked?("switchP3Focus('"+f+"',this)"):("gp2aUnlock('"+f+"',this)");
    var pill=active?('<span class="gp2a-badge">'+_mrrL('Active','กำลังใช้')+'</span>')
            :(unlocked?'':('<span class="gp2a-lock">🔒 '+_mrrL('Locked','ล็อก')+'</span>'));
    return '<button class="'+cls+'" data-focus="'+f+'" onclick="'+oc+'">'+pill
      +'<span class="gp2a-name">'+(active?'✦ ':'')+name+'</span>'
      +'<span class="gp2a-desc">'+desc+'</span></button>';
  };
  const _p3FocusTabs=pid==='p3'?`<div class="p4focus-wrap">
    <div class="p4focus-label">${_mrrL('FOCUS','โฟกัส')}</div>
    <button type="button" class="p4focus-changebtn" onclick="openTreatmentGuide(this)">✎ ${_mrrL('Change concern','เปลี่ยนปัญหาผิว')}</button>
    ${(_p3Focus==='renew'&&_p3Fragile)?`<div class="p4focus-warn">⚠ ${t('p3focus_retinal_warn_body')}</div>`:''}
  </div>`:'';

  // #3b-1 — Treatment-plan transparency note (p3 only, once per phase). Explains what 3a held back
  // for the active sub-type + suggests a missing ideal active. Skipped during recovery / live barrier
  // stress (that suppression is barrier-driven, not sub-type-driven — the recovery banner covers it).
  const _gpgNote=(()=>{
    // E-3: a gap is a SHELF-level fact, so this note now runs in every phase - it was p3-only,
    // which is why a user sitting in Ease-in or Maintenance never saw it at all. Still suppressed
    // during recovery / live barrier stress: telling her to buy an acid while the engine has just
    // paused her actives would contradict the routine right in front of her.
    if(_rpA._inRecoveryMode||_liveBarrierStress)return '';
    const focus=_p3Focus;
    const st=((_rpA._focusSubtype||{})[focus])||[];
    // `st` is the p3 sub-type list and _p3Focus is '' outside p3, so st is empty in every other
    // phase. It gates the HOLD-BACK rows only - returning early on it was why dropping the p3 gate
    // above still produced nothing on Ease-in / Maintenance. The gap rows derive their own
    // sub-types through _gpgSubtypes, so they must not be gated on it.
    const sel=selected||[];
    const _ingOf=(p)=>(((p.ingredients||'')+' '+((p.activeIngredients||[]).join(' '))).toLowerCase());
    const ownsRetinoid=sel.some(p=>hasRetinoid(p));
    const ownsAHA=sel.some(p=>hasExfoliantAcid(p)&&_acidType(p)==='aha');
    const owns={
      azelaic:sel.some(p=>hasAzelaicAcid(p)||_acidType(p)==='azelaic'),
      bha:sel.some(p=>_acidType(p)==='bha'||hasBHA(p)),
      niacinamide:sel.some(p=>/niacinamide/.test(_ingOf(p))),
      retinal:ownsRetinoid,
      vitc:sel.some(p=>hasStrongVitaminC(p)||/ascorb/.test(_ingOf(p))),
      tranexamic:sel.some(p=>/tranexamic/.test(_ingOf(p))),
      pha:sel.some(p=>hasPHA(p)),
      peptides:sel.some(p=>/peptide|matrixyl|palmitoyl|argireline|copper.?peptide/.test(_ingOf(p))),
      aha:ownsAHA
    };
    const ownsPeel=sel.some(p=>normalizedCategory(p)==='peeling gel');
    const _has=(k)=>st.indexOf(k)!==-1;
    // hold-back: owned actives that 3a suppressed for this sub-type
    let held=[];
    if(pid==='p3'&&focus==='tone'&&(_has('pie')||_has('melasma'))){
      if(ownsRetinoid&&!retinal)held.push(_mrrL('retinal','เรตินัล'));
      if(ownsAHA&&!(aha&&_acidType(aha)==='aha'))held.push('AHA');
      if(ownsPeel&&!peel)held.push(_mrrL('peel','พีลลิ่ง'));
    } else if(pid==='p3'&&focus==='clarity'&&_has('active')){
      if(ownsPeel&&!peel)held.push(_mrrL('peel','พีลลิ่ง'));
    }
    /* E-3 gap rows. Replaces the old hero-only "consider adding", which fired whenever the #1
       ranked active for a sub-type wasn't owned - even when #2 WAS owned and the concern was
       genuinely served (owning a BHA pad still produced "consider adding azelaic"). Now: any
       acceptable active in the prefer-list counts as covered, GPG_AVOID is respected, and a
       suggestion is only made when the library actually stocks an ethos-clean option. */
    var _e3Rd={focusSubtype:(_rpA._focusSubtype||{}),addedFocus:(_rpA._addedFocus||[]),answers:_rpA};
    var _e3=(typeof _gpConcernGaps==='function')?_gpConcernGaps(_e3Rd,sel):{gaps:[],spf:null};
    var _e3Rows='';
    (_e3.gaps||[]).slice(0,2).forEach(function(g){
      if(!g.suggest)return;
      _e3Rows+='<div class="gpg-note-row">\u2726 '+_gpGapLine(g)+'</div>';
    });
    if(_e3.spf&&_e3.spf.state==='none'&&_e3.spf.count>0)
      _e3Rows+='<div class="gpg-note-row">\u2600\ufe0f '+_gpSpfLine(_e3.spf.count)+'</div>';
    if(!held.length&&!_e3Rows)return '';
    let rows='';
    if(held.length){
      const what=held.join(', ');
      const body=(focus==='clarity')
        ? _mrrL('Pausing your '+what+' while breakouts settle — scrubbing can inflame active acne.','พักการใช้ '+what+' ระหว่างที่สิวยังอยู่ — การขัดถูอาจทำให้สิวอักเสบ')
        : _mrrL('Holding your '+what+' tonight — we calm first; strong acids '+(_has('melasma')?'can trigger rebound':'can prolong redness')+'.','พัก '+what+' คืนนี้ — เน้นปลอบผิวก่อน');
      rows+='<div class="gpg-note-row">🌿 '+body+'</div>';
    }
    rows+=_e3Rows;
    return '<div class="gpg-phase-note">'+rows+'</div>';
  })();

  /* G2: products the user OWNS that this phase can never schedule. Dropping them silently reads
     as the engine ignoring her products. The engine is usually RIGHT (a scrub during inflamed
     acne, a retinoid during barrier repair) - but it has to say so. Reports only; changes nothing. */
  const _gpUnusedHtml=(()=>{
    const sel=selected||[]; if(!sel.length) return '';
    const why=(kind)=>{
      if(pid==='p1') return _mrrL('Barrier Repair keeps strong actives off entirely.','\u0e0a\u0e48\u0e27\u0e07\u0e1f\u0e37\u0e49\u0e19\u0e1f\u0e39\u0e40\u0e01\u0e23\u0e32\u0e30\u0e1c\u0e34\u0e27\u0e07\u0e14\u0e2a\u0e32\u0e23\u0e2d\u0e2d\u0e01\u0e24\u0e17\u0e18\u0e34\u0e4c\u0e41\u0e23\u0e07\u0e17\u0e31\u0e49\u0e07\u0e2b\u0e21\u0e14');
      if(pid==='p2') return _mrrL('Hydration builds tolerance first - actives start next phase.','\u0e0a\u0e48\u0e27\u0e07\u0e40\u0e15\u0e34\u0e21\u0e19\u0e49\u0e33\u0e2a\u0e23\u0e49\u0e32\u0e07\u0e04\u0e27\u0e32\u0e21\u0e17\u0e19\u0e17\u0e32\u0e19\u0e01\u0e48\u0e2d\u0e19 \u0e41\u0e25\u0e49\u0e27\u0e04\u0e48\u0e2d\u0e22\u0e40\u0e23\u0e34\u0e48\u0e21\u0e2a\u0e32\u0e23\u0e2d\u0e2d\u0e01\u0e24\u0e17\u0e18\u0e34\u0e4c');
      if(pid==='pei') return _mrrL('Ease-in introduces ONE gentle active at a time.','\u0e0a\u0e48\u0e27\u0e07\u0e40\u0e23\u0e34\u0e48\u0e21\u0e1b\u0e23\u0e31\u0e1a \u0e43\u0e0a\u0e49\u0e2a\u0e32\u0e23\u0e2d\u0e2d\u0e01\u0e24\u0e17\u0e18\u0e34\u0e4c\u0e17\u0e35\u0e25\u0e30\u0e15\u0e31\u0e27\u0e2d\u0e22\u0e48\u0e32\u0e07\u0e2d\u0e48\u0e2d\u0e19\u0e42\u0e22\u0e19');
      if(pid==='p3'){
        const st=((_rpA._focusSubtype||{})[_p3Focus])||[];
        if(kind==='peel'&&st.indexOf('active')!==-1) return _mrrL('Scrubs stay off while breakouts are inflamed.','\u0e07\u0e14\u0e01\u0e32\u0e23\u0e02\u0e31\u0e14\u0e1c\u0e34\u0e27\u0e02\u0e13\u0e30\u0e17\u0e35\u0e48\u0e2a\u0e34\u0e27\u0e22\u0e31\u0e07\u0e2d\u0e31\u0e01\u0e40\u0e2a\u0e1a');
        if(_p3Focus==='clarity'&&kind==='retinal') return _mrrL('Your Clarity path is BHA-led and retinal-free.','\u0e40\u0e2a\u0e49\u0e19\u0e17\u0e32\u0e07 Clarity \u0e40\u0e19\u0e49\u0e19 BHA \u0e41\u0e25\u0e30\u0e44\u0e21\u0e48\u0e43\u0e0a\u0e49\u0e40\u0e23\u0e15\u0e34\u0e19\u0e31\u0e25');
        if(_p3Focus==='tone'&&(st.indexOf('pie')!==-1||st.indexOf('melasma')!==-1)) return _mrrL('Calming first - strong acids can set this type back.','\u0e40\u0e19\u0e49\u0e19\u0e1b\u0e25\u0e2d\u0e1a\u0e1c\u0e34\u0e27\u0e01\u0e48\u0e2d\u0e19 \u0e01\u0e23\u0e14\u0e41\u0e23\u0e07\u0e2d\u0e32\u0e08\u0e17\u0e33\u0e43\u0e2b\u0e49\u0e41\u0e22\u0e48\u0e25\u0e07');
        return _mrrL('Not part of your current treatment focus.','\u0e44\u0e21\u0e48\u0e2d\u0e22\u0e39\u0e48\u0e43\u0e19\u0e42\u0e1f\u0e01\u0e31\u0e2a\u0e01\u0e32\u0e23\u0e23\u0e31\u0e01\u0e29\u0e32\u0e1b\u0e31\u0e08\u0e08\u0e38\u0e1a\u0e31\u0e19');
      }
      if(pid==='p4'){
        if((_p4Focus||'')==='barrier') return _mrrL('Your Maintenance focus is Barrier, which keeps strong actives off.','\u0e42\u0e1f\u0e01\u0e31\u0e2a Maintenance \u0e04\u0e37\u0e2d\u0e40\u0e01\u0e23\u0e32\u0e30\u0e1c\u0e34\u0e27 \u0e08\u0e36\u0e07\u0e07\u0e14\u0e2a\u0e32\u0e23\u0e2d\u0e2d\u0e01\u0e24\u0e17\u0e18\u0e34\u0e4c\u0e41\u0e23\u0e07');
        return _mrrL('Not part of your current maintenance focus.','\u0e44\u0e21\u0e48\u0e2d\u0e22\u0e39\u0e48\u0e43\u0e19\u0e42\u0e1f\u0e01\u0e31\u0e2a\u0e01\u0e32\u0e23\u0e14\u0e39\u0e41\u0e25\u0e15\u0e48\u0e2d\u0e40\u0e19\u0e37\u0e48\u0e2d\u0e07\u0e1b\u0e31\u0e08\u0e08\u0e38\u0e1a\u0e31\u0e19');
      }
      return _mrrL('Not scheduled in this phase.','\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e16\u0e39\u0e01\u0e08\u0e31\u0e14\u0e25\u0e07\u0e43\u0e19\u0e40\u0e1f\u0e2a\u0e19\u0e35\u0e49');
    };
    const rows=[];
    const add=(p,kind)=>{ if(p) rows.push('<div class="gpg-note-row">\u{1F4A4} <strong>'+p.name+'</strong> \u2014 '+why(kind)+'</div>'); };
    const ownedPeel=sel.filter(p=>normalizedCategory(p)==='peeling gel')[0];
    if(ownedPeel&&!peel) add(ownedPeel,'peel');
    const ownedRet=sel.filter(p=>hasRetinoid(p))[0];
    if(ownedRet&&!retinal) add(ownedRet,'retinal');
    const ownedSpot=sel.filter(p=>p.subcategory==='spot treatment')[0];
    if(ownedSpot&&!bha) add(ownedSpot,'bha');
    const ownedExf=sel.filter(p=>hasExfoliantAcid(p)&&p.subcategory!=='spot treatment'
      &&!/cleanser/.test(normalizedCategory(p)||'')&&normalizedCategory(p)!=='peeling gel')[0];
    if(ownedExf&&!aha) add(ownedExf,'aha');
    if(!rows.length) return '';
    return '<div class="gpg-phase-note"><div class="gpg-note-row" style="font-weight:600">'+_mrrL('Owned, but not used in this phase','\u0e04\u0e38\u0e13\u0e21\u0e35\u0e2d\u0e22\u0e39\u0e48 \u0e41\u0e15\u0e48\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e44\u0e14\u0e49\u0e43\u0e0a\u0e49\u0e43\u0e19\u0e40\u0e1f\u0e2a\u0e19\u0e35\u0e49')+'</div>'+rows.join('')+'</div>';
  })();

  return `<div class="phase-panel ${activeClass}" id="rp-${pid}" data-pid="${pid}">${_focusTabs}${_p3FocusTabs}<div class="gpg-plan-wrap gpg-plan-allphase"><button type="button" class="gpg-plan-btn" onclick="openTreatmentGuide(this)">✦ ${_mrrL('View my plan','ดูแผนของฉัน')}</button></div><div class="phase-hero-box ${ph.cls}"><div class="ph-tag">${tFmt('result_phase_label',{n:_phDisp(pid)})}</div><div class="ph-title">${ph.title}</div><div class="ph-desc">${ph.desc}</div><div class="ph-duration">${ph.dur}</div><div class="gp-cal-mount"></div></div>${_gpgNote}${_gpUnusedHtml}${_sbStrip}${isOptional?`<div class="info-box amber" style="margin:10px 0 8px;display:flex;align-items:flex-start;gap:8px"><span style="font-size:1.1em;flex-shrink:0">💚</span><div><strong>${t('phase1_optional_badge')}</strong> — ${t('phase1_optional_note')}</div></div>`:''}<div class="day-nav-wrap"><div class="day-nav" id="dn-${pid}">${dayBtns}</div></div><div class="day-content-area">${dayPanels}</div></div>`;
}

/* Render a single day-panel HTML string by delegating to renderPhase with
   selectedDay set, then extracting the .day-content-area inner content.
   Used by selectDay() to replace only the day panel without re-rendering the
   full phase header and day navigation. */
function _renderDayPanelHtml(d,pid,c1,c2,toner,essence,serum,moist,deviceGel,usesDevice,bha,retinal,aha,peel,isMature,isHighSens,eye,sleepingPack,answers,mistProd,selected){
  const tmp=document.createElement('div');
  // E-1 fix C: `selected` used to be hard-coded null here. Every pool-derived slot inside
  // renderPhase (toner fallbacks, toner pad, sheet mask, gel cream, acid-cleanser check)
  // silently emptied whenever a day was switched, which the calendar does on every tap.
  tmp.innerHTML=renderPhase(pid,selected||null,c1,c2,toner,essence,serum,moist,deviceGel,usesDevice,bha,retinal,aha,peel,isMature,isHighSens,'active',false,eye,sleepingPack,answers,mistProd,d);
  const area=tmp.querySelector('.day-content-area');
  return area?area.innerHTML:'';
}

/* ═══ DAY INTERACTION ═══ */
// Day buttons use inline onclick="selectDay(pid,day,this)" defined in renderPhase().
// The inline handler passes `this` so selectDay can scope to the enclosing .phase-panel
// and avoid touching elements in other (hidden) pages that share the same IDs.
// Event delegation is intentionally NOT used: attaching a delegated handler on
// #builder-content / #myroutine-content caused selectDay to fire twice per click
// (once from the inline onclick, once from delegation) producing a visible flash
// as active classes were stripped and re-applied.
function attachDayInteractions(){
  setTimeout(function(){
    if(typeof enhanceRoutineSteps==='function') enhanceRoutineSteps();
    if(typeof restorePhaseState==='function') restorePhaseState();
    if(typeof renderJourneyStrip==='function') renderJourneyStrip();
    if(typeof updatePhaseCardWSCStatus==='function') updatePhaseCardWSCStatus();
    if(typeof renderPhaseShiftSuggestion==='function') renderPhaseShiftSuggestion(); if(typeof _recRestoreActive==='function') _recRestoreActive(); if(typeof _recJourneyOverlay==='function') _recJourneyOverlay();
    if(typeof checkAndShowWscBanner==='function') checkAndShowWscBanner();
    if(typeof renderCheckinCards==='function') renderCheckinCards();
    // Daily check-in no longer auto-pops on entering My Routine (Bow 2026-07-03) —
    // it opens only when the user taps "Log it" (the .gp-checkin-card / .gp-checkin-btn → openDscSheet).
    if(typeof _injectPhaseSubStateBadge==='function'){
      document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(function(card){
        const cardId=card.dataset.cardId;
        if(!cardId||cardId==='gc-draft')return;
        const routineId=cardId.replace('gc-','');
        const r=getSavedRoutines().find(function(x){return x.id===routineId;});
        if(r)_injectPhaseSubStateBadge(card,r.activePhase||'p1');
      });
    }
    if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();
  },0);
}
function dayClickHandler(e){
  const btn=e.target.closest('.day-btn[data-phase][data-day]');
  if(!btn)return;
  selectDay(btn.dataset.phase,btn.dataset.day,btn);
}
function selectDay(pid,day,btn){
  const card=btn?btn.closest('.builder-card,.qv-card'):null;
  if(!card)return;
  const cardId=card.dataset.cardId;
  // Update day nav buttons within the currently rendered phase panel
  const phasePanel=card.querySelector('.phase-panel');
  if(phasePanel){
    phasePanel.querySelectorAll('.day-nav .day-btn').forEach(b=>b.classList.remove('active'));
  }
  if(btn)btn.classList.add('active');
  const data=window._glowPhaseData&&window._glowPhaseData[cardId];
  if(!data)return;
  const pa=_getPhaseActives(data,pid);
  // Replace only the day-content-area — phase header and day nav stay intact.
  // E-1 fix D: carry the calendar's selected DATE into the render so the journey week index
  // is computed for THAT date, not always for today. Without this, previewing a future week
  // re-rendered with this week's rotation, so the calendar quietly showed the wrong products.
  const _selIso=(card&&card.dataset.gpSelIso)||null;
  const _ansForDay=_selIso?Object.assign({},data._answersWithDayProducts,{_selDate:_selIso}):data._answersWithDayProducts;
  const dayContent=card.querySelector('.day-content-area');
  if(!dayContent)return;
  dayContent.innerHTML=_renderDayPanelHtml(
    day,pid,data.c1,data.c2,data.toner,data.essence,data.nightSerum,data.moist,
    data.deviceGel,data.usesDevice,pa.bha,pa.retinal,pa.aha,pa.peel,
    data.isMature,data.isHighSens,data.eye,data.sleepingPack,_ansForDay,data.mistProd,data.selected
  );
  // Persist selected day so phase switches can restore the user's position
  data.selectedDay=day;
  // Re-apply amount guides and wait chips to newly rendered steps, then reflow into sidebar+detail
  setTimeout(function(){
    enhanceRoutineSteps();
    if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();
    // If this phase is locked, the steps card was just rebuilt (height may change) —
    // realign the lock overlay so it keeps covering only the card.
    if(typeof _mrrPositionLock==='function' && card.querySelector('.mrr-steps-wrap.locked')){
      requestAnimationFrame(function(){ _mrrPositionLock(card); });
    }
  },0);
}
function makeStep(type,num,emoji,brand,name,note){
  const colors={n:'linear-gradient(135deg,#c9897a,#a86b5e)',re:'linear-gradient(135deg,#8aaa92,#5a7f64)',dv:'linear-gradient(135deg,#7898c0,#5a7898)',ac:'linear-gradient(135deg,#9878c0,#7a60a8)',rt:'linear-gradient(135deg,#c8a040,#a07820)'};
  return `<div class="routine-step${type!=='n'?' r-'+{re:'recovery',dv:'device',ac:'active',rt:'retinal'}[type]:''}"><div class="rs-num ${type}" style="background:${colors[type]||colors.n};color:white">${num}</div><div class="rs-emoji">${emoji}</div><div class="rs-body">${brand?`<div class="rs-brand">${brand}</div>`:''}<div class="rs-name">${name}</div>${note?`<div class="rs-note">${note}</div>`:''}</div></div>`;
}

/* ═══ ANALYSIS + CONFLICT ═══ */

/* Can this product actually be MOVED around the week? (2026-07-20)
   Only used for fix advice — never for detection, which stays as-is.

   Found while testing Stage 3: the fix lines were naming products that can't be
   rescheduled, producing instructions that were confidently wrong —
     · "use Dr. Althea Aqua Marine Watery Cream in your morning routine"
       …it's a MOISTURIZER that happens to list vitamin C. You use moisturiser
       twice a day; you can't move it to AM.
     · "use CeraVe Renewing SA Cleanser and your retinal on alternate evenings"
       …it's a rinse-off CLEANSER. You cleanse every night, and rinse-off BHA has
       minimal contact time anyway.
   The conflicts themselves are still worth flagging — a BHA cleanser alongside
   retinal is real information. It's only the "move this to Tuesday" instruction
   that doesn't apply. So detection is untouched and only the advice is filtered. */
function _confSchedulable(p){
  const c=normalizedCategory ? (normalizedCategory(p)||p.category||'') : (p.category||'');
  // Rinse-off (no meaningful dwell time) or fixed-slot (used every AM and/or PM).
  return !/cleanser|sunscreen|moisturizer|mist/i.test(c);
}
function detectConflicts(selected){
  const withAI=(ai)=>selected.filter(p=>(p.activeIngredients||[]).includes(ai));
  const dedupe=(...arrs)=>[...new Set(arrs.flat())];
  // Retinoid detection: retinal OR retinol OR tretinoin OR adapalene
  const retinalPs=dedupe(withAI('retinal'),selected.filter(p=>p.ingredients&&p.ingredients.toLowerCase().includes('retinal')));
  const retinolPs=dedupe(withAI('retinol'),selected.filter(p=>p.ingredients&&/\bretinol\b/.test((p.ingredients||'').toLowerCase())));
  const anyRetinoidPs=dedupe(retinalPs,retinolPs,selected.filter(p=>hasRetinoid(p)));
  // Exfoliant detection
  const glycolicPs=dedupe(withAI('aha'),selected.filter(p=>p.ingredients&&p.ingredients.toLowerCase().includes('glycolic acid')));
  const anyAcidPs=selected.filter(p=>hasExfoliantAcid(p));
  const bhaPs=selected.filter(p=>p.subcategory==='spot treatment'||(p.ingredients&&p.ingredients.toLowerCase().includes('salicylic acid')));
  const peelPs=selected.filter(p=>(p.category==='exfoliant'&&p.subcategory!=='chemical exfoliant')||normalizedCategory(p)==='peeling gel');
  // Other actives
  const bpPs=selected.filter(p=>hasBenzoylPeroxide(p));
  const strongVCPs=selected.filter(p=>hasStrongVitaminC(p));
  const cuPeptidePs=selected.filter(p=>hasDosedCopperPeptide(p));
  // Count retinoids and exfoliants to detect stacking
  const retinoidCountPs=selected.filter(p=>hasRetinoid(p));
  const exfoliantCountPs=selected.filter(p=>hasExfoliantAcid(p));

  const conflicts=[];
  // Each conflict now carries `type` (danger/warn, used for the new severity
  // summary + card styling) and `products` (which of the user's selected
  // items actually triggered it, for the new attribution line). `combo` and
  // `reasonKey` are unchanged so the My Routine Safety-tab consumer (which
  // reads only those two fields) keeps working without modification.
  const prodNames=(arr)=>{const seen=new Set();const out=[];arr.forEach(p=>{const n=`${p.brand} ${p.name}`;if(!seen.has(n)){seen.add(n);out.push(n);}});return out;};
  /* `fix` (2026-07-20) — every rule now declares HOW to resolve itself, not just
     that it's a problem. Six of the twelve reason strings previously said only
     "never same night" with no positive instruction.

     Shapes and their grounding in Research/SKINCARE_RESEARCH.md §"What can share a
     night vs. must alternate":
       alternate — exfoliating acid + retinal, azelaic + BHA → separate evenings
       ampm      — vitamin C + acids, vitamin C + retinoid → pH clash, so AM vs PM
                   (order matters: vit C AM, acid/retinoid PM)
       pickone   — two of the same class; conservative "use one", no schedule invented
       reduce    — too many actives in one night
       swap      — fragrance / essential oils: not a scheduling problem at all
     Product names are resolved here, where each side of the conflict is still
     known separately — by the time results render, that pairing is lost. */
  /* Names for fix advice only — filtered to products that can actually be moved
     (see _confSchedulable). Returns [] if none qualify, which makes _confFixLine
     fall back to generic wording rather than naming an unmovable product. */
  const fixNames=(arr)=>prodNames((arr||[]).filter(_confSchedulable));
  /* `flags` (§B-2, 2026-09-20) names the two SCHEDULE active-classes a rule maps onto,
     for the five pairs _confRoutineSchedule() already tracks per night. Only those five
     get it: vitamin C, benzoyl peroxide and copper peptides are not night flags, so no
     honest claim can be made about how the schedule separates them. `productIds` rides
     along so the reassurance line can check the products are actually in the routine
     before saying anything about it. `combo` and `reasonKey` stay untouched — the My
     Routine Safety tab reads only those two. */
  const push=(combo,reasonKey,type,prods,fix,flags)=>conflicts.push({combo,reasonKey,type,products:prodNames(prods),productIds:(prods||[]).map(p=>p.id),fix:fix||null,flags:flags||null});

  // Original rules
  if(retinalPs.length&&glycolicPs.length)push('Retinal + Glycolic Acid','conf_reason_retinal_aha','danger',dedupe(retinalPs,glycolicPs),{shape:'alternate',a:fixNames(retinalPs),b:fixNames(glycolicPs)},['retinal','aha']);
  if(retinalPs.length&&bhaPs.length)push('Retinal + Salicylic Acid (BHA)','conf_reason_retinal_bha','danger',dedupe(retinalPs,bhaPs),{shape:'alternate',a:fixNames(retinalPs),b:fixNames(bhaPs)},['retinal','bha']);
  if(retinalPs.length&&peelPs.length)push('Retinal + Physical Peeling Gel','conf_reason_retinal_peel','danger',dedupe(retinalPs,peelPs),{shape:'alternate',a:fixNames(retinalPs),b:fixNames(peelPs)},['retinal','peel']);
  if(glycolicPs.length&&peelPs.length)push('AHA + Peeling Gel','conf_reason_aha_peel','danger',dedupe(glycolicPs,peelPs),{shape:'alternate',a:fixNames(glycolicPs),b:fixNames(peelPs)},['aha','peel']);
  if(glycolicPs.length&&bhaPs.length)push('AHA + BHA','conf_reason_aha_bha','warn',dedupe(glycolicPs,bhaPs),{shape:'alternate',a:fixNames(glycolicPs),b:fixNames(bhaPs)},['aha','bha']);
  // Extended rules
  if(retinolPs.length&&anyAcidPs.length&&!retinalPs.length)push('Retinol + Exfoliating Acid','conf_reason_retinol_acid','danger',dedupe(retinolPs,anyAcidPs),{shape:'alternate',a:fixNames(retinolPs),b:fixNames(anyAcidPs)});
  if(bpPs.length&&anyRetinoidPs.length)push('Benzoyl Peroxide + Retinoid','conf_reason_bp_retinoid','danger',dedupe(bpPs,anyRetinoidPs),{shape:'alternate',a:fixNames(bpPs),b:fixNames(anyRetinoidPs)});
  // AM/PM shapes: order is meaningful — vitamin C goes in the morning, the thing
  // that clashes with its pH goes at night (research §"Keep in separate routines").
  if(bpPs.length&&strongVCPs.length)push('Benzoyl Peroxide + Vitamin C (L-Ascorbic Acid)','conf_reason_bp_vitc','warn',dedupe(bpPs,strongVCPs),{shape:'ampm',am:fixNames(strongVCPs),pm:fixNames(bpPs)});
  if(retinoidCountPs.length>1)push('Multiple Retinoids','conf_reason_multi_retinoid','danger',retinoidCountPs,{shape:'pickone',a:fixNames(retinoidCountPs)});
  if(exfoliantCountPs.length>1)push('Multiple Exfoliating Acids','conf_reason_multi_acid','danger',exfoliantCountPs,{shape:'pickone',a:fixNames(exfoliantCountPs)});
  if(strongVCPs.length&&anyAcidPs.length)push('Strong Vitamin C + Exfoliating Acid','conf_reason_vitc_acid','warn',dedupe(strongVCPs,anyAcidPs),{shape:'ampm',am:fixNames(strongVCPs),pm:fixNames(anyAcidPs)});
  // NEW (2026-07-20) — grounded in Research/Ingredients/A03-Vitamin-C.md's L-Ascorbic
  // Acid card: "if reactive, don't stack same-time with retinoids... space them out."
  // A conditional caution (warn), not a hard block like retinal+AHA — matches the
  // actual evidence strength rather than inventing a stricter rule than it supports.
  if(strongVCPs.length&&anyRetinoidPs.length)push('Strong Vitamin C + Retinoid','conf_reason_vitc_retinoid','warn',dedupe(strongVCPs,anyRetinoidPs),{shape:'ampm',am:fixNames(strongVCPs),pm:fixNames(anyRetinoidPs)});
  // NEW (§B-1, 2026-09-20) — copper peptides. The mechanism is pH/stability, not
  // cumulative irritation, so the fix is AM/PM separation rather than alternating
  // nights, and the severity is `warn`: stacking these wastes the copper peptide,
  // it does not hurt the skin. Split into two rules so each fix line can put the
  // partner where it actually belongs (vitamin C in the AM, acids in the PM).
  // Branch, don't emit both: with a vitamin C AND an acid in the routine, the two
  // AM/PM cards would tell the user to put the same copper peptide in the morning
  // (away from the acid) and at night (away from the vitamin C) — advice that
  // can't be followed is the same class of failure as a conflict that isn't real.
  // Vitamin C owns the AM and acids own the PM, so copper has no clean slot: the
  // honest fix there is to alternate it onto its own evening.
  if(cuPeptidePs.length&&strongVCPs.length&&anyAcidPs.length){
    push('Copper Peptides + Vitamin C & Exfoliating Acid','conf_reason_copper_both','warn',dedupe(cuPeptidePs,strongVCPs,anyAcidPs),{shape:'alternate',a:fixNames(cuPeptidePs),b:fixNames(anyAcidPs)});
  }else{
    if(cuPeptidePs.length&&strongVCPs.length)push('Copper Peptides + Vitamin C (L-Ascorbic Acid)','conf_reason_copper_vitc','warn',dedupe(cuPeptidePs,strongVCPs),{shape:'ampm',am:fixNames(strongVCPs),pm:fixNames(cuPeptidePs)});
    if(cuPeptidePs.length&&anyAcidPs.length)push('Copper Peptides + Exfoliating Acid','conf_reason_copper_acid','warn',dedupe(cuPeptidePs,anyAcidPs),{shape:'ampm',am:fixNames(cuPeptidePs),pm:fixNames(anyAcidPs)});
  }

  return conflicts;
}
function analyzeRoutine(selected,answers){
  const analyses=[];
  const isMature=(answers.skinTypes||[]).includes(t('o_mature'));
  const isHighSens=answers.sensitivity===t('o_high');
  const isBarrierDamaged=answers.barrierCondition&&answers.barrierCondition!==t('o_healthy');
  // Missing essentials
  if(!selected.some(p=>isSunscreenProduct(p)))analyses.push({type:'danger',icon:'⚠️',title:t('analysis_missing_spf'),body:t('analyses_missing_spf_body')});
  if(!selected.some(p=>normalizedCategory(p)==='moisturizer'||normalizedCategory(p)==='gel cream'||p.subcategory==='moisturizer'))analyses.push({type:'warn',icon:'⚠️',title:t('analysis_missing_moist'),body:t('analyses_missing_moist_body')});
  // Active count — uses expanded isStrongActive helper
  const actives=selected.filter(p=>isStrongActive(p));
  if(actives.length>2&&isBarrierDamaged)analyses.push({type:'danger',icon:'🚨',title:t('analysis_too_many'),body:tFmt('analyses_too_many_body',{n:actives.length})});
  // Sensitive skin + multiple actives
  if(isHighSens&&actives.length>1)analyses.push({type:'danger',icon:'🚨',title:t('analysis_sensitive_actives'),body:tFmt('analyses_sensitive_actives_body',{n:actives.length})});
  // Damaged barrier + retinoids
  const retinoidProds=selected.filter(p=>hasRetinoid(p));
  if(isBarrierDamaged&&retinoidProds.length>0)analyses.push({type:'warn',icon:'⚠️',title:t('analysis_retinoid_barrier'),body:t('analyses_retinoid_barrier_body')});
  // Multiple retinoids stacked
  if(retinoidProds.length>1)analyses.push({type:'danger',icon:'🚨',title:t('analysis_multi_retinoid'),body:t('analyses_multi_retinoid_body')});
  // Mature skin note
  if(isMature)analyses.push({type:'ok',icon:'🌿',title:t('analysis_mature_note'),body:t('analyses_mature_body')});
  // Barrier support check — if actives present but no barrier support product
  if(actives.length>0&&!selected.some(p=>isBarrierSupportProduct(p)))analyses.push({type:'warn',icon:'💧',title:t('analysis_barrier_support'),body:t('analyses_barrier_support_body')});
  if(selected.some(p=>!p.verified))analyses.push({type:'warn',icon:'⚠️',title:t('analyses_unverified_title'),body:t('analyses_unverified_body')});
  analyses.push({type:'ok',icon:'✅',title:tFmt('analyses_organised_title',{n:selected.length,mode:selected.length?t('analyses_organised_phased'):t('analyses_organised_simple')}),body:t('analyses_organised_body')});
  return analyses;
}

/* ═══ CONFLICT CHECKER ═══ */
/* ── Picker filters (2026-07-20) ──────────────────────────────────────────
   265 products in a 380px tray is ~13 screens of scrolling, and search was the
   only way to narrow it. These filters are deliberately NOT generic categories
   (serum/moisturizer/cleanser) — on a conflict checker those are noise. What
   matters is "which products can actually conflict", which is 82 of 265.

   Critically, each predicate reuses the SAME helper the conflict engine uses
   (hasRetinoid / hasExfoliantAcid / hasStrongVitaminC / isStrongActive) rather
   than its own keyword match. If the filter and the detector disagreed, someone
   could filter to "can conflict", pick everything shown, and still miss a real
   conflict — the filter would be actively hiding risk. Shared predicates make
   that impossible by construction. */
var conflictFilter='all';
function _confCanConflict(p){
  return hasRetinoid(p)||hasExfoliantAcid(p)||hasStrongVitaminC(p)||hasBenzoylPeroxide(p)||isStrongActive(p);
}
function _confFilterFn(key){
  switch(key){
    case 'conflictable': return _confCanConflict;
    case 'retinoid':     return hasRetinoid;
    case 'acid':         return hasExfoliantAcid;
    case 'vitc':         return hasStrongVitaminC;
    default:             return function(){return true;};
  }
}
function setConflictFilter(key){
  conflictFilter=key;
  const s=document.getElementById('conflict-search');
  renderConflictGrid();
  if(s)s.focus({preventScroll:true});
}
function _confRenderFilterChips(){
  const wrap=document.getElementById('conf-filters');
  if(!wrap)return;
  const defs=[
    {k:'all',          label:t('conf_f_all')},
    {k:'conflictable', label:t('conf_f_conflictable')},
    {k:'retinoid',     label:t('conf_f_retinoid')},
    {k:'acid',         label:t('conf_f_acid')},
    {k:'vitc',         label:t('conf_f_vitc')}
  ];
  wrap.innerHTML=defs.map(d=>{
    const n=PRODUCT_DB.filter(_confFilterFn(d.k)).length;
    const on=conflictFilter===d.k?' active':'';
    return `<button class="conf-fchip${on}" onclick="setConflictFilter('${d.k}')">${d.label} <span class="conf-fchip-n">${n}</span></button>`;
  }).join('');
}

function renderConflictGrid(){
  const g=document.getElementById('conflict-grid');if(!g)return;
  const q=(document.getElementById('conflict-search')||{}).value||'';
  const ql=q.trim().toLowerCase();
  // Filter first, then search within it — the two compose rather than override.
  let filtered=PRODUCT_DB.filter(_confFilterFn(conflictFilter));
  if(ql)filtered=filtered.filter(p=>{
    const s=[p.brand,p.name,...(p.activeIngredients||[])].join(' ').toLowerCase();
    return s.includes(ql)||(p.ingredients&&p.ingredients.toLowerCase().includes(ql));
  });
  _confRenderFilterChips();
  if(!filtered.length){
    /* Empty state. Previously the grid just rendered nothing at all — a blank
       box with no message, which reads as broken rather than as "no matches".
       Tells you which constraint is responsible and offers the matching escape. */
    const hasFilter=conflictFilter!=='all';
    g.innerHTML=`<div class="conf-noresult">
      <div class="conf-noresult-mark">✦</div>
      <div class="conf-noresult-text">${ql?tFmt('conf_no_match',{q:q.trim()}):t('conf_no_match_filter')}</div>
      <div class="conf-noresult-acts">
        ${ql?`<button class="conf-noresult-btn" onclick="_confClearSearch()">${t('conf_clear_search')}</button>`:''}
        ${hasFilter?`<button class="conf-noresult-btn" onclick="setConflictFilter('all')">${t('conf_show_all')}</button>`:''}
      </div></div>`;
    _confRenderPickerSummary(); _confSyncRoutineBtn(); _confSyncCheckBtn();
    return;
  }
  /* Keyboard access (2026-07-25). These were plain <div onclick> with tabIndex -1,
     so all 265 cards — the page's core interaction — were unreachable without a
     mouse. Now a listbox: role=option + aria-selected carries the state to screen
     readers, and a ROVING tabindex means the grid is a single tab stop with arrow
     keys moving between cards. 265 individual tab stops would be technically
     accessible but miserable; roving tabindex is the WAI-ARIA pattern for exactly
     this. Enter/Space toggles (see _confGridKey). */
  g.setAttribute('role','listbox');
  g.setAttribute('aria-multiselectable','true');
  g.setAttribute('aria-label',t('conf_grid_label'));
  g.innerHTML=filtered.map((p,i)=>{
    const sel=conflictSelected.includes(p.id);
    return `<div class="prod-pick-card ${sel?'selected':''}" id="ck-${p.id}" role="option" aria-selected="${sel}" tabindex="${i===0?0:-1}" onclick="toggleConflict(${p.id},this)" onkeydown="_confGridKey(event,${p.id},this)"><div class="prod-pick-emoji" aria-hidden="true">${prodEmoji(p)}</div><div class="prod-pick-info"><div class="prod-pick-brand">${p.brand}</div><div class="prod-pick-name">${p.name}</div></div><div class="prod-pick-check" aria-hidden="true">✓</div></div>`;
  }).join('');
  _confRenderPickerSummary();
  // Both buttons are state-dependent, and this runs on every page show and every
  // search keystroke — the one reliable place to keep them in sync.
  _confSyncRoutineBtn();
  _confSyncCheckBtn();
  _confSyncLayout();   // placeholder text for the empty results column (+ language)
}
function _confClearSearch(){
  const s=document.getElementById('conflict-search');
  if(s){s.value='';s.focus({preventScroll:true});}
  renderConflictGrid();
  _confSyncSearchClear();
}
/* Show the in-field ✕ only when there's something to clear. */
function _confSyncSearchClear(){
  const s=document.getElementById('conflict-search'),x=document.getElementById('conf-search-x');
  if(!s||!x)return;
  x.style.display=s.value.trim()?'flex':'none';
}
/* Any change to the selection invalidates a displayed verdict.
   ─────────────────────────────────────────────────────────────────────────────
   2026-07-25. Previously the results area was only cleared by clearConflict();
   adding or removing a product left the old card sitting there, so you could
   remove the exact product causing a conflict and still be staring at the
   warning. In a safety tool that's the worst kind of stale state — the user
   can't tell whether they fixed it.

   Clearing to an empty gap would read as "the page broke", so instead we swap in
   a neutral prompt telling them to re-run. No-op when nothing is displayed. */
function _confInvalidateResults(){
  const r=document.getElementById('conflict-results');
  if(!r||!r.innerHTML.trim())return;
  if(conflictSelected.length<2){r.innerHTML='';_confSyncLayout();return;}
  r.innerHTML=`<div class="conf-stale">${t('conf_stale_notice')}</div>`;
  _confSyncLayout();
}
/* Roving-tabindex keyboard handling for the picker grid.
   Arrows move focus (grid-aware: ±1 for left/right, ±column-count for up/down),
   Home/End jump to the ends, Enter/Space toggle selection. Only the focused card
   carries tabindex 0, so Tab enters and leaves the grid in one step. */
function _confGridKey(e,id,el){
  const K=e.key;
  if(K===' '||K==='Enter'||K==='Spacebar'){e.preventDefault();toggleConflict(id,el);return;}
  const nav={ArrowRight:1,ArrowLeft:-1,ArrowDown:0,ArrowUp:0,Home:0,End:0};
  if(!(K in nav))return;
  const cards=[...el.parentElement.querySelectorAll('.prod-pick-card')];
  const here=cards.indexOf(el);
  if(here===-1)return;
  // Column count from the rendered layout, so it follows the responsive grid.
  const cols=Math.max(1,(getComputedStyle(el.parentElement).gridTemplateColumns||'').split(' ').filter(Boolean).length);
  let next=here;
  if(K==='ArrowRight')next=here+1;
  else if(K==='ArrowLeft')next=here-1;
  else if(K==='ArrowDown')next=here+cols;
  else if(K==='ArrowUp')next=here-cols;
  else if(K==='Home')next=0;
  else if(K==='End')next=cards.length-1;
  if(next<0||next>=cards.length)return;
  e.preventDefault();
  el.tabIndex=-1;
  cards[next].tabIndex=0;
  cards[next].focus();
}
function toggleConflict(id,el){
  const i=conflictSelected.indexOf(id);
  if(i===-1){conflictSelected.push(id);el.classList.add('selected');}
  else{conflictSelected.splice(i,1);el.classList.remove('selected');}
  el.setAttribute('aria-selected',String(i===-1));
  _confRenderPickerSummary();
  _confInvalidateResults();
  _confSyncCheckBtn();
}
function clearConflict(){
  conflictSelected=[];
  _confSummaryExpanded=false;
  _confExpandPicker();
  document.querySelectorAll('[id^="ck-"]').forEach(el=>{el.classList.remove('selected');el.setAttribute('aria-selected','false');});
  document.getElementById('conflict-results').innerHTML='';
  _confSyncLayout();
  _confRenderPickerSummary();
  _confSyncCheckBtn();
}

/* ── "Check my routine" (2026-07-20) ──────────────────────────────────────
   The likeliest reason anyone opens this page is "is MY routine safe?" — but
   until now that meant hand-picking your own products out of 265 cards. The
   saved routine already stores exactly what's needed: `selectedIds`, an array
   of PRODUCT_DB ids (verified 24/24 resolvable on Bow's routine).

   Loads the routine's products into the picker and runs the check immediately,
   so the primary use case becomes one tap. Ids that no longer resolve (a
   product removed from the DB since the routine was saved) are dropped rather
   than left as ghosts — otherwise the picker would show a selection count that
   doesn't match the visible chips. */
function _confRoutineIds(){
  const r=(typeof getSavedRoutines==='function') ? getSavedRoutines()[0] : null;
  if(!r||!Array.isArray(r.selectedIds))return[];
  return r.selectedIds.filter(id=>PRODUCT_DB.some(p=>p.id===id));
}
/* ── Schedule-aware routine check (rewritten 2026-07-20) ──────────────────
   The first version of this ran detectConflicts() across all 24 products the user
   OWNS, as if they were applied in one sitting — and reported 9 conflicts on a
   routine that has none. Bow caught it: "but the routine engine should know this
   already tho." She was right.

   The engine builds a *schedule*. DAY_PLANS declares which active classes fire on
   which night, and `_dayConflictPenalty()` penalises co-selecting conflicting
   products within a day — so same-night conflicts are prevented by construction.
   Verified: all 7 nights of every phase plan (p1, p2, p3_renew/clarity/tone,
   p4_aging/barrier/glow) contain zero co-scheduled clashes.

   So the honest question isn't "do these products conflict?" (they do, in the
   abstract) but "does my routine ever put them on the same night?". That's what
   this now answers. Reporting a correct routine as dangerous was worse than
   useless — it would push someone to "fix" something that isn't broken and
   undermine trust in the engine that got it right. */
/* The actives the ramp is ALLOWED to arm for this saved routine (§B-2 fix, 2026-09-20).
   ⚠️ THE BUG THIS FIXES: _confRoutineSchedule used to call _gpNightPlan with avail=null.
   Inside _gpNightPlan an empty strong-active pool takes the "user owns nothing strong for
   this phase" branch, which arms `dp.aha = true` as an honest-gap placeholder — so EVERY
   scheduled active night came back labelled AHA, whatever was really on it. Measured before
   the fix: 5 phase/focus combinations with all 368 products owned reported only `aha` nights,
   never retinal / bha / peel. The "all 7 nights checked, clear" verdict was still correct
   (one active per night means no clash whatever the labels say), but the nights line under it
   named the wrong active class back to the user.

   Resolved the same way the My Routine render path resolves it — _getPhaseActives over the
   product resolution _glowPhaseData already holds — rather than re-deriving ~200 lines of
   product picking here. renderRoutineResultBody is a pure renderer when _recordUsage is
   falsy ("a saved routine still displays identically each time it is opened"), so calling it
   to populate that cache is the same path My Routine takes when it reopens a routine.
   Returns null when it genuinely cannot resolve, and the caller then says nothing about
   which active is on which night rather than guessing. */
function _confRoutineAvail(r,pid){
  try{
    if(!r||typeof _getPhaseActives!=='function')return null;
    const cardId='gc-'+(r.id||'draft');
    let data=(typeof window!=='undefined'&&window._glowPhaseData)?window._glowPhaseData[cardId]:null;
    if(!data&&typeof renderRoutineResultBody==='function'){
      renderRoutineResultBody(r,false);
      data=((typeof window!=='undefined'&&window._glowPhaseData)||{})[cardId]||null;
    }
    if(!data)return null;
    const a=_getPhaseActives(data,pid);
    return a?{bha:!!a.bha,retinal:!!a.retinal,aha:!!a.aha,peel:!!a.peel}:null;
  }catch(e){return null;}
}
function _confRoutineSchedule(){
  const r=(typeof getSavedRoutines==='function')?getSavedRoutines()[0]:null;
  if(!r||typeof DAY_PLANS==='undefined')return null;
  const pid=r.activePhase||'p1';
  const focus=pid==='p4'?(r.p4Focus||'aging'):(pid==='p3'?(r.p3Focus||'renew'):'');
  const plan=DAY_PLANS[focus?pid+'_'+focus:pid]||DAY_PLANS[pid]||DAY_PLANS.p1;
  const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const FLAGS=['retinal','aha','bha','peel'];
  // Same pairings detectConflicts treats as must-not-share-a-night.
  const CLASH=[['retinal','aha'],['retinal','bha'],['retinal','peel'],['aha','peel'],['aha','bha']];
  const nights=[],clashes=[];
  // E-1: validate the EFFECTIVE week (ramped), not the raw template - otherwise the gate
  // would be checking a schedule the engine no longer renders.
  const _wkIdx=(typeof _gpWeekIndex==='function')?_gpWeekIndex(r):0;
  const _avail=_confRoutineAvail(r,pid);
  DAYS.forEach(d=>{
    const dp=((typeof _gpNightPlan==='function')&&_gpNightPlan(r,pid,d,_wkIdx,plan,_avail))||plan[d]||{};
    const on=FLAGS.filter(f=>dp[f]);
    if(on.length)nights.push({day:d,actives:on});
    CLASH.forEach(([x,y])=>{if(dp[x]&&dp[y])clashes.push({day:d,a:x,b:y});});
  });
  return {pid,plan,nights,clashes,total:DAYS.length,availResolved:!!_avail};
}
/* ── "Does my routine actually do this?" (§B-2, 2026-09-20) ───────────────
   §B-2 was scoped as a write-action: a button that applies a HOW-TO-FIX straight
   into the saved routine's schedule. It cannot be built as written and should not
   be faked. There is no stored schedule to write to — a saved routine holds
   selectedIds + answers + phase state, and every night is COMPUTED by _gpNightPlan
   from phase + Monday-aligned shape week + week index + owned products + barrier
   state (E-1 deliberately overrides DAY_PLANS' weekday pattern). And the engine
   cannot produce the conflict such a fix would repair: walking the effective week
   for 10 phase/focus combinations x 20 weeks x 7 days with every product owned —
   1,400 planned nights — gives 364 nights carrying an active class, 0 carrying
   more than one, 0 carrying a clashing pair. The one persisted per-weekday override
   that ever existed (_gpBankDp) is retired above for the same reason.

   What WAS missing is the other half of the sentence. The manual picker is a
   "what if I used these together?" sandbox: hand-pick your retinal and your AHA
   and it says "conflict" — true in the abstract, but your routine already puts
   them on different nights, and nothing on that screen said so. This adds that,
   and writes nothing.

   Deliberately silent rather than reassuring when it cannot be sure: no saved
   routine, a product in the pair that isn't in the routine, a class the schedule
   doesn't track as a night flag, a class the routine never schedules at all, or
   — the case that must never be papered over — the two genuinely sharing a night. */
function _confRoutineSeparation(item){
  try{
    const flags=item&&item.flags;
    if(!flags||flags.length!==2)return null;
    const r=(typeof getSavedRoutines==='function')?getSavedRoutines()[0]:null;
    if(!r||!Array.isArray(r.selectedIds))return null;
    const ids=(item.productIds||[]).filter(Boolean);
    // Every product in the pair must be one the routine actually uses — otherwise
    // this would reassure someone about products they haven't added.
    if(!ids.length||!ids.every(id=>r.selectedIds.includes(id)))return null;
    const s=(typeof _confRoutineSchedule==='function')?_confRoutineSchedule():null;
    if(!s||!Array.isArray(s.nights))return null;
    const nightsWith=f=>s.nights.filter(n=>(n.actives||[]).includes(f)).map(n=>n.day);
    const A=nightsWith(flags[0]),B=nightsWith(flags[1]);
    if(!A.length||!B.length)return null;        // one of them is never scheduled
    if(A.some(d=>B.includes(d)))return null;    // they DO share a night — stay quiet, the conflict stands
    return {a:flags[0],b:flags[1],aNights:A,bNights:B};
  }catch(e){return null;}
}
function _confSeparationLine(item){
  const sep=_confRoutineSeparation(item);
  if(!sep)return '';
  const LBL={retinal:t('conf_sch_retinal'),aha:t('conf_sch_aha'),bha:t('conf_sch_bha'),peel:t('conf_sch_peel')};
  const chip=(f,days)=>`<span class="conf-sch-night"><b>${days.join(', ')}</b> ${LBL[f]||f}</span>`;
  return `<div class="conf-fix"><span class="conf-fix-label">${t('conf_sep_label')}</span> ${t('conf_sep_body')}`
       + `<div class="conf-sch-nights">${chip(sep.a,sep.aNights)}${chip(sep.b,sep.bNights)}</div></div>`;
}
function loadRoutineIntoConflict(){
  const ids=_confRoutineIds();
  if(!ids.length)return;
  // Products still load into the picker — seeing what you own is useful, and it
  // leaves the manual check available for "what if I used these together?".
  conflictSelected=ids.slice();
  renderConflictGrid();
  _confRenderPickerSummary();
  _confSyncCheckBtn();

  const s=_confRoutineSchedule();
  const r=document.getElementById('conflict-results');
  if(!s){runConflictCheck();return;}

  const ACTIVE_LABEL={retinal:t('conf_sch_retinal'),aha:t('conf_sch_aha'),bha:t('conf_sch_bha'),peel:t('conf_sch_peel')};
  // Only name which active is on which night when the actives were actually resolved —
  // see _confRoutineAvail. Unresolved, the count is still true but the labels would not be.
  const nightsLine=!s.availResolved
    ? ''
    : (s.nights.length
      ? `<div class="conf-sch-nights">${s.nights.map(n=>`<span class="conf-sch-night"><b>${n.day}</b> ${n.actives.map(a=>ACTIVE_LABEL[a]||a).join(' + ')}</span>`).join('')}</div>`
      : `<div class="conf-body-products">${t('conf_sch_no_actives')}</div>`);

  if(!s.clashes.length){
    r.innerHTML=`<div class="conflict-result ok">
      <div class="conflict-head ok">${tFmt('conf_sch_clear_head',{n:s.total})}</div>
      <div class="conflict-body">${t('conf_sch_clear_body')}${nightsLine}
        <div class="conf-fix"><span class="conf-fix-label">${t('conf_sch_note_label')}</span> ${t('conf_sch_note')}</div>
      </div></div>`;
  }else{
    r.innerHTML=s.clashes.map(c=>`<div class="conflict-result danger">
      <div class="conflict-head danger">🚨 ${tFmt('conf_sch_clash_head',{day:c.day})}</div>
      <div class="conflict-body">${tFmt('conf_sch_clash_body',{a:ACTIVE_LABEL[c.a]||c.a,b:ACTIVE_LABEL[c.b]||c.b,day:c.day})}</div>
    </div>`).join('');
  }
  _confCollapsePicker();
  _confScrollToResults();
}
/* Hide the button entirely when there's no saved routine to pull from —
   a button that can't do anything is worse than no button. Called on page
   show as well as after a routine is saved elsewhere in the app. */
function _confSyncRoutineBtn(){
  const b=document.getElementById('conf-load-routine');
  if(!b)return;
  const n=_confRoutineIds().length;
  b.style.display = n ? '' : 'none';
  if(n) b.textContent = tFmt('conf_load_routine',{n:n});
}

/* Check button reflects how close you are to being able to run it. Previously
   it looked fully active at 0 or 1 selections and only revealed the 2-product
   minimum *after* you clicked — the requirement was enforced but never taught.
   The min-2 guard inside runConflictCheck() stays as a backstop. */
function _confSyncCheckBtn(){
  const b=document.getElementById('conf-check-btn');
  if(!b)return;
  const n=conflictSelected.length;
  const ready=n>=2;
  b.disabled=!ready;
  b.classList.toggle('is-disabled',!ready);
  b.textContent = ready ? tFmt('conf_check_n',{n:n}) : t('conf_check_need2');
}
// ── §A-0 redesign helpers: hero stat strip + removable-chip picker summary ──
function _confRenderPickerSummary(){
  const bar=document.getElementById('conf-picker-summary');if(!bar)return;
  // ✦ brand mark added 2026-07-20 so the empty state reads as an intentional panel
  // rather than a stray italic line. Copy itself is untouched (still `conf_picker_empty`),
  // so EN/TH both keep working without new translation strings.
  if(!conflictSelected.length){bar.innerHTML=`<span class="conf-picker-empty"><span class="conf-empty-mark">✦</span>${t('conf_picker_empty')}</span>`;_confSummaryExpanded=false;return;}
  /* Collapse past _confChipPeek(). "Check my routine" loads 24 chips, which stacked
     to a 300px wall and pushed the product grid off-screen. Show a couple of rows,
     then a "+N more" toggle. Clear moved in here too — it used to sit BELOW the
     380px scrolling grid, far from the chips it removes. */
  const ids=conflictSelected;
  const shown=_confSummaryExpanded?ids:ids.slice(0,_confChipPeek());
  const hidden=ids.length-shown.length;
  const chips=shown.map(id=>{
    const p=PRODUCT_DB.find(pr=>pr.id===id);if(!p)return '';
    // The ✕ was a <span> — not focusable, not operable by Enter. Real button now.
    return `<span class="conf-chip">${p.brand} ${p.name}<button type="button" class="conf-chip-x" aria-label="${tFmt('conf_remove_product',{name:p.brand+' '+p.name})}" onclick="_confRemoveSelected(${id})">✕</button></span>`;
  }).join('');
  const more=hidden>0
    ? `<button class="conf-chip-more" onclick="_confToggleSummary()">${tFmt('conf_chip_more',{n:hidden})}</button>`
    : (_confSummaryExpanded&&ids.length>_confChipPeek()
        ? `<button class="conf-chip-more" onclick="_confToggleSummary()">${t('conf_chip_less')}</button>` : '');
  const clear=`<button class="conf-chip-clear" onclick="clearConflict()">${t('conf_clear_all')}</button>`;
  bar.innerHTML=chips+more+clear;
}
let _confSummaryExpanded=false;
/* Product names are long, so on a phone each chip takes its own row — 8 chips
   measured 339px there vs 124px on desktop, i.e. the wall the collapse was meant
   to remove. Peek scales with the width available. */
function _confChipPeek(){return window.innerWidth<560?4:8;}
function _confToggleSummary(){_confSummaryExpanded=!_confSummaryExpanded;_confRenderPickerSummary();}
function _confRemoveSelected(id){
  const i=conflictSelected.indexOf(id);if(i===-1)return;
  conflictSelected.splice(i,1);
  const card=document.getElementById('ck-'+id);
  if(card){card.classList.remove('selected');card.setAttribute('aria-selected','false');}
  _confRenderPickerSummary();
  _confInvalidateResults();
  _confSyncCheckBtn();
}
function runConflictCheck(){
  const sel=PRODUCT_DB.filter(p=>conflictSelected.includes(p.id)),r=document.getElementById('conflict-results');
  if(sel.length<2){r.innerHTML=`<div class="notice">${t('conflict_min_select')}</div>`;return;}
  const conflicts=detectConflicts(sel),extras=[];
  const prodNames=(arr)=>{const seen=new Set();const out=[];arr.forEach(p=>{const n=`${p.brand} ${p.name}`;if(!seen.has(n)){seen.add(n);out.push(n);}});return out;};
  // Same schedulable-only filter detectConflicts uses for its fix advice. Declared
  // again here because extras are assembled in this scope, not that one — the first
  // version referenced detectConflicts' local `fixNames` from here and threw
  // "fixNames is not defined", taking the whole results render down.
  const fixNames=(arr)=>prodNames((arr||[]).filter(_confSchedulable));
  // Extras carry fixes too. Note fragrance/EO get shape 'swap', not a schedule —
  // spacing them out doesn't help, the irritant is present either way.
  const fragPs=sel.filter(p=>!p.fragranceFree);
  if(fragPs.length)extras.push({type:'danger',title:t('conflict_frag_title'),body:t('conflict_frag_body'),products:prodNames(fragPs),fix:{shape:'swap'}});
  const eoPs=sel.filter(p=>!p.eoFree);
  if(eoPs.length)extras.push({type:'warn',title:t('conflict_eo_title'),body:t('conflict_eo_body'),products:prodNames(eoPs),fix:{shape:'swap'}});
  const acPs=sel.filter(p=>isStrongActive(p));
  if(acPs.length>2)extras.push({type:'danger',title:t('conflict_too_many_title'),body:tFmt('conflict_too_many_body',{count:acPs.length}),products:prodNames(acPs),fix:{shape:'reduce',a:fixNames(acPs)}});
  // Icon now matches severity (warn=caution, danger=hard-block) instead of a
  // blanket 🚫 on rule-based conflicts and no icon at all on the "extras"
  // checks (fragrance/EO/too-many-actives) — audit fix, 2026-07-20.
  const sevIcon=(type)=>type==='warn'?'⚠️':'🚨';
  const all=[
    ...conflicts.map(c=>({type:c.type||'danger',title:`${sevIcon(c.type||'danger')} ${c.combo}`,body:t(c.reasonKey),products:c.products,fix:c.fix,flags:c.flags,productIds:c.productIds})),
    ...extras.map(e=>({...e,title:`${sevIcon(e.type)} ${e.title}`}))
  ];
  // Severity class now goes on .conflict-result as well as the inner .conflict-head —
  // the outer card needs it to colour its left accent rail (style.css, 2026-07-20).
  if(!all.length){r.innerHTML=`<div class="conflict-result ok"><div class="conflict-head ok">${tFmt('conflict_none_head',{n:sel.length})}</div><div class="conflict-body">${t('conflict_none_body')}</div></div>`;}
  else{
    /* Results used to render as a flat stack of fully-expanded cards: measured
       1317px against a 689px viewport — two screens of scrolling before you knew
       how bad things were. Worse, the 7 cards named only 6 distinct products
       (one appeared in 5 of them) and repeated near-identical fix wording, so the
       scrolling bought almost no new information.

       Now: sort hardest-first, lead with a verdict panel that answers "how bad,
       and which product is the problem" in one glance, and collapse the detail
       behind the headline. Most-severe card starts open so the page never looks
       like a row of inert bars. 2026-07-25. */
    const rank={danger:0,warn:1,ok:2};
    all.sort((a,b)=>(rank[a.type]??9)-(rank[b.type]??9));
    const dangerN=all.filter(i=>i.type==='danger').length;
    const warnN=all.filter(i=>i.type==='warn').length;
    // Which product shows up in the most issues — the single most useful thing to know.
    const freq={};
    all.forEach(i=>(i.products||[]).forEach(p=>freq[p]=(freq[p]||0)+1));
    const ranked=Object.entries(freq).sort((a,b)=>b[1]-a[1]);
    const worst=ranked[0];
    const others=ranked.length-1;                       // "plus 1 other products" was wrong
    const involved=worst
      ? (others>1  ? tFmt('conf_verdict_involved_more',{name:worst[0],n:others})
       : others===1 ? tFmt('conf_verdict_involved_one',{name:worst[0]})
       : tFmt('conf_verdict_involved',{name:worst[0]}))
      : '';
    const pills=[
      dangerN?`<span class="cv-pill danger">${tFmt('conf_verdict_serious',{n:dangerN})}</span>`:'',
      warnN?`<span class="cv-pill warn">${tFmt('conf_verdict_caution',{n:warnN})}</span>`:''
    ].join('');
    const verdict=`<div class="conf-verdict ${dangerN?'danger':'warn'}">
      <div class="conf-verdict-top">
        <span class="conf-verdict-n">${all.length}</span>
        <span class="conf-verdict-lbl">${all.length===1?t('conf_verdict_issue_one'):t('conf_verdict_issues')}</span>
        <span class="conf-verdict-pills">${pills}</span>
      </div>
      ${involved?`<div class="conf-verdict-sub">${involved}</div>`:''}
      <div class="conf-verdict-hint">${t('conf_expand_hint')}</div>
    </div>`;
    /* Group issues that call for the SAME action (2026-07-25).
       Bow's routine produced 7 cards, 5 of which were `alternate` — the same
       instruction restated five times. The shapes map onto SKINCARE_RESEARCH.md's
       own taxonomy ("alternate nights / AM-PM split / layer freely"), so grouping
       by shape groups by what the research actually prescribes.

       Critically this does NOT merge the guidance: each pair keeps its own reason
       string verbatim ("major barrier disruption" vs "over-exfoliation and PIH
       risk" are different claims and both survive), its own product list and its
       own fix line — they just live inside one collapsible card instead of five.
       A shape with only one issue stays a normal standalone card. */
    const GROUPABLE={alternate:'conf_group_alternate',ampm:'conf_group_ampm',pickone:'conf_group_pickone',reduce:'conf_group_reduce',swap:'conf_group_swap'};
    const buckets=new Map();
    all.forEach(i=>{
      const shape=i.fix&&i.fix.shape;
      const key=(shape&&GROUPABLE[shape])?shape:('_solo'+buckets.size);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(i);
    });
    const blocks=[];
    buckets.forEach((items,key)=>{
      if(items.length<2){blocks.push({solo:items[0],type:items[0].type});return;}
      // A group is as severe as its worst member; the milder ones keep their own
      // icon on their row, so a ⚠️ inside a 🚨 group is still legible as milder.
      const type=items.some(i=>i.type==='danger')?'danger':'warn';
      blocks.push({group:items,type,titleKey:GROUPABLE[key]});
    });
    blocks.sort((a,b)=>(rank[a.type]??9)-(rank[b.type]??9));
    const detail=i=>{
      const prodLine=(i.products&&i.products.length)?`<div class="conf-body-products"><b>${t('conf_found_in')}</b> ${i.products.join(', ')}</div>`:'';
      return i.body+prodLine+_confFixLine(i.fix)+_confSeparationLine(i);
    };
    /* Which block starts open. Opening a GROUP expands all its members at once —
       measured 1009px, which throws away the collapse. A solo card is one issue,
       so opening it is cheap and stops a single-issue page reading as inert.
       When the top block is a group, its own headline already states the story
       ("These can't share the same night · 5") and the verdict panel carries the
       rest, so everything staying shut is informative, not empty. */
    const openIdx=blocks[0]&&blocks[0].solo?0:-1;
    r.innerHTML=verdict+blocks.map((b,idx)=>{
      const isOpen=idx===openIdx;
      const open=isOpen?' open':'';
      const icon=b.type==='warn'?'⚠️':'🚨';
      const title=b.solo?b.solo.title:`${icon} ${t(b.titleKey)} <span class="conf-group-n">${b.group.length}</span>`;
      const body=b.solo
        ? detail(b.solo)
        : b.group.map(i=>`<div class="conf-sub"><div class="conf-sub-head">${i.title}</div><div class="conf-sub-body">${detail(i)}</div></div>`).join('');
      return `<div class="conflict-result ${b.type}${open}">`
        +`<button type="button" class="conflict-head ${b.type}" aria-expanded="${isOpen}" onclick="_confToggleCard(this)">`
        +`<span class="conflict-head-txt">${title}</span><span class="conflict-head-caret" aria-hidden="true"></span></button>`
        +`<div class="conflict-body">${body}</div></div>`;
    }).join('');
  }
  _confCollapsePicker();
  _confScrollToResults();
}
/* Picker collapse (2026-07-25).
   ─────────────────────────────────────────────────────────────────────────────
   Measured: the picker card is 813px, so results began at y=1108 against a 689px
   viewport — you scrolled 1.6 screens past the product grid to reach your answer,
   every single check. Folding the picker once a verdict exists moves results to
   ~y=373, which is the single biggest saving available on this page (735px).

   Matches the real flow: you pick once, then read. Editing is one tap away, and
   any path that changes the selection (Edit, Clear, load-routine) re-expands, so
   the grid is never hidden while the selection is in flux. */
/* Two-column mode is on when the viewport is wide enough AND results exist.
   Must match the 1100px breakpoint in style.css. */
const CONF_TWOCOL_MIN=1100;
function _confTwoCol(){return window.innerWidth>=CONF_TWOCOL_MIN;}
/* Drives the CSS grid. Called wherever results appear or disappear. */
/* The grid no longer depends on results existing — the columns hold their shape
   from first paint so nothing reflows when you check (see style.css). All this
   does now is keep the empty-column placeholder text current for the language. */
function _confSyncLayout(){
  const r=document.getElementById('conflict-results');
  if(!r)return;
  r.setAttribute('data-empty',t('conf_results_placeholder'));
}
/* RETIRED 2026-07-25 (Bow: "i want the left side to be under the selecting panel").
   Collapsing was introduced to stop the 813px picker pushing results off-screen on
   a stacked layout. Two things made it unnecessary: two-column mode disabled it on
   desktop anyway, and on mobile Bow would rather keep the selection visible and let
   the auto-scroll do the reaching — so you can still see what you picked while
   reading the verdict. No longer called from anywhere; kept (with _confExpandPicker)
   so the collapsed-bar markup stays inert rather than orphaned. */
function _confCollapsePicker(){
  const card=document.querySelector('#page-conflict .builder-card');
  const bar=document.getElementById('conf-collapsed-bar');
  const body=document.getElementById('conf-picker-body');
  const txt=document.getElementById('conf-collapsed-txt');
  const edit=document.getElementById('conf-edit-btn');
  if(!card||!bar||!body)return;
  _confSyncLayout();
  return _confExpandPicker();   // never collapse
  card.classList.add('is-collapsed');
  body.style.display='none';
  bar.style.display='flex';
  if(txt)txt.textContent=tFmt('conf_collapsed_count',{n:conflictSelected.length});
  if(edit)edit.textContent=t('conf_edit_selection');
}
function _confExpandPicker(){
  const card=document.querySelector('#page-conflict .builder-card');
  const bar=document.getElementById('conf-collapsed-bar');
  const body=document.getElementById('conf-picker-body');
  if(!card||!bar||!body)return;
  card.classList.remove('is-collapsed');
  body.style.display='';
  bar.style.display='none';
  _confSyncLayout();
}
/* Crossing the breakpoint by resizing has to re-decide the collapse, or you get
   a collapsed strip sitting in a two-column grid (or an 813px picker shoved above
   the results after shrinking). Debounced — resize fires continuously. */
let _confResizeT=null;
window.addEventListener('resize',()=>{
  clearTimeout(_confResizeT);
  _confResizeT=setTimeout(()=>{
    const page=document.getElementById('page-conflict');
    if(!page||page.style.display==='none')return;
    const r=document.getElementById('conflict-results');
    if(!r||!r.innerHTML.trim())return;
    _confSyncLayout();
    _confExpandPicker();          // picker is always expanded now
    _confRenderPickerSummary();   // chip peek is width-dependent too
  },160);
});

/* Accordion toggle for a result card. Keeps aria-expanded in sync so the
   headline stays a real button rather than a clickable div. */
function _confToggleCard(btn){
  const card=btn.closest('.conflict-result');if(!card)return;
  const nowOpen=!card.classList.contains('open');
  card.classList.toggle('open',nowOpen);
  btn.setAttribute('aria-expanded',String(nowOpen));
}

/* Turns a rule's `fix` descriptor into the "→ How to fix" line under each result.
   Names the user's OWN products rather than the ingredient class, so the instruction
   is directly actionable ("put X and Y on alternate evenings", not "alternate your
   acids and retinoids"). Long lists are truncated to two names + a count so the line
   stays readable when a rule catches five products at once.
   Returns '' for anything without a fix — never fabricates guidance. */
function _confFixNames(arr){
  if(!arr||!arr.length)return '';
  if(arr.length<=2)return arr.join(` ${t('conf_and')} `);
  return `${arr[0]}, ${arr[1]} ${tFmt('conf_and_more',{n:arr.length-2})}`;
}
function _confFixLine(fix){
  if(!fix||!fix.shape)return '';
  let txt='';
  switch(fix.shape){
    case 'alternate':
      // Name products only when BOTH sides have something movable; otherwise the
      // sentence would instruct the user to reschedule a cleanser or moisturiser.
      txt=(fix.a&&fix.a.length&&fix.b&&fix.b.length)
        ? tFmt('conf_fix_alternate',{a:_confFixNames(fix.a),b:_confFixNames(fix.b)})
        : t('conf_fix_alternate_generic');
      break;
    case 'ampm':
      txt=(fix.am&&fix.am.length&&fix.pm&&fix.pm.length)
        ? tFmt('conf_fix_ampm',{am:_confFixNames(fix.am),pm:_confFixNames(fix.pm)})
        : t('conf_fix_ampm_generic');
      break;
    case 'pickone':
      // Singular/plural matters here: "keep the other" is wrong for 3+ products.
      txt=(fix.a&&fix.a.length)
        ? tFmt(fix.a.length>2?'conf_fix_pickone_many':'conf_fix_pickone',{a:_confFixNames(fix.a)})
        : t('conf_fix_pickone_generic');
      break;
    case 'reduce':    txt=t('conf_fix_reduce'); break;
    case 'swap':      txt=t('conf_fix_swap'); break;
    default: return '';
  }
  return `<div class="conf-fix"><span class="conf-fix-label">${t('conf_fix_label')}</span> ${txt}</div>`;
}

/* Results render below the picker, which on a tall grid (and on every phone)
   is off-screen — so clicking "Check Conflicts" looked like it did nothing.
   Scrolls the results into view after render. `block:'start'` with a small
   offset rather than 'center' so the first result's severity band is the thing
   that lands under the sticky navbar. Honours prefers-reduced-motion. */
function _confScrollToResults(){
  const r=document.getElementById('conflict-results');
  if(!r||!r.firstChild)return;
  // In two-column mode the results already sit beside the picker at the top of
  // the page — scrolling to them would just jog the view for nothing.
  if(typeof _confTwoCol==='function'&&_confTwoCol()&&r.querySelector('.conflict-result'))return;
  // Deferred one macrotask: the results were only just written to innerHTML, and
  // when this is reached via loadRoutineIntoConflict() the 265-card grid has been
  // re-rendered in the same tick too, so we yield before measuring.
  // setTimeout rather than requestAnimationFrame on purpose — rAF is suspended
  // entirely while a tab is backgrounded, so an rAF version would silently never
  // fire for anyone who kicked off a check and switched tabs. A one-shot scroll
  // doesn't need frame-accurate timing.
  setTimeout(()=>{
    const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* Clear the fixed navbar rather than assuming 90px — it's 88px on desktop but
       the mobile bar is a different height, and landing the verdict underneath it
       is exactly the "still have to scroll" complaint. Measured live, + a little
       breathing room. */
    const nav=document.querySelector('.site-nav');
    const navH=nav?Math.round(nav.getBoundingClientRect().height):88;
    const y=Math.max(0, r.getBoundingClientRect().top+window.scrollY-navH-12);
    window.scrollTo({top:y,behavior:reduce?'auto':'smooth'});
  },0);
}

/* ═══ EMERGENCY ═══ */
/* ═══ PERSONALISED EMERGENCY ROUTINE ═══
   Replaces the old standalone Emergency tab. Always derives content from a
   given routineData (selectedIds + answers) so the protocol is specific to
   the user's actual products, skin profile, sensitivity, actives, conflicts,
   barrier state, and device usage. */
function _peRecoveryDaysKey(a){
  const s=a&&a.sensitivity;
  if(s===t('o_high'))return 'pe_duration_high';
  if(s===t('o_low'))return 'pe_duration_low';
  return 'pe_duration_mid';
}
function renderPersonalizedEmergencyHTML(rd){
  if(!rd||!(rd.selectedIds||[]).length){
    return `<div class="qv-card pe-card" style="margin-top:18px">
      <div class="qv-section-title">${t('pe_section_title')}</div>
      <div class="info-box blue" style="margin-top:8px"><strong>${t('pe_empty_title')}</strong><br>${t('pe_empty_body')}</div>
    </div>`;
  }
  const sel=PRODUCT_DB.filter(p=>(rd.selectedIds||[]).includes(p.id));
  const a=rd.answers||{};
  // isHarshForEmergency: covers all retinoids (incl. tretinoin/adapalene), all AHA/BHA/PHA
  // by ingredient string, benzoyl peroxide, strong vitamin C, and azelaic acid.
  // Also includes exfoliating toner pads — pads with BHA/AHA/PHA are active exfoliants
  // regardless of their 'toner pad' category and must be stopped during barrier flares.
  const isHarshForEmergency=(p)=>isStrongActive(p)||hasStrongVitaminC(p)||(p.activeIngredients||[]).includes('azelaic acid')||(normalizedCategory(p)==='toner pad'&&hasExfoliantAcid(p));
  const stopProducts=sel.filter(p=>isHarshForEmergency(p)||normalizedCategory(p)==='exfoliant'||p.subcategory==='peeling');
  const safeProducts=sel.filter(p=>
    ['toner','essence','serum','moisturizer','sunscreen','cleanser'].includes(normalizedCategory(p))
    &&p.fragranceFree!==false
    &&p.alcoholFree!==false
    &&p.eoFree!==false
    &&!isHarshForEmergency(p)
  );
  const hasToner=safeProducts.some(p=>normalizedCategory(p)==='toner');
  const hasSerum=safeProducts.some(p=>['serum','essence'].includes(normalizedCategory(p)));
  const hasMoist=safeProducts.some(p=>normalizedCategory(p)==='moisturizer');
  const hasSPF=safeProducts.some(p=>normalizedCategory(p)==='sunscreen');
  const hasCleanser=safeProducts.some(p=>normalizedCategory(p)==='cleanser');
  const hasBarrierCream=sel.some(p=>(p.activeIngredients||[]).includes('ceramides')||(p.ingredients||'').toLowerCase().includes('ceramide'));
  const hasCalmingSerum=sel.some(p=>(p.activeIngredients||[]).includes('centella')||((p.ingredients||'').toLowerCase().match(/centella|panthenol|madecassoside/)));
  const usesDevice=a.usesDevice===t('o_yes');
  const isHighSens=a.sensitivity===t('o_high');
  const isBarrier=a.barrierCondition===t('o_very_damaged')||a.barrierCondition===t('o_slightly')||(a.skinTypes||[]).includes(t('o_barrier'));
  const tooManyActives=stopProducts.length>=3;
  let conflictsCount=0;
  try{conflictsCount=(typeof detectConflicts==='function'?(detectConflicts(sel)||[]).length:0);}catch(e){conflictsCount=0;}
  const days=t(_peRecoveryDaysKey(a));

  /* Step 1 — Stop */
  const stopHTML=stopProducts.length
    ? `<div class="avoid-box" style="margin-top:0">
        <div class="avoid-title">${t('pe_stop_label')}</div>
        <div class="avoid-chips">
          ${stopProducts.map(p=>`<span class="avoid-chip">${prodEmoji(p)} ${p.brand?p.brand+' · ':''}${p.name}</span>`).join('')}
          ${usesDevice?`<span class="avoid-chip">${t('pe_all_devices')}</span>`:''}
          <span class="avoid-chip">${t('pe_stop_makeup')}</span>
        </div>
      </div>`
    : `<div class="info-box blue" style="margin-top:0">${t('pe_step1_no_harsh')}${usesDevice?` · ${t('pe_all_devices')}`:''}</div>`;

  /* Step 2 — Recovery routine using user's safe products (or fallbacks) */
  const tonerProd=safeProducts.find(p=>normalizedCategory(p)==='toner');
  const serumProd=safeProducts.find(p=>['serum','essence'].includes(normalizedCategory(p))&&((p.activeIngredients||[]).includes('centella')||(p.activeIngredients||[]).includes('panthenol')||((p.ingredients||'').toLowerCase().match(/centella|panthenol|madecassoside/))))
                  ||safeProducts.find(p=>['serum','essence'].includes(normalizedCategory(p)));
  const moistProd=safeProducts.find(p=>normalizedCategory(p)==='moisturizer');
  const spfProd=safeProducts.find(p=>normalizedCategory(p)==='sunscreen');

  const step2HTML=`
    <div class="label-xs">${t('pe_step2_mn')}</div>
    ${makeStep('re','1','💧','',t('pe_step2_water'),t('pe_step2_water_note'))}
    ${tonerProd
      ? makeStep('re','2',prodEmoji(tonerProd),tonerProd.brand,tonerProd.name,t('pe_step2_toner_note'))
      : makeStep('re','2','💧','','Hydrating Toner',t('pe_step2_fallback_toner'))}
    ${serumProd
      ? makeStep('re','3',prodEmoji(serumProd),serumProd.brand,serumProd.name,t('pe_step2_serum_note'))
      : makeStep('re','3','✨','','Centella / Panthenol Serum',t('pe_step2_fallback_serum'))}
    ${moistProd
      ? makeStep('re','4',prodEmoji(moistProd),moistProd.brand,moistProd.name,t('pe_step2_moist_note'))
      : makeStep('re','4','🧴','','Ceramide Barrier Cream',t('pe_step2_fallback_moist'))}
    <div class="label-xs" style="margin-top:10px">${t('pe_step2_morning')}</div>
    ${spfProd
      ? makeStep('n','5',prodEmoji(spfProd),spfProd.brand,spfProd.name,t('pe_step2_spf_note'))
      : makeStep('n','5','☀️','','Mineral SPF 50+',t('pe_step2_fallback_spf'))}`;

  /* Step 3 — Safe to continue (from user's products) */
  const step3HTML=safeProducts.length
    ? `<div class="avoid-chips">${safeProducts.map(p=>`<span class="avoid-chip" style="background:var(--sage-lt);color:var(--sage-dk);border-color:var(--sage)">${prodEmoji(p)} ${p.brand?p.brand+' · ':''}${p.name}</span>`).join('')}</div>`
    : `<div class="info-box blue" style="margin-top:0">${t('pe_step3_empty')}</div>`;

  /* Step 4 — Missing essentials */
  const missing=[];
  if(!hasMoist)missing.push(t('pe_missing_moist'));
  if(!hasSPF)missing.push(t('pe_missing_spf'));
  if(!hasCleanser)missing.push(t('pe_missing_cleanser'));
  if(!hasCalmingSerum)missing.push(t('pe_missing_calming'));
  if(!hasBarrierCream)missing.push(t('pe_missing_barrier'));
  const step4HTML=missing.length
    ? `<ul class="pe-missing-list">${missing.map(m=>`<li>⚠ ${m}</li>`).join('')}</ul>`
    : `<div class="info-box green" style="margin-top:0">${t('pe_step4_none')}</div>`;

  /* Step 5 — Possible causes (personalised) */
  const causes=[];
  if(isHighSens)causes.push(t('pe_cause_high_sens'));
  if(tooManyActives)causes.push(t('pe_cause_actives'));
  if(usesDevice)causes.push(t('pe_cause_device'));
  if(isBarrier)causes.push(t('pe_cause_barrier'));
  if(conflictsCount>0)causes.push(t('pe_cause_conflicts'));
  if(!causes.length)causes.push(t('pe_cause_generic'));
  const step5HTML=`<ul class="pe-cause-list">${causes.map(c=>`<li>• ${c}</li>`).join('')}</ul>`;

  /* Step 6 — Ingredients to avoid (chips) */
  const avoidChips=['pe_avoid_retinal','pe_avoid_aha','pe_avoid_bha','pe_avoid_vc','pe_avoid_aa','pe_avoid_exf','pe_avoid_fr','pe_avoid_al','pe_avoid_eo','pe_avoid_peel'];
  const step6HTML=`<div class="avoid-chips">${avoidChips.map(k=>`<span class="avoid-chip">${t(k)}</span>`).join('')}</div>`;

  /* Step 7 — When to restart actives (uses computed days) */
  const step7Body=t('pe_step7_body').replace(/\{days\}/g,days);
  const step7HTML=`<div class="skin-note" style="margin-top:0">${step7Body}</div>`;

  /* Compose */
  return `
    <div class="qv-card pe-card" style="margin-top:18px">
      <div class="qv-step-hd" style="margin-bottom:10px">
        <div class="qv-badge"><span class="qv-badge-star">🛡</span></div>
        <div><div class="qv-title" style="font-size:1.1rem">${t('pe_section_title')}</div><div class="qv-sub">${t('pe_section_sub')}</div></div>
      </div>

      <div class="qv-section-title" style="color:var(--red);font-size:.92rem">${t('pe_step1_title')}</div>
      ${stopHTML}

      <div class="qv-section-title" style="color:var(--sage-dk);font-size:.92rem">${t('pe_step2_title').replace(/\{days\}/g,days)}</div>
      ${step2HTML}

      <div class="qv-section-title" style="color:var(--sage-dk);font-size:.92rem">${t('pe_step3_title')}</div>
      ${step3HTML}

      <div class="qv-section-title" style="color:var(--red);font-size:.92rem">${t('pe_step4_title')}</div>
      ${step4HTML}

      <div class="qv-section-title" style="color:var(--ink);font-size:.92rem">${t('pe_step5_title')}</div>
      ${step5HTML}

      <div class="qv-section-title" style="color:var(--red);font-size:.92rem">${t('pe_step6_title')}</div>
      ${step6HTML}

      <div class="qv-section-title" style="color:var(--ink);font-size:.92rem">${t('pe_step7_title')}</div>
      ${step7HTML}
    </div>`;
}

/* ═══ MY ROUTINES ═══
   Design philosophy: My Routine is the user's destination for their finished plan.
   It is NEVER a launcher back into the Routine Builder. The full routine result
   (phases, day cards, products, warnings) renders inline here. To re-edit, the user
   must explicitly click "Edit Products" or "Rebuild From Scratch". */
let renameTargetId=null;
function getSavedRoutines(){try{return JSON.parse(localStorage.getItem('gp_routines')||'[]');}catch(e){return[];}}
function setSavedRoutines(arr){localStorage.setItem('gp_routines',JSON.stringify(arr));}

/* Save the routine currently built in the Routine Builder.
   If an existing saved routine shares the same id, update it (versioning).
   Otherwise push a new entry. */
function saveCurrentRoutine(){
  if(!builderState.routineData){alert(t('alert_build_first'));return;}
  const routines=getSavedRoutines();
  const existing=routines.findIndex(r=>r.id===builderState.routineData.id);
  const payload={...builderState.routineData,updatedAt:new Date().toISOString()};
  // Set phaseStartedAt on first save only — marks when the user committed to their routine
  if(!payload.phaseStartedAt) payload.phaseStartedAt=payload.createdAt||new Date().toISOString();
  if(existing>-1)routines[existing]=payload;
  else routines.push(payload);
  setSavedRoutines(routines);
  setCurrentRoutineId(payload.id);
  myRoutineState.selectedId=payload.id;
  // Navigate to My Routine page after saving
  showPage('myroutine');
  renderMyRoutines();
}

/* The main My Routine renderer.
   Three states:
     1. Has saved routines  → routine selector chips + full result + actions + recommendations
     2. No saved routines BUT a freshly-built unsaved routine exists in builderState → show
        the unsaved routine in full with a "Save This Routine" prompt at the top
     3. Nothing at all      → empty state with a CTA to the Routine Builder
*/
/* ═══════ MY ROUTINE REDESIGN — tabbed shell helpers ═══════ */
function _mrrHeroInner(pid){
  var k=pid.replace('p','');
  var dn=(typeof _phDisp==='function')?_phDisp(pid):k;
  var crystals={p1:'Ice Crystal',p2:'Aqua Crystal',pei:'Jade Crystal',p3:'Aurora Crystal',p4:'Moon Crystal'};
  return '<div class="ph-tag">'+tFmt('result_phase_label',{n:dn})+' · <span class="ph-sub-chip">'+(crystals[pid]||'')+'</span></div>'+
         '<div class="ph-title">'+t('phase'+k+'_title')+'</div>'+
         '<div class="ph-desc">'+t('phase'+k+'_desc')+'</div>'+
         '<div class="ph-duration">'+t('phase'+k+'_dur')+'</div>';
}
function mrrTab(btn,id,i){
  btn.parentNode.querySelectorAll('.mrr-tab').forEach(function(b){b.classList.remove('active');});
  btn.classList.add('active');
  for(var j=0;j<4;j++){var p=document.querySelector('[data-mrr-pane="'+id+'-'+j+'"]');if(p)p.classList.toggle('active',j===i);}
}
function mrrToggle(btn,mode){
  var card=btn.closest('.builder-card');if(!card)return;
  card.querySelectorAll('.mrr-toggle .mrr-seg').forEach(function(b){b.classList.remove('active');});
  btn.classList.add('active');
  var morn=card.querySelector('.mrr-morning'),eve=card.querySelector('.mrr-evening');
  if(mode==='morn'){if(morn)morn.style.display='';if(eve)eve.style.display='none';}
  else{if(morn)morn.style.display='none';if(eve)eve.style.display='';}
}
// Re-render the night phase area WITHOUT auto-saving or unlocking (used for a locked-phase preview).
function _mrrRenderArea(card,pid){
  var cardId=card.dataset.cardId;
  var data=window._glowPhaseData&&window._glowPhaseData[cardId];if(!data)return;
  var pa=_getPhaseActives(data,pid);
  var isOptional=pid==='p1'&&data.isBarrierHealthy;
  var area=card.querySelector('.active-phase-area');if(!area)return;
  area.innerHTML=renderPhase(pid,data.selected,data.c1,data.c2,data.toner,data.essence,data.nightSerum,data.moist,data.deviceGel,data.usesDevice,pa.bha,pa.retinal,pa.aha,pa.peel,data.isMature,data.isHighSens,'active',isOptional,data.eye,data.sleepingPack,data._answersWithDayProducts,data.mistProd,data.selectedDay||_gpTodayWd());
  setTimeout(function(){enhanceRoutineSteps();if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();},0);
}
function _mrrLockHtml(pid,cardId){
  var n=pid.replace('p','');
  return '<div class="sl-i">🔒</div><div class="sl-t">'+t('phase'+n+'_title')+' '+t('myr_locked_suffix')+'</div>'+
         '<div class="sl-d">'+t('myr_lock_desc')+'</div>'+
         '<button class="sl-btn" onclick="mrrUnlockGate(\''+cardId+'\',\''+pid+'\')">'+t('myr_lock_cta')+'</button>'+
         '<button class="sl-peek" onclick="mrrPeek(this)">'+t('myr_lock_peek')+'</button>';
}
function mrrPeek(btn){var sw=btn.closest('.mrr-steps-wrap');if(sw)sw.classList.remove('locked');}
// Size+place the lock overlay over ONLY the steps card (.mrr-stepwrap), so the
// hero / focus / day selector / nightcap above it stay clear (matches preview).
// Measured in rAF (after layout) — measuring synchronously right after the area
// re-renders gives a not-yet-laid-out card, which left the overlay covering the
// whole steps-wrap (hero + tabs + WSC) as a big white wash.
function _mrrPositionLock(card){
  if(!card)return;
  var sw=card.querySelector('.mrr-steps-wrap'),lk=card.querySelector('.mrr-stepslock');
  if(!sw||!lk)return;
  if(!sw.classList.contains('locked')){ lk.style.top=''; lk.style.height=''; lk.style.bottom=''; return; }
  var card2=sw.querySelector('.day-panel.active .mrr-stepwrap')||sw.querySelector('.mrr-stepwrap');
  if(!card2){ lk.style.top=''; lk.style.height=''; lk.style.bottom=''; return; }
  var swr=sw.getBoundingClientRect(),dr=card2.getBoundingClientRect();
  lk.style.top=(dr.top-swr.top)+'px'; lk.style.height=dr.height+'px'; lk.style.bottom='auto';
}
function _mrrUpdateChrome(card,pid,locked){
  if(!card)return;
  card.classList.remove('pa-p1','pa-p2','pa-pei','pa-p3','pa-p4');card.classList.add('mrr-card-accent','pa-'+pid);
  var sw=card.querySelector('.mrr-steps-wrap'),lk=card.querySelector('.mrr-stepslock');
  if(sw)sw.classList.toggle('locked',!!locked);
  if(lk){
    lk.innerHTML=locked?_mrrLockHtml(pid,card.dataset.cardId):'';
    if(locked){
      _mrrPositionLock(card); // best-effort sync
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ _mrrPositionLock(card); }); }); // authoritative, post-layout
    } else { lk.style.top=''; lk.style.height=''; lk.style.bottom=''; }
  }
}
// Keep every locked overlay aligned to its steps card on viewport/layout changes.
if(!window._mrrLockResizeBound){
  window._mrrLockResizeBound=true;
  window.addEventListener('resize',function(){
    document.querySelectorAll('.builder-card').forEach(function(c){
      if(c.querySelector('.mrr-steps-wrap.locked'))_mrrPositionLock(c);
    });
  });
}
function mrrPhaseTab(pid,btn){
  var card=btn.closest('.builder-card');if(!card)return;
  var cardId=card.dataset.cardId;
  var data=window._glowPhaseData&&window._glowPhaseData[cardId];
  var startPid=(data&&data._startPid)||'p1';
  var order={p1:1,p2:2,pei:3,p3:4,p4:5};
  var unlocked=!(order[pid]>order[startPid])||(window._mrrUnlock&&window._mrrUnlock[cardId+'|'+pid]);
  card.querySelectorAll('.phase-nav:not(.morning-phase-nav) .phase-tab').forEach(function(b){b.classList.remove('active');});
  btn.classList.add('active');
  if(unlocked){_doSwitchRoutinePhase(pid,btn);}
  else{_mrrRenderArea(card,pid);_mrrUpdateChrome(card,pid,true);}
  // #3 — first time entering an unlocked Phase 3 this session, surface the treatment plan guide.
  if(pid==='p3'&&unlocked){var _rid=cardId.replace('gc-','');try{if(!sessionStorage.getItem('gpg_seen_'+_rid)){sessionStorage.setItem('gpg_seen_'+_rid,'1');setTimeout(function(){if(typeof openTreatmentGuide==='function')openTreatmentGuide(_rid);},280);}}catch(e){}}
}
// Lock CTA → run the EXISTING phase-advance gate (openSkinGate / caution / graduation via switchRoutinePhase).
function mrrUnlockGate(cardId,pid){
  var card=document.querySelector('.builder-card[data-card-id="'+cardId+'"]');
  var btn=card&&card.querySelector('.phase-nav:not(.morning-phase-nav) .phase-tab[data-phase="'+pid+'"]');
  if(btn)switchRoutinePhase(pid,btn);
}
function _mrrWscMetric(letter,labels){
  if(!letter)return {txt:'—',cls:'neu',rank:null};
  var idx={a:0,b:1,c:2}[letter];if(idx===undefined)return {txt:'—',cls:'neu',rank:null};
  return {txt:labels[idx],cls:['up','warn','bad'][idx],rank:2-idx};
}
function _mrrWscInsight(score){
  if(score==null)return '';
  var lbl='<b>'+t('myr_wsc_insight_label')+'</b> ';
  if(score<=2)return lbl+t('myr_wsc_insight_good');
  if(score<=5)return lbl+t('myr_wsc_insight_mid');
  return lbl+t('myr_wsc_insight_high');
}
// Derive an initial WSC baseline (q1 moisture, q2 sensitivity, q3 breakouts) from the
// routine-builder assessment answers, so the Weekly Skin Check card shows data from the
// start instead of an empty prompt. Letters: a=best, b=mid, c=needs-attention.
function _wscBaselineFromAnswers(rd){
  var a=(rd&&rd.answers)||null; if(!a||!Object.keys(a).length)return null;
  var types=(a.skinTypes||[]).join(' ');
  // q1 — moisture/hydration
  var q1='a';
  if(/dehydrat/i.test(types)||/very damaged/i.test(a.barrierCondition||''))q1='c';
  else if(/slightly|damaged/i.test(a.barrierCondition||'')||/\bdry\b|combination/i.test(types))q1='b';
  // q2 — sensitivity/irritation
  var sv=(a.sensitivity||'')+' '+(a.redness||'')+' '+(a.currentIrritation||'')+' '+types;
  var q2='a';
  if(/high|very|severe|rosacea|reactive/i.test(sv))q2='c'; else if(/mild|medium|moderate|little|some/i.test(sv))q2='b';
  // q3 — breakouts (check acneLevel for severe; skin types only bump to "a few")
  var acLevel=a.acneLevel||'';
  var q3='a';
  if(/frequent|severe|cystic|persistent/i.test(acLevel))q3='c';
  else if(/occasional|some|mild|moderate/i.test(acLevel)||/acne-prone|congested|clogged/i.test(types))q3='b';
  return {q1:q1,q2:q2,q3:q3,baseline:true};
}
// Your Journey panel — first-pass render (Bow 2026-07-02). Phase + working-on are REAL from the
// routine; progress STAGE is a placeholder (p4=Maintain, else Treating) until the check-in-driven
// progression engine lands. Uses the .gp-journey-* CSS shell (style.css v91). Merges atop the WSC card.
// Progress stage (0 Treating · 1 Improving · 2 Controlled · 3 Maintain) derived from real check-ins.
// WSC score is 0–8 where LOWER = better skin (a=0 best … c=2). Maintenance phase = Maintain.
function _journeyStage(rd){
  var pid=(rd&&(rd.activePhase||rd.startingPhase))||'p1';
  if(pid==='p4') return 3;                          // Maintenance phase → Maintain
  var hist=(rd&&rd.wscHistory)||[];
  if(!hist.length) return 0;                        // no check-ins yet → Treating
  // #Progression — in Phase 3 the bar tracks the ACTIVE concern via the adaptive q5 (a=doing well … c=no change).
  if(pid==='p3'){
    var _focus=rd.p3Focus||'clarity';
    var _cc=hist.filter(function(h){return h.q5&&(h.focus===_focus||!h.focus);});
    if(_cc.length){
      var _rk={a:0,b:1,c:2};
      var _q5a=_rk[_cc[_cc.length-1].q5];
      if(_cc.length>=2){var _q5b=_rk[_cc[_cc.length-2].q5];
        if(_q5a===0&&_q5b===0) return 2;            // two "doing well" in a row → Controlled
        if(_q5a<_q5b) return 1;                     // improving trend → Improving
      }
      return _q5a===0?1:0;                          // one good → Improving, else Treating
    }
    // no concern check-ins yet → fall through to the composite-score read below
  }
  var a=hist[hist.length-1].score;                  // most recent (lower=better)
  if(hist.length>=2){
    var b=hist[hist.length-2].score;
    if(a<=2 && b<=2) return 2;                       // two good checks in a row → Controlled
    if(a < b) return 1;                              // trending better → Improving
  }
  if(a<=2) return 1;                                 // one good check → Improving
  return 0;                                          // otherwise → Treating
}
function _mrrJourneyHtml(rd){
  if(!rd) return '';
  var pid=(rd.activePhase||rd.startingPhase||'p1');
  var pnum=pid.replace('p','');
  var pname=t('myr_ph'+pnum)||'';
  var _recAct=!!rd.inRecoveryMode;
  var _recJ=(!_recAct&&rd.recoveryReturn&&rd.recoveryReturn.targetPid)?rd.recoveryReturn.targetPid:null;
  var _phDispStr=pname+' · '+t('myr_phase_label')+' '+((typeof _phDisp==='function')?_phDisp(pid):pnum);
  var _phaseDisp=_recAct?_mrrL('🤍 Recovery','🤍 ฟื้นฟู'):(_recJ?('🤍 '+_phDispStr):_phDispStr);
  var working;
  if(pid==='p1') working=_mrrL('Barrier repair','ซ่อมเกราะผิว');
  else if(pid==='p2') working=_mrrL('Hydration','เติมความชุ่มชื้น');
  else if(pid==='p3'){
    var f3=rd.p3Focus||((typeof _inferP3Focus==='function'&&rd.answers)?_inferP3Focus(rd.answers):'clarity');
    working=(f3==='tone')?_mrrL('Even tone — dark marks','ผิวสม่ำเสมอ — จุดด่างดำ')
           :(f3==='renew')?_mrrL('Texture & aging','ผิวเรียบเนียน & ริ้วรอย')
           :_mrrL('Clarity — breakouts','ลดสิว & รูขุมขน');
  } else {
    var f4=rd.p4Focus||'aging';
    working=(f4==='barrier')?_mrrL('Barrier maintenance','ดูแลเกราะผิว')
           :(f4==='glow')?_mrrL('Glow & clarity','ผิวกระจ่างใส')
           :_mrrL('Firmness & aging','ความกระชับ & ริ้วรอย');
  }
  if(_recAct)working=_mrrL('Barrier reset · progress paused','รีเซ็ตเกราะผิว · หยุดนับความคืบหน้า');
  else if(_recJ){ var _tn=t('myr_ph'+_recJ.replace('p',''))||_mrrL('Ease-in','ค่อยๆ เริ่ม'); working=_mrrL('Recovery journey → ','ฟื้นฟูกลับสู่ ')+_tn; }
  var stages=[_mrrL('Treating','กำลังรักษา'),_mrrL('Improving','กำลังดีขึ้น'),_mrrL('Controlled','ควบคุมได้'),_mrrL('Maintain','คงสภาพ')];
  var active=_journeyStage(rd);
  var segs='',labs='';
  for(var i=0;i<4;i++){
    segs+='<span class="gp-seg'+(i<=active?' done':'')+(i===active?' active':'')+'"></span>';
    labs+='<span class="gp-seg-label'+(i===active?' active':'')+'">'+stages[i]+'</span>';
  }
  return '<div class="gp-journey">'
    +'<div class="gp-journey-head"><span class="gp-journey-star">✦</span>'
      +'<span class="gp-journey-title">'+_mrrL('Your journey','เส้นทางผิวของคุณ')+'</span></div>'
    +'<div class="gp-journey-tiles">'
      +'<div class="gp-jtile"><div class="gp-jtile-k">'+_mrrL('Phase','เฟส')+'</div><div class="gp-jtile-v">'+_phaseDisp+'</div></div>'
      +'<div class="gp-jtile"><div class="gp-jtile-k">'+_mrrL('Working on','กำลังดูแล')+'</div><div class="gp-jtile-v">'+working+'</div></div>'
    +'</div>'
    +'<div class="gp-journey-goinglbl">'+_mrrL("How it's going","เป็นอย่างไรบ้าง")+'</div>'
    +'<div class="gp-seg-track">'+segs+'</div><div class="gp-seg-labels">'+labs+'</div>'
    +'<div class="gp-journey-note">✧ '+_mrrL("We'll track your progress from your weekly check-ins.","เราจะติดตามความคืบหน้าจากการเช็คอินของคุณ")+'</div>'
  +'</div>';
}
function _wscToggle(el){var w=el.closest('.wsc');if(w)w.classList.toggle('wsc-collapsed');}
function _mrrWscCard(rd){
  var hist=(rd&&rd.wscHistory)||[];
  var rid=(rd&&rd.id)||'';
  // Weekly check-in is gated to every 7 days (_wscIsDue). When it's not due yet, show a disabled
  // "next check" pill instead of an always-clickable button — missed DAILY check-ins don't count
  // toward the weekly clock; a real gap routes to the catch-up re-sync below.
  var _wDue=(typeof _wscIsDue==='function')?_wscIsDue(rid):true;
  var _wLeft=(typeof _wscDaysLeft==='function')?_wscDaysLeft(rid):0;
  var _wBtn=_wDue
    ? '<button class="wsc-btn" onclick="openWscSheet(\''+rid+'\')">'+t('myr_wsc_cta')+' →</button>'
    : '<span class="wsc-btn wsc-btn-wait" aria-disabled="true">'+(_wLeft<=1?_mrrL('Next check tomorrow','เช็คครั้งต่อไปพรุ่งนี้'):_mrrL('Next check in '+_wLeft+' days','เช็คครั้งต่อไปใน '+_wLeft+' วัน'))+'</span>';
  var head='<div class="wsc-head" onclick="_wscToggle(this)"><span class="wsc-chevron"></span><div class="wsc-title">◇ '+t('myr_wsc_title')+'</div>'+_wBtn+'</div>';
  // Missed-days handling. A real gap (≥3 missed daily check-ins) routes to the catch-up re-sync —
  // it resets the weekly clock AND re-baselines progress to how the skin is NOW. A short 1–2 day
  // gap keeps the gentle passive note.
  var _missed=(typeof _getMissedDays==='function'&&rd)?_getMissedDays(rd):0;
  var _doneToday=(typeof _hasCheckedInToday==='function'&&rd)?_hasCheckedInToday(rd):false;
  var missedHtml='';
  if(!_doneToday&&_missed>=3){
    missedHtml='<div class="wsc-catchup"><div class="wsc-catchup-txt">'+_mrrL("You've missed "+_missed+" days — how's your skin right now?","คุณห่างหายไป "+_missed+" วัน — ตอนนี้ผิวเป็นอย่างไรบ้าง?")+'</div><button class="wsc-catchup-btn" onclick="openCatchupSheet(\''+rid+'\')">'+_mrrL('Re-sync my skin','ซิงค์ผิวใหม่')+' →</button></div>';
  } else if(!_doneToday&&_missed>=1){
    missedHtml='<div class="wsc-missed">'+(_missed===1?t6('checkin_missed_1'):t6('checkin_missed_n').replace('{n}',_missed))+'</div>';
  }
  var streak=(typeof _getCheckinStreak==='function')?_getCheckinStreak(rd):0;
  var last,prev=null,baselineMode=false;
  if(hist.length){ last=hist[hist.length-1]; prev=hist.length>1?hist[hist.length-2]:null; }
  else {
    var _bl=(typeof _wscBaselineFromAnswers==='function')?_wscBaselineFromAnswers(rd):null;
    if(!_bl){ return '<div class="wsc wsc-collapsed" style="position:relative;overflow:hidden">'+'<div class="gp-journey-depth"></div>'+'<div class="gp-journey-shimmer"></div>'+head+'<div class="wsc-body">'+_mrrJourneyHtml(rd)+missedHtml+'<div class="wsc-insight">'+t('myr_wsc_empty')+'</div></div></div>'; }
    last=_bl; baselineMode=true;
  }
  var hyd=_mrrWscMetric(last.q1,['Hydrated','Slightly dry','Dry']);
  var sen=_mrrWscMetric(last.q2,['Low','Mild','High']);
  var brk=_mrrWscMetric(last.q3,['Clear','A few','Active']);
  function trend(cur,key){if(cur.rank===null)return '';if(!prev)return '<div class="wsc-d neu">· baseline</div>';var pm=_mrrWscMetric(prev[key],['','','']);if(pm.rank===null)return '<div class="wsc-d neu">· baseline</div>';var d=cur.rank-pm.rank;return d>0?'<div class="wsc-d up">↑ improving</div>':d<0?'<div class="wsc-d bad">↓ watch</div>':'<div class="wsc-d neu">→ steady</div>';}
  // Status colours come from the canonical CSS family (--st-*-ink) rather than the
  // hardcoded #0E9F6E/#C2680E/#C0556B triad this used to carry — that was the third
  // of three parallel status systems, consolidated 2026-07-20. See design doc §2c.
  function colorOf(c){return c==='up'?'var(--st-ok-ink)':c==='warn'?'var(--st-warn-ink)':c==='bad'?'var(--st-bad-ink)':'var(--ink3)';}
  // Numeric value maps (rank 2=best,1=mid,0=low) — preview-style numbers derived from the check-in answer.
  var _HYD={2:'88',1:'64',0:'40'},_BRK={2:'1',1:'4',0:'7'};
  function numCell(metric,label,key,map,unit){var v=(metric.rank===null)?null:map[metric.rank];var n=(v==null)?'<div class="wsc-n sm">—</div>':'<div class="wsc-n">'+v+'<span>'+unit+'</span></div>';return '<div class="wsc-stat">'+n+'<div class="wsc-l">'+label+'</div>'+trend(metric,key)+'</div>';}
  function wordCell(metric,label,key){return '<div class="wsc-stat"><div class="wsc-n sm" style="color:'+colorOf(metric.cls)+'">'+metric.txt+'</div><div class="wsc-l">'+label+'</div>'+trend(metric,key)+'</div>';}
  var cons='<div class="wsc-stat"><div class="wsc-n">'+streak+'<span>/7</span></div><div class="wsc-l">'+t('myr_wsc_consistency')+'</div><div class="wsc-d '+(streak>=5?'up':streak>=3?'warn':'neu')+'">'+(streak>=5?'↑ strong':streak>=1?'→ keep going':'start a streak')+'</div></div>';
  var insight=baselineMode?('<b>'+_mrrL('From your skin assessment','จากการประเมินผิวของคุณ')+'</b> '+_mrrL('Check in weekly to track how your skin changes.','เช็คอินทุกสัปดาห์เพื่อติดตามการเปลี่ยนแปลงของผิว')):_mrrWscInsight(last.score);
  return '<div class="wsc wsc-collapsed" style="position:relative;overflow:hidden">'+'<div class="gp-journey-depth"></div>'+'<div class="gp-journey-shimmer"></div>'+head+'<div class="wsc-body">'+_mrrJourneyHtml(rd)+missedHtml+'<div class="wsc-stats">'+wordCell(hyd,t('myr_wsc_hydration'),'q1')+wordCell(brk,t('myr_wsc_breakouts'),'q3')+cons+wordCell(sen,t('myr_wsc_sensitivity'),'q2')+'</div>'+(insight?'<div class="wsc-insight">'+insight+'</div>':'')+'</div></div>';
}
function _mrrShell(parts,recsHtml,emergHtml,switcherHtml,actionsHtml,rd){
  var id=parts.cardId;
  return (switcherHtml||'')+_mrrWscCard(rd)+
    '<div class="mrr-tabs">'+
      '<button class="mrr-tab active" onclick="mrrTab(this,\''+id+'\',0)">'+t('myr_tab_routine')+'</button>'+
      '<button class="mrr-tab" onclick="mrrTab(this,\''+id+'\',1)">'+t('myr_tab_safety')+'</button>'+
      '<button class="mrr-tab" onclick="mrrTab(this,\''+id+'\',2)">'+t('myr_tab_suggestions')+'</button>'+
      '<button class="mrr-tab" onclick="mrrTab(this,\''+id+'\',3)">'+t('myr_tab_emergency')+'</button>'+
    '</div>'+
    '<div class="mrr-pane active" data-mrr-pane="'+id+'-0">'+parts.card+'</div>'+
    '<div class="mrr-pane" data-mrr-pane="'+id+'-1"><div class="builder-card">'+(parts.analyses||'')+'</div></div>'+
    '<div class="mrr-pane" data-mrr-pane="'+id+'-2">'+(recsHtml||'')+'</div>'+
    '<div class="mrr-pane" data-mrr-pane="'+id+'-3">'+(emergHtml||'')+'</div>'+
    (actionsHtml||'');
}
// Reflow the engine's vertical step list into the preview's sidebar + detail glass panel.
// Moves the REAL .routine-step cards into the detail column (preserves amount guides / content);
// keeps warnings (.avoid-box / .info-box) below. Re-runs on every day/phase render.
function _mrrEsc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function _mrrL(en,th){return (typeof LANG!=='undefined'&&LANG==='th')?th:en;}
function _mrrTag(type){
  var EN={n:'✓ Safe',re:'✓ Safe',ac:'Active',rt:'Retinal'},TH={n:'✓ ปลอดภัย',re:'✓ ปลอดภัย',ac:'แอคทีฟ',rt:'เรตินัล'};
  var m=(typeof LANG!=='undefined'&&LANG==='th')?TH:EN;return m[type]||'';
}
// Map a real product (matched by display name) to a clean step-category label like the preview
// ("Oil Cleanser", "Toner", "Serum"…). Active/retinal nights override to Exfoliation / Retinal.
var _mrrProdMap=null;
function _mrrProd(name){
  if(!_mrrProdMap){_mrrProdMap={};if(typeof PRODUCT_DB!=='undefined')PRODUCT_DB.forEach(function(p){_mrrProdMap[(p.name||'').trim()]=p;});}
  return _mrrProdMap[(name||'').trim()]||null;
}
function _mrrCat(name,type){
  if(type==='rt')return _mrrL('Retinal','เรตินัล');
  if(type==='ac')return _mrrL('Exfoliation','ผลัดเซลล์ผิว');
  var p=_mrrProd(name);
  var c=(p&&typeof normalizedCategory==='function')?(normalizedCategory(p)||'').toLowerCase():'';
  if(!c)return '';
  if(/cleansing oil|cleansing balm|oil cleanser/.test(c))return _mrrL('Oil Cleanser','ออยล์เคลนเซอร์');
  if(/cleanser|cleansing/.test(c))return _mrrL('Water Cleanser','คลีนเซอร์');
  if(/toner pad/.test(c))return _mrrL('Toner Pad','โทนเนอร์แพด');
  if(/toner/.test(c))return _mrrL('Toner','โทนเนอร์');
  if(/essence/.test(c))return _mrrL('Essence','เอสเซนส์');
  if(/eye/.test(c))return _mrrL('Eye Cream','อายครีม');
  if(/serum|ampoule/.test(c))return _mrrL('Serum','เซรั่ม');
  if(/sunscreen|spf|\bsun\b/.test(c))return _mrrL('Sunscreen','กันแดด');
  if(/sleeping|overnight/.test(c))return _mrrL('Sleeping Mask','สลีปปิ้งมาสก์');
  if(/sheet mask/.test(c))return _mrrL('Sheet Mask','ชีทมาสก์');
  if(/gel cream/.test(c))return _mrrL('Gel Cream','เจลครีม');
  if(/mist/.test(c))return _mrrL('Mist','มิสต์');
  if(/face oil|squalane|\boil\b/.test(c))return _mrrL('Face Oil','เฟเชียลออยล์');
  if(/moistur|cream|lotion/.test(c))return _mrrL('Moisturizer','มอยส์เจอไรเซอร์');
  if(/exfoli|peel|acid|aha|bha|pha/.test(c))return _mrrL('Exfoliation','ผลัดเซลล์ผิว');
  return '';
}
// A-6: small "dosage" line under the product (preview's "2–3 drops"). Uses a real product
// dosage field if it ever exists, else a clean amount hint by category. Placeholder until
// a real per-product dosage feature is built.
function _mrrDose(name,type){
  var p=_mrrProd(name);
  if(p&&(p.dosage||p.amount||p.dose||p.usage))return (p.dosage||p.amount||p.dose||p.usage);
  if(type==='rt')return _mrrL('pea-size','ขนาดเท่าถั่ว');
  var c=(p&&typeof normalizedCategory==='function')?(normalizedCategory(p)||'').toLowerCase():'';
  if(/cleansing oil|cleansing balm|oil cleanser/.test(c))return _mrrL('1–2 pumps','1–2 ปั๊ม');
  if(/cleanser|cleansing/.test(c))return _mrrL('massage 30s','นวด 30 วิ');
  if(/toner pad/.test(c))return _mrrL('1 pad','1 แผ่น');
  if(/toner/.test(c))return _mrrL('pat in 2–3 layers','ตบ 2–3 ชั้น');
  if(/essence/.test(c))return _mrrL('pat in','ตบให้ซึม');
  if(/eye/.test(c))return _mrrL('tap gently','แตะเบา ๆ');
  if(/serum|ampoule/.test(c))return _mrrL('2–3 drops','2–3 หยด');
  if(/sunscreen|spf/.test(c))return _mrrL('2 finger lengths','2 ข้อนิ้ว');
  if(/sleeping|overnight/.test(c))return _mrrL('thin layer','ชั้นบาง ๆ');
  if(/mist/.test(c))return _mrrL('2 light passes','พ่น 2 ครั้ง');
  if(/gel cream/.test(c))return _mrrL('thin layer','ชั้นบาง ๆ');
  if(/face oil|squalane/.test(c))return _mrrL('1–2 drops','1–2 หยด');
  if(/moistur|cream|lotion/.test(c))return _mrrL('pea-size','ขนาดเท่าถั่ว');
  if(/exfoli|peel|acid|aha|bha|pha/.test(c))return _mrrL('thin layer','ชั้นบาง ๆ');
  return _mrrL('as needed','ตามต้องการ');
}
// Rebuild the engine's vertical step list into the preview's exact sidebar + glass detail.
// Reads the REAL .routine-step data (emoji / product / brand / how-to note / step type) and
// re-renders it as the preview's clickable step list + premium .prod product card.
// Keeps warnings (.avoid-box / .info-box) below. Re-runs on every day/phase render.
function _mrrReflowOne(container,label){
  if(!container||container.querySelector('.mrr-stepwrap'))return;
  var steps=[].slice.call(container.querySelectorAll('.routine-step'));
  if(steps.length<2)return;
  var notes=[].slice.call(container.children).filter(function(c){return c.classList&&(c.classList.contains('avoid-box')||c.classList.contains('info-box')||c.classList.contains('skin-note'));});
  // Extract structured data from each engine .routine-step
  var data=steps.map(function(st,i){
    var emojiEl=st.querySelector('.rs-emoji'),nmEl=st.querySelector('.rs-name'),brEl=st.querySelector('.rs-brand'),ntEl=st.querySelector('.rs-note'),numEl=st.querySelector('.rs-num');
    var type='n';if(numEl){['re','ac','rt'].forEach(function(c){if(numEl.classList.contains(c))type=c;});}
    return {
      emoji:emojiEl?emojiEl.innerHTML.trim():'',
      name:nmEl?nmEl.textContent.trim():('Step '+(i+1)),
      brand:brEl?brEl.textContent.trim():'',
      note:ntEl?ntEl.textContent.trim():'',
      type:type
    };
  });
  var tagCls={n:'safe',re:'safe',ac:'dev',rt:'ret'};
  var wrap=document.createElement('div');wrap.className='mrr-stepwrap';
  // Per-phase accent rim (evening only — read the enclosing phase panel)
  var pp=container.closest('.phase-panel');var pid=pp&&pp.getAttribute('data-pid');
  if(pid)wrap.classList.add('pa-'+pid);
  // A-2: whole-routine "done today" → show the preview's green ✓ on each step (real check-in state)
  // F3: the tick must describe the night being VIEWED. This used to call _hasCheckedInToday(),
  // so browsing to a future date rendered every step pre-ticked - claiming a night that has not
  // happened yet was already done. Read the selected date's own completion instead.
  var _cardEl=container.closest('.builder-card'),_cid=_cardEl&&_cardEl.getAttribute('data-card-id'),doneToday=false;
  if(_cid){
    var _rid=_cid.replace(/^gc-/,'');
    var _rr=(typeof getSavedRoutines==='function')&&getSavedRoutines().find(function(x){return x.id===_rid;});
    var _iso=(typeof _gpCardDateISO==='function')?_gpCardDateISO(_cardEl):null;
    if(_rr) doneToday=(typeof _hasCheckedInOn==='function'&&_iso)
      ? _hasCheckedInOn(_rr,_iso)
      : ((typeof _hasCheckedInToday==='function')?_hasCheckedInToday(_rr):false);
  }
  var side=document.createElement('div');side.className='mrr-side';
  var lbl=document.createElement('div');lbl.className='mrr-sidelabel';
  lbl.textContent=label+' — '+steps.length+' '+(t('myr_steps_word')||'steps');
  side.appendChild(lbl);
  var detail=document.createElement('div');detail.className='mrr-detailcol';
  data.forEach(function(d,i){
    var tagTxt=_mrrTag(d.type),tag=tagTxt?'<span class="mrr-ptag '+tagCls[d.type]+'">'+tagTxt+'</span>':'';
    var cat=_mrrCat(d.name,d.type);
    var headTitle=cat||d.name;                          // clean step-category label (preview), fallback to product
    var prodLine=d.brand?(d.brand+' '+d.name):d.name;   // the real product, brand + name (preview's sub line)
    // sidebar item: "N. Category" + product underneath (preview layout)
    var it=document.createElement('div');it.className='mrr-stepitem'+(i===0?' active':'')+(doneToday?' done':'');
    it.innerHTML='<div class="mrr-stepnum">'+(doneToday?'✓':(i+1))+'</div><div><div class="mrr-sititle">'+(i+1)+'. '+_mrrEsc(headTitle)+'</div><div class="mrr-sisub">'+_mrrEsc(prodLine)+'</div></div>';
    // detail: "Step N · Category" headline (+tag), instruction sub, then the real product card
    var det=document.createElement('div');det.className='mrr-detstep';det.style.display=(i===0)?'':'none';
    var stepLabel=_mrrL('Step ','ขั้นที่ ')+(i+1)+' · ';
    var html='<div class="mrr-detmain">'+stepLabel+_mrrEsc(headTitle)+'</div>'+
      (d.note?'<div class="mrr-detsub">'+_mrrEsc(d.note)+'</div>':'')+
      '<div class="mrr-prod"><div class="mrr-prod-e">'+d.emoji+'</div><div>'+
        '<div class="mrr-prod-n">'+_mrrEsc(prodLine)+'</div>'+
        '<div class="mrr-prod-m">'+_mrrEsc(_mrrDose(d.name,d.type))+'</div>'+
      '</div>'+tag+'</div>';
    det.innerHTML=html;
    detail.appendChild(det);
    it.addEventListener('click',function(){
      side.querySelectorAll('.mrr-stepitem').forEach(function(x){x.classList.remove('active');});
      it.classList.add('active');
      var all=detail.querySelectorAll('.mrr-detstep');
      for(var j=0;j<all.length;j++){all[j].style.display=(j===i)?'':'none';}
    });
    side.appendChild(it);
  });
  wrap.appendChild(side);wrap.appendChild(detail);
  container.innerHTML='';
  container.appendChild(wrap);
  notes.forEach(function(n){container.appendChild(n);});
}
function _mrrReflowSteps(card){
  if(!card)return;
  _mrrNightcap(card);
  // Evening (night) routine
  var body=card.querySelector('.day-panel.active .day-card-body')||card.querySelector('.day-card-body');
  if(body)_mrrReflowOne(body,_mrrL('Evening Routine','รูทีนกลางคืน'));
  // Morning routine — reflow each of the 3 mode panels (Barrier / Normal / Makeup Prep)
  card.querySelectorAll('.morning-phase-panel').forEach(function(p){
    _mrrReflowOne(p,_mrrL('Morning Routine','รูทีนเช้า'));
  });
  // The steps card (.mrr-stepwrap) was just (re)built here — this is the authoritative
  // moment to size the lock overlay to it. _mrrUpdateChrome's earlier rAF can fire before
  // this reflow runs, finding no card, so we re-anchor here once the card truly exists.
  if(typeof _mrrPositionLock==='function' && card.querySelector('.mrr-steps-wrap.locked')){
    _mrrPositionLock(card);
  }
}
// Add the "· Ice Crystal" sub-chip to the native phase hero's tag (preview look).
function _mrrFixHero(card){
  if(!card)return;
  var hero=card.querySelector('.active-phase-area .phase-hero-box')||card.querySelector('.phase-panel .phase-hero-box');
  if(!hero)return;
  if(hero.classList.contains('rec-pearl'))return; // recovery mode manages its own tag
  var tag=hero.querySelector('.ph-tag');
  if(!tag||tag.querySelector('.mrr-crystal'))return;
  var m=hero.className.match(/\bp(ei|[1-4])\b/);
  if(!m)return;
  var chip=document.createElement('span');chip.className='mrr-crystal';chip.textContent=t('myr_crystal'+m[1]);
  tag.appendChild(document.createTextNode(' · '));   // A-4: "Phase 1 · ICE CRYSTAL" separator like the preview
  tag.appendChild(chip);
}
// ── Phase sub-state guide: skin-aware coaching suffix (UI/TEXT ONLY — engine untouched) ──
// Picks ONE clause by priority based on the user's profile + live state. '' when resilient.
function _skinAwareTipSuffix(r){
  if(!r)return '';
  var a=r.answers||{};
  // 1) reacting NOW — live signal (recovery mode or recent weekly check-in score >= 3)
  var reacting=!!r.inRecoveryMode;
  if(!reacting && r.wscHistory && r.wscHistory.length){
    var last=r.wscHistory[r.wscHistory.length-1];
    if(last && typeof last.score==='number' && last.score>=3) reacting=true;
  }
  if(reacting) return ' '+t('js_skin_mod_reacting');
  // 2) fragile / sensitive / reactive / rosacea
  if(typeof _isFragileProfile==='function' && _isFragileProfile(a)) return ' '+t('js_skin_mod_fragile');
  var st=Array.isArray(a.skinTypes)?a.skinTypes:[];
  var has=function(tok){return st.indexOf(t(tok))!==-1;};
  // 3) acne-prone / congested
  if(has('o_acneprone')||has('o_congested')) return ' '+t('js_skin_mod_acne');
  // 4) high redness / rosacea
  if(a.redness===t('o_high')||has('o_rosacea')) return ' '+t('js_skin_mod_redness');
  // 5) dehydrated / dry
  if(has('o_dehydrated')||has('o_dry')) return ' '+t('js_skin_mod_dehydrated');
  return '';
}
// Adds the sub-state chip to the hero tag + the skin-aware guide tip under the phase title.
function _mrrSubState(card){
  if(!card)return;
  var hero=card.querySelector('.active-phase-area .phase-hero-box')||card.querySelector('.phase-panel.active .phase-hero-box')||card.querySelector('.phase-panel .phase-hero-box');
  if(!hero)return;
  var tag=hero.querySelector('.ph-tag'), title=hero.querySelector('.ph-title');
  if(!tag||!title)return;
  var rid=card.dataset.cardId&&card.dataset.cardId.replace('gc-','');
  var r=rid?getSavedRoutines().find(function(x){return x.id===rid;}):null;
  if(!r)return;
  var pid=r.activePhase||'p1';
  // Only show on the user's ACTUAL current phase — not when previewing another phase tab.
  var heroM=hero.className.match(/\bp(ei|[1-4])\b/);
  if(heroM && ('p'+heroM[1])!==pid){
    var st1=hero.querySelector('.mrr-substate-tip'); if(st1)st1.remove();
    var st2=hero.querySelector('.ph-tag .mrr-substate'); if(st2)st2.remove();
    return;
  }
  var startD=r.phaseStartedAt||r.createdAt; if(!startD)return;
  var days=Math.max(1,Math.floor((Date.now()-new Date(startD).getTime())/86400000)+1);
  var focus=(pid==='p4')?(r.p4Focus||'aging'):undefined;
  var label=_getPhaseSubState(pid,days,focus);
  if(!label||label===t('js_stable'))return;  // mirror existing badge guard
  if(!tag.querySelector('.mrr-substate')){
    var chip=document.createElement('span');chip.className='mrr-substate';chip.textContent=label;
    tag.appendChild(document.createTextNode(' · '));tag.appendChild(chip);
  }
  var base=_getPhaseSubStateTip(pid,days,focus)||'';
  var sfx=_skinAwareTipSuffix(r); if(sfx)sfx=sfx.replace(/^\s+/,'');
  var tip=sfx?(base?base+'. '+sfx:sfx):base;
  var old=hero.querySelector('.mrr-substate-tip'); if(old)old.remove();
  if(tip && tip.trim()){
    var line=document.createElement('div');line.className='mrr-substate-tip';
    line.appendChild(document.createTextNode('✦ '+tip.trim()));
    title.insertAdjacentElement('afterend',line);
  }
}
// A-3: reformat the engine day header into the preview's one-line nightcap
// "Mon · 💧 Hydration night — {goal}". Night type read from the engine's day badges (by class).
function _mrrNightType(head){
  if(head.querySelector('.dbadge.recovery'))return _mrrL('🌿 Barrier Recovery','🌿 ฟื้นฟูเกราะผิว');
  if(head.querySelector('.dbadge.retinal'))return '🌙 Retinal';
  if(head.querySelector('.dbadge.device'))return '💡 Device';
  var act=head.querySelector('.dbadge.actives');
  if(act)return (act.textContent.trim()||'Treatment');   // BHA / AHA / Azelaic / Peel
  return '💧 Hydration';
}
function _mrrNightcap(card){
  if(!card)return;
  var head=card.querySelector('.day-panel.active .day-card-head')||card.querySelector('.day-card-head');
  if(!head||head.getAttribute('data-mrr-cap'))return;
  var dayBtn=card.querySelector('.day-nav .day-btn.active');
  var shortDay=dayBtn?(dayBtn.getAttribute('data-day')||''):'';
  var goalEl=head.querySelector('.day-goal');
  var goal=goalEl?goalEl.textContent.replace(/^[^A-Za-zก-๙]+/,'').trim():'';
  var type=_mrrNightType(head);
  head.setAttribute('data-mrr-cap','1');
  head.innerHTML='<div class="mrr-nightcap"><b>'+_mrrEsc(shortDay)+' · '+type+' '+_mrrL('night','ไนท์')+'</b>'+(goal?' — '+_mrrEsc(goal):'')+'</div>';
}
// Strip the night-type emoji badges off day chips so they're plain like the preview.
function _mrrCleanDays(card){
  card.querySelectorAll('.day-nav .day-btn[data-day]').forEach(function(b){
    var d=b.dataset.day; if(d && b.textContent.trim()!==d) b.textContent=d;
  });
}
// Match the preview header: "Your <Phase> routine" + "Saved & synced · last updated".
function _mrrUpdateHeader(routine,switcherHTML){
  var head=document.querySelector('#page-myroutine .section-head'); if(!head)return;
  // One-time: split the header into a left text column + right switcher slot (preview layout)
  if(!head.classList.contains('mrr-head-flex')){
    head.classList.add('mrr-head-flex');
    var left=document.createElement('div'); left.className='mrr-head-left';
    while(head.firstChild){ left.appendChild(head.firstChild); }
    head.appendChild(left);
    var right=document.createElement('div'); right.className='mrr-head-right'; head.appendChild(right);
  }
  var eyebrow=head.querySelector('.gp-eyebrow'), title=head.querySelector('.section-title'), sub=head.querySelector('.section-sub');
  var pid=(routine&&(routine.startingPhase||routine.activePhase))||'p1';
  var pname=t('myr_ph'+pid.replace('p',''))||'';
  if(title){ title.removeAttribute('data-i18n'); title.innerHTML=(t('myr_routine_title')||'Your <em>{p}</em> routine').replace('{p}',pname); }
  if(eyebrow){ eyebrow.removeAttribute('data-i18n'); eyebrow.innerHTML='<span class="gp-eyebrow-dot"></span>'+t('myr_eyebrow'); }
  if(sub){ sub.removeAttribute('data-i18n'); var d=routine&&(routine.updatedAt||routine.createdAt); sub.innerHTML=t('myr_synced')+(d?' · '+t('myr_last_updated')+' '+new Date(d).toLocaleDateString():''); }
  var right=head.querySelector('.mrr-head-right'); if(right) right.innerHTML=switcherHTML||'';
}
/* Re-point the evening step ticks at whichever date is currently on screen.
   _mrrReflowOne bails out as soon as a .mrr-stepwrap exists, so re-running the reflow after a
   date change is a no-op and the ticks stayed on the previously viewed night. Updating them in
   place is also cheaper than tearing the card down and avoids a visible rebuild flicker. */
function _mrrSyncStepTicks(card){
  if(!card)return;
  var cid=card.getAttribute('data-card-id'); if(!cid||cid==='gc-draft')return;
  var rid=cid.replace(/^gc-/,'');
  var r=(typeof getSavedRoutines==='function')&&getSavedRoutines().find(function(x){return x.id===rid;});
  if(!r)return;
  var iso=(typeof _gpCardDateISO==='function')?_gpCardDateISO(card):null;
  var done=!!(iso&&typeof _hasCheckedInOn==='function'&&_hasCheckedInOn(r,iso));
  card.querySelectorAll('.mrr-evening .mrr-stepitem').forEach(function(it,i){
    if(done)it.classList.add('done'); else it.classList.remove('done');
    var num=it.querySelector('.mrr-stepnum');
    if(num)num.textContent=done?'\u2713':String(i+1);
  });
}
function _mrrSyncStepTicksAll(){
  document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(_mrrSyncStepTicks);
}
// ── Builder result (qv-wrap) step reflow ──
// Applies _mrrReflowOne to step containers inside the quiz-result .qv-wrap,
// giving the builder result the same sidebar+detail step panel as My Routine.
function _qvReflowSteps(){
  var qv=document.querySelector('.qv-wrap');if(!qv)return;
  // Evening (night) routine — find the active day-panel's body, or any day-card-body
  var body=qv.querySelector('.day-panel.active .day-card-body')||qv.querySelector('.day-card-body');
  if(body)_mrrReflowOne(body,_mrrL('Evening Routine','รูทีนกลางคืน'));
  // Morning routine — reflow each mode panel (Barrier / Normal / Makeup Prep)
  qv.querySelectorAll('.morning-phase-panel').forEach(function(p){
    _mrrReflowOne(p,_mrrL('Morning Routine','รูทีนเช้า'));
  });
}
function _mrrReflowAll(){
  if(!document.getElementById('page-myroutine'))return;
  document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(function(card){_mrrReflowSteps(card);_mrrSyncStepTicks(card);_mrrFixHero(card);_mrrSubState(card);_mrrCleanDays(card);});
  // Re-anchor every locked overlay AFTER _mrrFixHero/_mrrCleanDays have mutated the hero/day
  // rows above the card — otherwise the overlay was measured against a pre-mutation card
  // position and ends up ~20px taller, overhanging below the card as a frosted band.
  function _repositionAllLocks(){
    document.querySelectorAll('#page-myroutine .builder-card').forEach(function(card){
      if(typeof _mrrPositionLock==='function' && card.querySelector('.mrr-steps-wrap.locked'))_mrrPositionLock(card);
    });
  }
  requestAnimationFrame(_repositionAllLocks);
  setTimeout(_repositionAllLocks,160); // safety net for late layout (fonts/images)
}
function renderMyRoutines(){
  const c=document.getElementById('myroutine-content');if(!c)return;
  const routines=getSavedRoutines();

  // CASE 3: truly empty
  if(!routines.length&&!(builderState.routineData&&(builderState.selectedIds||[]).length)){
    c.innerHTML=`
      <div class="empty-saved">
        <div style="font-size:2.6rem;margin-bottom:14px">💾</div>
        <div style="font-family:'Playfair Display',serif;font-size:1.2rem;margin-bottom:8px;color:var(--ink)">${t('myr_empty_title')}</div>
        <div style="margin-bottom:18px">${t('myr_empty_body')}</div>
        <button class="btn btn-rose" onclick="showPage('builder',null);initBuilder()">${t('myr_empty_cta')}</button>
        <div style="margin-top:14px"><button onclick="triggerImport()" style="background:none;border:1px solid rgba(201,206,216,0.6);color:var(--ink2);padding:9px 18px;border-radius:100px;font-size:.8rem;font-weight:600;cursor:pointer">⤒ ${_mrrL('Import a saved routine','นำเข้ารูทีนที่บันทึกไว้')}</button></div>
      </div>`;
    return;
  }

  // CASE 2: no saved routines but an unsaved freshly-built one exists
  if(!routines.length&&builderState.routineData&&(builderState.selectedIds||[]).length){
    const rd=builderState.routineData;
    const _unsavedBanner=`
      <div class="info-box rose" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <span>${t('myr_unsaved_banner')}</span>
        <button class="btn btn-rose btn-sm" onclick="saveCurrentRoutine()">${t('myr_unsaved_save')}</button>
      </div>`;
    const _parts=renderRoutineResultBody(rd,false,true);
    c.innerHTML=_unsavedBanner+_mrrShell(_parts,renderRecommendationsHTML(rd),renderPersonalizedEmergencyHTML(rd),'','',rd);
    attachDayInteractions();
    _mrrUpdateHeader(rd);
    return;
  }

  // CASE 1: one or more saved routines. Decide which to display.
  let selectedId=myRoutineState.selectedId||getCurrentRoutineId();
  if(!selectedId||!routines.find(r=>r.id===selectedId)){
    // Default to most recently updated
    const sorted=routines.slice().sort((a,b)=>new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt));
    selectedId=sorted[0].id;
  }
  myRoutineState.selectedId=selectedId;
  setCurrentRoutineId(selectedId);
  const current=routines.find(r=>r.id===selectedId);

  // Routine selector chips — always show the user's actual saved routine(s) (preview always shows them)
  const selectorHTML=routines.length>=1?`
    <div class="myr-selector">
      <div class="myr-selector-label">${t('myr_select_label')}</div>
      <div class="myr-chips">
        ${routines.map(r=>`
          <button class="myr-chip ${r.id===selectedId?'active':''}" onclick="loadRoutine('${r.id}')">
            <span class="myr-chip-name">${(r.name||(typeof _mrrL==='function'?_mrrL('My Glowphase Routine','รูทีน Glowphase ของฉัน'):'My Glowphase Routine')).replace(/</g,'&lt;')}</span>
            <span class="myr-chip-meta">${r.phases||1} ${_mrrL('phases','เฟส')} · ${(r.selectedIds||[]).length} ${_mrrL('products','ผลิตภัณฑ์')}</span>
          </button>
        `).join('')}
      </div>
    </div>`:'';

  // Action bar for the currently displayed routine
  const _escQ=(current.name||'').replace(/'/g,"\\'");
  const _thF=(typeof LANG!=='undefined'&&LANG==='th');
  const _aL={edit:_thF?'แก้ไข':'Edit products',rebuild:_thF?'สร้างใหม่':'Rebuild',rename:_thF?'เปลี่ยนชื่อ':'Rename',del:_thF?'ลบ':'Delete',exp:_thF?'ส่งออก':'Export',imp:_thF?'นำเข้า':'Import'};
  const actionsHTML=`
    <div class="mrr-actbar">
      <div class="mrr-actgrp">
        <button class="mrr-actbtn" onclick="editRoutine('${current.id}')">✎ ${_aL.edit}</button>
        <button class="mrr-actbtn" onclick="rebuildRoutine('${current.id}')">↻ ${_aL.rebuild}</button>
        <button class="mrr-actbtn" onclick="openRenameModal('${current.id}','${_escQ}')">✦ ${_aL.rename}</button>
        <button class="mrr-actbtn danger" onclick="deleteRoutine('${current.id}')">🗑 ${_aL.del}</button>
      </div>
      <div class="mrr-actgrp">
        <button class="mrr-actbtn" onclick="exportRoutines()" title="${_thF?'ส่งออกเป็น JSON':'Export as JSON'}">⤓ ${_aL.exp}</button>
        <button class="mrr-actbtn" onclick="triggerImport()">⤒ ${_aL.imp}</button>
      </div>
    </div>`;

  const _parts=renderRoutineResultBody(current,false,true);
  c.innerHTML=_mrrShell(_parts,renderRecommendationsHTML(current),renderPersonalizedEmergencyHTML(current),'',actionsHTML,current);
  attachDayInteractions();
  _mrrUpdateHeader(current,selectorHTML);
}

/* Open a saved routine in the My Routine view (does NOT navigate to builder).
   This fixes the original bug where clicking "Open" sent the user back to the questionnaire. */
function loadRoutine(id){
  const r=getSavedRoutines().find(x=>x.id===id);
  if(!r)return;
  myRoutineState.selectedId=id;
  setCurrentRoutineId(id);
  renderMyRoutines();
}

/* Explicit "Edit Products" — loads the saved routine's selected products into the builder
   and jumps to the product selection step, NOT the questionnaire start.
   _preserveOnce is a one-shot guard: showPage('builder') invokes initBuilder() which would
   otherwise wipe the state we just seeded. The flag tells initBuilder to skip the reset
   for this single call, then clears itself so the normal "new routine" flow is unaffected. */
function editRoutine(id){
  const r=getSavedRoutines().find(x=>x.id===id);if(!r)return;
  builderState.answers=Object.assign({},r.answers||{});
  builderState.selectedIds=(r.selectedIds||[]).slice();
  builderState.routineData=Object.assign({},r);
  builderState.step=2; // product selection step
  // Also set qvState so quiz is "complete" (skip past all questions)
  if(r.answers && r.answers._qvAnswers){
    qvState={i:999,a:JSON.parse(JSON.stringify(r.answers._qvAnswers)),order:{}};
  } else {
    qvState={i:999,a:{},order:{}};
  }
  builderState._preserveOnce=true;     // guard initBuilder() against wiping our seeded state
  showPage('builder',null);
}

/* Explicit "Rebuild From Scratch" — preserves quiz answers so the user doesn't lose
   their skin profile, but resets product selection and routine data. */
function rebuildRoutine(id){
  const r=getSavedRoutines().find(x=>x.id===id);if(!r)return;
  builderState.answers=Object.assign({},r.answers||{});
  builderState.selectedIds=[];
  builderState.routineData=null;
  builderState.step=0;
  // Restore v2 quiz answers so the quiz starts with old data pre-filled
  if(r.answers && r.answers._qvAnswers){
    qvState={i:0,a:JSON.parse(JSON.stringify(r.answers._qvAnswers)),order:{}};
  } else {
    qvState={i:0,a:{},order:{}};
  }
  builderState._preserveOnce=true;
  showPage('builder',null);
  renderBuilderStep();
}

function duplicateRoutine(id){const routines=getSavedRoutines();const r=routines.find(x=>x.id===id);if(!r)return;routines.push({...r,id:Date.now().toString(),name:(r.name||'Routine')+' (copy)',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});setSavedRoutines(routines);renderMyRoutines();}

function deleteRoutine(id){
  if(!confirm(t('myr_delete_confirm')))return;
  setSavedRoutines(getSavedRoutines().filter(r=>r.id!==id));
  // Clear the currently-selected pointer if it was this routine
  if(myRoutineState.selectedId===id)myRoutineState.selectedId=null;
  if(getCurrentRoutineId()===id)setCurrentRoutineId('');
  renderMyRoutines();
}

function openRenameModal(id,name){renameTargetId=id;document.getElementById('rename-input').value=name;document.getElementById('rename-modal').classList.add('open');}
function closeRenameModal(){document.getElementById('rename-modal').classList.remove('open');renameTargetId=null;}
function confirmRename(){if(!renameTargetId)return;const name=document.getElementById('rename-input').value.trim();if(!name)return;const routines=getSavedRoutines();const r=routines.find(x=>x.id===renameTargetId);if(r){r.name=name;r.updatedAt=new Date().toISOString();setSavedRoutines(routines);}closeRenameModal();renderMyRoutines();}

/* ═══════════════════════════════════════════════════════════
   RECOMMENDATIONS ENGINE
   Detects gaps in the user's selected products and recommends safe matches
   from the existing PRODUCT_DB only. Respects fragrance/alcohol/EO avoid
   preferences as hard filters. Designed to be skincare-safe: prefers gentle,
   barrier-friendly products for sensitive/rosacea-prone/damaged-barrier users.
   Uses isSunscreenProduct() so mislabeled SPFs are recognised correctly.
═══════════════════════════════════════════════════════════ */
function generateRecommendations(rd){
  const answers=rd.answers||{};
  const selectedIds=(rd.selectedIds||[]);
  const selected=PRODUCT_DB.filter(p=>selectedIds.includes(p.id));

  const skinTypes=answers.skinTypes||[];
  const goals=answers.goals||[];
  const sensitivity=answers.sensitivity||'';
  const barrier=answers.barrierCondition||'';
  const acneLevel=answers.acneLevel||'';
  const redness=answers.redness||'';
  const avoid=answers.avoidIngredients||[];
  const isSensitive=skinTypes.includes(t('o_sensitive'))||skinTypes.includes(t('o_rosacea'))||skinTypes.includes(t('o_reactive'))||sensitivity===t('o_high');
  const isAcneProne=skinTypes.includes(t('o_acneprone'))||acneLevel===t('o_moderate')||acneLevel===t('o_severe')||acneLevel===t('o_occasional');
  const isMature=skinTypes.includes(t('o_mature'));
  const isDamaged=skinTypes.includes(t('o_barrier'))||barrier===t('o_very_damaged')||barrier===t('o_slightly');
  const isDehydrated=skinTypes.includes(t('o_dehydrated'));
  const isHighRedness=redness===t('o_high')||redness===t('o_medium');
  const needsAntiAging=answers.agingConcerns===t('o_yes')||goals.some(g=>[t('g_antiaging'),t('g_elasticity'),t('g_fine_lines'),t('g_wrinkles')].includes(g));
  const wantsAcneSupport=goals.includes(t('g_acne'))||isAcneProne;
  const wantsCalm=goals.includes(t('g_calm'))||isHighRedness||isSensitive;
  const wantsBarrier=goals.includes(t('g_barrier'))||isDamaged;
  const wantsHydration=goals.includes(t('g_hydration'))||isDehydrated;
  const wantsPIH=goals.includes(t('g_pih'))||goals.includes(t('g_hyperpig'));
  const wantsComédoneSupport=goals.includes(t('g_comedones'))||skinTypes.includes(t('o_congested'));

  // Hard avoidance filter — never recommend anything the user explicitly excluded
  const userAvoidsFrag=avoid.includes(t('o_fragrance'));
  const userAvoidsAlc=avoid.includes(t('o_alcohol'));
  const userAvoidsEO=avoid.includes(t('o_eo'));
  const passesAvoid=(p)=>{
    if(userAvoidsFrag&&p.fragranceFree===false)return false;
    if(userAvoidsAlc&&p.alcoholFree===false)return false;
    if(userAvoidsEO&&p.eoFree===false)return false;
    if(selectedIds.includes(p.id))return false;
    return true;
  };
  // For sensitive/damaged-barrier users, prefer fully fragrance-free + alcohol-free + EO-free
  // even if user didn't explicitly avoid them. This is a skincare-safety override.
  const isGentle=(p)=>p.fragranceFree!==false&&p.alcoholFree!==false&&p.eoFree!==false;

  // Score products: higher = better match for user profile
  const scoreProduct=(p,context={})=>{
    let s=0;
    const ai=(p.activeIngredients||[]).map(x=>x.toLowerCase());
    const bestFor=(p.bestFor||'').toLowerCase();
    const desc=(p.description||'').toLowerCase();
    const dnc=(p.doNotCombine||'').toLowerCase();

    // Gentle bonus
    if(isGentle(p))s+=4;
    if(p.fragranceFree)s+=1;
    if(p.alcoholFree)s+=1;
    if(p.eoFree)s+=1;

    // Skincare-safety guard rails — penalize harsh products for vulnerable users
    if(isSensitive||isDamaged){
      // Avoid strong actives for compromised skin
      if(ai.includes('retinol')||ai.includes('retinal'))s-=8;
      if(ai.includes('aha'))s-=6;
      if(ai.includes('bha')&&context.category!=='acne-treatment')s-=3;
      if(bestFor.includes('not for sensitive')||bestFor.includes('resilient skin')||bestFor.includes('experienced users'))s-=15;
      if(dnc.includes('not for sensitive'))s-=10;
    }
    if(isAcneProne&&(bestFor.includes('dry, mature')&&!bestFor.includes('acne')))s-=3;

    // Match positives
    if(wantsCalm&&(ai.includes('centella')||desc.includes('soothing')||desc.includes('calm')||bestFor.includes('sensitive')||bestFor.includes('redness')))s+=6;
    if(wantsBarrier&&(ai.includes('ceramides')||desc.includes('barrier')||desc.includes('ceramide')))s+=6;
    if(wantsHydration&&ai.includes('hyaluronic acid'))s+=4;
    if(wantsAcneSupport&&(ai.includes('azelaic acid')||ai.includes('bha')||bestFor.includes('acne-prone')))s+=5;
    if(needsAntiAging&&(ai.includes('peptides')||ai.includes('pdrn')||ai.includes('retinal')||ai.includes('retinol')))s+=5;
    if(wantsPIH&&(ai.includes('arbutin')||ai.includes('vitamin c')||ai.includes('azelaic acid')||ai.includes('tranexamic acid')||desc.includes('brighten')||desc.includes('pih')))s+=4;

    // Best-for alignment
    if(skinTypes.includes(t('o_dry'))&&bestFor.includes('dry'))s+=2;
    if(skinTypes.includes(t('o_oily'))&&bestFor.includes('oily'))s+=2;
    if(skinTypes.includes(t('o_combo'))&&bestFor.includes('combination'))s+=2;
    if(isMature&&bestFor.includes('mature'))s+=3;
    if(isSensitive&&bestFor.includes('sensitive'))s+=4;
    return s;
  };

  const pick=(filterFn,context={})=>{
    const candidates=PRODUCT_DB.filter(p=>passesAvoid(p)&&filterFn(p));
    if(!candidates.length)return null;
    candidates.sort((a,b)=>scoreProduct(b,context)-scoreProduct(a,context));
    return candidates[0];
  };

  const hasCategory=(cat)=>selected.some(p=>normalizedCategory(p)===cat);
  const hasSunscreen=selected.some(p=>isSunscreenProduct(p));
  const recs=[];

  // RULE 1: No sunscreen — single highest-priority gap. SPF is non-negotiable.
  // Use isSunscreenProduct() so mislabeled SPFs still count toward "has SPF".
  if(!hasSunscreen){
    const spf=pick(p=>isSunscreenProduct(p),{category:'sunscreen'});
    if(spf)recs.push({product:spf,reason:t('rec_reason_no_spf'),supports:[t('g_barrier'),t('g_antiaging')],priority:1});
  }

  // RULE 2: No moisturizer — barrier cannot seal.
  // Exclude eye-area products: they're categorized as "moisturizer" in the DB but
  // an eye cream is NOT a face moisturizer. Skin-safety guard.
  if(!hasCategory('moisturizer')){
    const moist=pick(p=>normalizedCategory(p)==='moisturizer'&&!/eye/i.test(p.name||''),{category:'moisturizer'});
    if(moist)recs.push({product:moist,reason:t('rec_reason_no_moist'),supports:[t('g_barrier'),t('g_hydration')],priority:1});
  }

  // RULE 3: No cleanser
  if(!hasCategory('cleanser')){
    const cl=pick(p=>normalizedCategory(p)==='cleanser',{category:'cleanser'});
    if(cl)recs.push({product:cl,reason:t('rec_reason_no_cleanser'),supports:[t('g_barrier')],priority:2});
  }

  // RULE 4: No toner (hydration foundation)
  if(!hasCategory('toner')&&(wantsHydration||isDehydrated||isSensitive)){
    const tn=pick(p=>normalizedCategory(p)==='toner',{category:'toner'});
    if(tn)recs.push({product:tn,reason:t('rec_reason_no_toner'),supports:[t('g_hydration')],priority:3});
  }

  // RULE 5: Sensitive / redness without calming product
  if(wantsCalm&&!selected.some(p=>(p.activeIngredients||[]).includes('centella'))){
    const calm=pick(p=>(p.activeIngredients||[]).includes('centella')&&['serum','moisturizer','toner'].includes(normalizedCategory(p)),{category:'calming'});
    if(calm)recs.push({product:calm,reason:t('rec_reason_calming'),supports:[t('g_calm'),t('g_barrier')],priority:2});
  }

  // RULE 6: Acne-prone without acne support
  if(wantsAcneSupport&&!selected.some(p=>(p.activeIngredients||[]).some(ai=>['bha','azelaic acid'].includes(ai)))){
    const acne=pick(p=>{
      const ai=p.activeIngredients||[];
      const ok=ai.includes('azelaic acid')||(ai.includes('bha')&&normalizedCategory(p)!=='cleanser');
      // For sensitive users, prefer azelaic over BHA (gentler)
      if(isSensitive)return ai.includes('azelaic acid');
      return ok;
    },{category:'acne-treatment'});
    if(acne)recs.push({product:acne,reason:t('rec_reason_acne'),supports:[t('g_acne'),t('g_pih')],priority:2,caution:isSensitive?t('caution_acne_start'):null});
  }

  // RULE 7: Aging concern without anti-aging product
  if(needsAntiAging&&!selected.some(p=>(p.activeIngredients||[]).some(ai=>['peptides','pdrn','retinal','retinol'].includes(ai)))){
    const aa=pick(p=>{
      const ai=p.activeIngredients||[];
      // For sensitive users, prefer peptides/PDRN over retinol/retinal
      if(isSensitive||isDamaged)return ai.includes('peptides')||ai.includes('pdrn');
      return ai.includes('peptides')||ai.includes('pdrn')||ai.includes('retinal')||ai.includes('retinol');
    },{category:'anti-aging'});
    if(aa){
      const usesRetinoid=hasRetinoid(aa);
      recs.push({product:aa,reason:t('rec_reason_aging'),supports:[t('g_antiaging'),t('g_elasticity')],priority:3,caution:usesRetinoid?t('caution_retinoid_intro'):null});
    }
  }

  // RULE 8: Damaged barrier without dedicated ceramide repair
  if(wantsBarrier&&!selected.some(p=>(p.activeIngredients||[]).includes('ceramides')&&normalizedCategory(p)==='moisturizer')){
    const br=pick(p=>(p.activeIngredients||[]).includes('ceramides')&&normalizedCategory(p)==='moisturizer',{category:'barrier'});
    if(br)recs.push({product:br,reason:t('rec_reason_barrier'),supports:[t('g_barrier')],priority:2});
  }

  // RULE 9: PIH/hyperpigmentation concerns without brightening product
  if(wantsPIH&&!selected.some(p=>{
    const ai=p.activeIngredients||[];
    return ai.includes('arbutin')||ai.includes('tranexamic acid')||ai.includes('azelaic acid')||(ai.includes('vitamin c')&&normalizedCategory(p)==='serum');
  })){
    const pih=pick(p=>{
      const ai=p.activeIngredients||[];
      const ok=ai.includes('arbutin')||ai.includes('tranexamic acid')||ai.includes('azelaic acid')||(ai.includes('vitamin c')&&normalizedCategory(p)==='serum');
      if(!ok)return false;
      // For sensitive users, avoid high-% L-ascorbic acid products
      if(isSensitive&&/23%|20%/.test(p.description||''))return false;
      return true;
    },{category:'brightening'});
    if(pih)recs.push({product:pih,reason:t('rec_reason_pih'),supports:[t('g_pih'),t('g_hyperpig')],priority:3});
  }

  // RULE 10: Comedone / congested skin without a BHA or pore-clearing exfoliant
  if(wantsComédoneSupport&&!selected.some(p=>hasBHA(p)||hasPHA(p)||(p.activeIngredients||[]).includes('lha'))){
    const bha=pick(p=>{
      if(!hasBHA(p)&&!hasPHA(p))return false;
      // For damaged barrier users, prefer PHA over BHA
      if(isDamaged||isSensitive)return hasPHA(p)||(p.exfoliationIntensity==='barrier-safe exfoliant');
      return true;
    },{category:'exfoliant'});
    if(bha)recs.push({product:bha,reason:t('pe_missing_bha'),supports:[t('g_comedones'),t('g_texture')],priority:3,caution:isDamaged?t('caution_acne_start'):null});
  }

  // RULE 11: Comedone + PIH overlap without azelaic acid — it handles both in one step
  if(wantsComédoneSupport&&wantsPIH&&!selected.some(p=>hasAzelaicAcid(p))){
    const az=pick(p=>hasAzelaicAcid(p),{category:'serum'});
    if(az)recs.push({product:az,reason:t('pe_missing_azelaic'),supports:[t('g_comedones'),t('g_pih'),t('g_calm')],priority:3});
  }

  // RULE 12: Too many strong actives — recommend calming recovery.
  // Vitamin C (especially high-%) IS a dermatological active and should count here.
  const activeCount=selected.filter(p=>isStrongActive(p)||hasStrongVitaminC(p)).length;
  if(activeCount>=3&&!recs.some(r=>r.reason===t('rec_reason_calming'))){
    const calmRec=pick(p=>(p.activeIngredients||[]).includes('centella')&&['serum','moisturizer'].includes(normalizedCategory(p))&&isGentle(p),{category:'recovery'});
    if(calmRec)recs.push({product:calmRec,reason:t('rec_reason_too_many'),supports:[t('g_calm'),t('g_barrier')],priority:1,caution:t('caution_recovery_nights')});
  }

  // Dedupe by product id — if the same product was picked for two rules,
  // keep the higher-priority entry and merge reasons so the user understands
  // both gaps it fills. This avoids showing the same card twice.
  const seen=new Map();
  for(const r of recs){
    const pid=r.product.id;
    if(!seen.has(pid)){seen.set(pid,r);continue;}
    const existing=seen.get(pid);
    if(r.priority<existing.priority){
      r.reason=r.reason+' · '+existing.reason;
      r.supports=Array.from(new Set([...(r.supports||[]),...(existing.supports||[])]));
      seen.set(pid,r);
    } else {
      existing.reason=existing.reason+' · '+r.reason;
      existing.supports=Array.from(new Set([...(existing.supports||[]),...(r.supports||[])]));
    }
  }
  const deduped=Array.from(seen.values());

  // Sort by priority, then return up to 6 (keeps the section focused, not overwhelming)
  deduped.sort((a,b)=>a.priority-b.priority);
  return deduped.slice(0,6);
}

/* Renders the recommendation section. Always called at the bottom of the routine result. */
function renderRecommendationsHTML(rd){
  const recs=generateRecommendations(rd);
  if(!recs.length){
    return `
      <div class="qv-card rec-card-empty" style="margin-top:14px">
        <div class="qv-section-title">${t('rec_section_title')}</div>
        <div class="info-box green" style="margin-top:8px">${t('rec_none')}</div>
      </div>`;
  }
  return `
    <div class="qv-card" style="margin-top:14px">
      <div class="qv-section-title">${t('rec_section_title')}</div>
      <div class="rec-section-sub">${t('rec_section_sub')}</div>
      <div class="rec-grid">
        ${recs.map(r=>renderRecommendationCard(r)).join('')}
      </div>
    </div>`;
}

function renderRecommendationCard(r){
  const p=r.product;
  const ingMissing=!p.ingredients||p.ingredients.length<30; // very short = placeholder
  const flags=[];
  if(p.fragranceFree)flags.push(`<span class="rec-flag ff">${t('rec_ff')}</span>`);
  if(p.alcoholFree)flags.push(`<span class="rec-flag af">${t('rec_af')}</span>`);
  if(p.eoFree)flags.push(`<span class="rec-flag eof">${t('rec_eof')}</span>`);
  const category=displayCategory(p);
  const catLabel=category.charAt(0).toUpperCase()+category.slice(1);
  return `
    <div class="rec-card">
      <div class="rec-card-head">
        <div class="rec-card-emoji">${prodEmoji(p)}</div>
        <div class="rec-card-titles">
          <div class="rec-card-brand">${p.brand}</div>
          <div class="rec-card-name">${p.name}</div>
          <div class="rec-card-cat">${catLabel}</div>
        </div>
      </div>
      <div class="rec-card-reason">${r.reason}</div>
      ${r.supports&&r.supports.length?`<div class="rec-card-supports"><span class="rec-supports-label">${t('rec_supports')}:</span> ${r.supports.map(s=>`<span class="rec-support-tag">${s}</span>`).join('')}</div>`:''}
      ${flags.length?`<div class="rec-card-flags">${flags.join('')}</div>`:''}
      ${r.caution?`<div class="rec-card-caution">${t('rec_caution')}: ${r.caution}</div>`:''}
      ${ingMissing?`<div class="rec-card-verify">${t('rec_verify_inci')}</div>`:''}
      <div class="rec-card-actions">
        <button class="btn btn-rose btn-sm" onclick="addRecommendedProduct(${p.id})">${t('rec_btn_add')}</button>
        <button class="btn btn-ghost btn-sm" onclick="openProductModal(${p.id})">${t('rec_btn_view')}</button>
      </div>
    </div>`;
}

/* Adds a recommended product into the current routine context.
   Behavior depends on where we are:
   - In Routine Builder result: add to builderState.selectedIds and re-render result
   - In My Routine viewing a saved routine: add to the saved routine and persist */
function addRecommendedProduct(productId){
  const myPage=document.getElementById('page-myroutine');
  const onMyRoutine=myPage&&myPage.classList.contains('active');
  if(onMyRoutine&&myRoutineState.selectedId){
    const routines=getSavedRoutines();
    const r=routines.find(x=>x.id===myRoutineState.selectedId);
    if(!r)return;
    r.selectedIds=r.selectedIds||[];
    if(r.selectedIds.includes(productId))return;
    r.selectedIds.push(productId);
    r.updatedAt=new Date().toISOString();
    setSavedRoutines(routines);
    renderMyRoutines();
    return;
  }
  // Builder context
  if(builderState.selectedIds.includes(productId))return;
  builderState.selectedIds.push(productId);
  if(builderState.routineData){
    builderState.routineData.selectedIds=builderState.selectedIds.slice();
    builderState.routineData.updatedAt=new Date().toISOString();
  }
  renderBuilderStep();
}

/* ═══ TOAST NOTIFICATION ═══ */
function _gpToast(msg,type){
  var old=document.getElementById('gp-toast');if(old)old.remove();
  var el=document.createElement('div');el.id='gp-toast';
  el.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;'
    +'padding:12px 22px;border-radius:14px;font-size:.92rem;font-weight:600;color:#fff;'
    +'box-shadow:0 4px 24px rgba(0,0,0,.18);max-width:88vw;text-align:center;pointer-events:none;'
    +'animation:_gpToastIn .25s ease;';
  el.style.background=type==='error'?'#c0392b':type==='success'?'#27ae60':'linear-gradient(135deg,#3E97AE,#2E7A8F)';
  el.textContent=msg;
  if(!document.getElementById('gp-toast-style')){
    var st=document.createElement('style');st.id='gp-toast-style';
    st.textContent='@keyframes _gpToastIn{from{opacity:0;transform:translateX(-50%) translateY(10px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}';
    document.head.appendChild(st);
  }
  document.body.appendChild(el);
  setTimeout(function(){el.style.opacity='0';el.style.transition='opacity .4s';setTimeout(function(){if(el.parentNode)el.remove();},400);},2800);
}

/* ═══ EXPORT / IMPORT ═══ */
function exportRoutines(){
  const routines=getSavedRoutines();
  if(!routines.length){
    _gpToast(LANG==='th'?'ยังไม่มีรูทีนที่บันทึกไว้':'No saved routines to export','error');
    return;
  }
  try{
    const blob=new Blob([JSON.stringify(routines,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');
    a.href=url;a.download='glowphase-routines-'+Date.now()+'.json';
    document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
    _gpToast(LANG==='th'?'ส่งออก '+routines.length+' รูทีนแล้ว ✓':'Exported '+routines.length+' routine'+(routines.length!==1?'s':'')+' ✓','success');
  }catch(err){_gpToast('Export failed: '+err.message,'error');}
}
function triggerImport(){var inp=document.getElementById('import-file');if(inp){inp.value='';inp.click();}}
function importRoutines(e){
  const file=e.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=ev=>{
    try{
      const data=JSON.parse(ev.target.result);
      if(!Array.isArray(data))throw new Error(LANG==='th'?'รูปแบบไฟล์ไม่ถูกต้อง':'Invalid file format');
      const existing=getSavedRoutines();const existingIds=existing.map(r=>r.id);
      const newOnes=data.filter(r=>!existingIds.includes(r.id));
      setSavedRoutines([...existing,...newOnes]);
      const dup=data.length-newOnes.length;
      const msg=LANG==='th'
        ?'นำเข้า '+newOnes.length+' รูทีนแล้ว'+(dup?' ('+dup+' ซ้ำ)':'')
        :'Imported '+newOnes.length+' routine'+(newOnes.length!==1?'s':'')+(dup?' ('+dup+' duplicate'+(dup!==1?'s':'')+' skipped)':'');
      _gpToast(msg,'success');
      renderMyRoutines();
    }catch(err){_gpToast((t('alert_import_fail')||'Import failed: ')+err.message,'error');}
  };
  reader.readAsText(file);e.target.value='';
}

/* ═══ HOME PHASE WIDGET ═══ */
// Shared helper: computes the display data for the current phase state.
// Used by both the home widget and the journey strip.
function _getPhaseDisplayData(r){
  if(!r)return null;
  const _startDate=r.phaseStartedAt||r.createdAt;
  if(!_startDate)return null;
  const days=Math.max(1,Math.floor((Date.now()-new Date(_startDate).getTime())/(1000*60*60*24))+1);
  const weeks=Math.ceil(days/7);
  const activePid=r.activePhase||'p1';
  const inRecovery=!!r.inRecoveryMode;
  const _phIcons={p1:'🛡',p2:'💧',pei:'🌱',p3:'✨',p4:'🌿'};
  if(inRecovery){
    return{icon:'🌿',label:t('js_ctx_recovery')+' · '+t('js_week')+' '+weeks,sub:t('js_recovery_sub'),days,weeks,isRecovery:true};
  }
  const ctx=t('js_ctx_'+activePid)||('Phase '+activePid.replace('p',''));
  const timeLabel=days>28?t('js_stable'):t('js_week')+' '+weeks;
  return{icon:_phIcons[activePid]||'🗓',label:ctx+' · '+timeLabel,sub:t('js_day')+' '+days+' '+t('js_day_suffix'),days,weeks,isRecovery:false,pid:activePid};
}

function renderHomePhaseWidget(){
  const legacy=document.getElementById('home-phase-widget'); if(legacy)legacy.innerHTML='';
  const dash=document.getElementById('home-dashboard'); if(dash)dash.innerHTML='';
  const panel=document.getElementById('hero-snapshot'); if(!panel)return;
  if(!window._heroSnapDefault) window._heroSnapDefault=panel.innerHTML;   // cache marketing default (new users)
  const routines=getSavedRoutines();
  // The cached default keeps its data-i18n attributes, but the text inside them
  // is whatever language was live when it was cached, so re-apply after swapping.
  const restore=function(){ panel.innerHTML=window._heroSnapDefault; if(typeof applyTranslations==='function')applyTranslations(); };
  if(!routines.length){ restore(); return; }
  const r=routines.slice().sort(function(a,b){return new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt);})[0];
  const d=_getPhaseDisplayData(r);
  if(!d){ restore(); return; }
  const h=new Date().getHours();
  const greet=h<12?'hd_greet_morning':(h<18?'hd_greet_afternoon':'hd_greet_evening');
  const stable=(d.days>28)&&!d.isRecovery;
  const icon=d.isRecovery?'🌿':(stable?'💎':d.icon);
  const barrierKey=d.isRecovery?'hd_barrier_recovering':'hd_barrier_stable';
  const barrierIcon=d.isRecovery?'🛡':'🩵';
  const phaseNames={p1:t('js_ctx_p1'),p2:t('js_ctx_p2'),pei:t('js_ctx_pei'),p3:t('js_ctx_p3'),p4:t('js_ctx_p4')};
  const crystalNames={p1:'🔷 '+t('myr_crystal1'),p2:'💧 '+t('myr_crystal2'),pei:'🌱 '+t('myr_crystalei'),p3:'✨ '+t('myr_crystal3'),p4:'🌙 '+t('myr_crystal4')};
  let phaseName,crystal;
  if(d.isRecovery){ phaseName=t('js_ctx_recovery')||'Recovery'; crystal='🌿 '+t('myr_crystal_recovery'); }
  else if(stable){ phaseName=t('js_ctx_p4')||'Maintenance'; crystal='💎 '+t('hd_crystal_glass'); }
  else { phaseName=phaseNames[d.pid]||d.label; crystal=crystalNames[d.pid]||'🔷 Ice Crystal'; }
  // MERGE: keep the rich Skin-Snapshot panel design, populate it with the user's real routine data
  panel.innerHTML=`
    <div class="gp-snap-head">
      <span class="gp-snap-greet">${t(greet)} <span class="hd-spark">✨</span></span>
      <span class="panel-label" style="margin:0">${t('hd_snap_label')}</span>
    </div>
    <div class="gp-pill"><span class="icon icon-ice">${icon}</span><span><b>${d.label}</b> · ${d.sub}</span></div>
    <div class="gp-pill"><span class="icon icon-mint">${barrierIcon}</span><span>${t('hd_barrier_label')} · <b>${t(barrierKey)}</b></span></div>
    <div class="phase-result-card">
      <div class="phase-result-label">${t('hd_phase_label')}</div>
      <div class="phase-result-name"><span class="phase-crystal">◆</span> ${phaseName}</div>
      <div class="phase-result-sub">${d.sub}</div>
      <div>
        <span class="result-tag tag-aqua">◈ ${crystal}</span>
        <span class="result-tag tag-mint" style="margin-left:6px">${barrierIcon} ${t(barrierKey)}</span>
      </div>
      <button class="gp-snap-cta" style="margin-top:14px" onclick="showPage('myroutine',null)">${t('hd_cta')}</button>
    </div>`;
}

/* ═══ PAGE NAVIGATION ═══ */
function showPage(id,triggerBtn){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  const page=document.getElementById('page-'+id);if(page)page.classList.add('active');
  document.querySelectorAll(`.nav-btn[data-page="${id}"]`).forEach(b=>b.classList.add('active'));
  window.scrollTo(0,0);
  if(id==='library')renderLibrary();
  if(id==='builder')initBuilder();
  if(id==='myroutine')renderMyRoutines();
  if(id==='conflict')renderConflictGrid();
  if(id==='home')renderHomePhaseWidget();
  if(id==='ingredients')renderIngredientLibrary();
  // After the page's own render, so freshly-built lists get upgraded too.
  if(typeof _kbUpgradeClickables==='function')_kbUpgradeClickables(page||document);
}

/* ═══ INIT ═══ */


/* Task 6 - Night Routine UX Polish */
var T6={
  en:{checkin_title:'Finished your routine?',checkin_sub:'Tap to log your progress',checkin_btn:'Log it',checkin_done:'Routine done today!',
    checkin_missed_1:'You missed yesterday — no worries, just keep going 💪',
    checkin_missed_n:'You missed {n} days — let\'s get back on track 💪',
    checkin_past_done:'You logged this night',
    checkin_past_missed:'Not logged for this night',
    checkin_streak:'{n}-day streak 🔥',
    sos_title:'Skin Reacting?',sos_sub:'Follow these emergency steps',sos_close:'Got it',sos_tip1:'Stop the suspected product immediately',sos_tip2:'Rinse face with cool plain water',sos_tip3:'Apply a thin layer of Vaseline or barrier cream',sos_tip4:'Avoid acids and retinol for 5-7 days',sos_tip5:'See a doctor if swelling or hives develop'},
  th:{checkin_title:'ทำรูทีนเสร็จแล้ว?',checkin_sub:'แตะเพื่อสะสมความคืบหน้า',checkin_btn:'สะสม',checkin_done:'ทำรูทีนวันนี้แล้ว!',
    checkin_missed_1:'พลาดเมื่อวาน — ไม่เป็นไร ไปต่อเลย 💪',
    checkin_missed_n:'พลาดไป {n} วัน — กลับมาทำต่อได้เลย 💪',
    checkin_past_done:'\u0e04\u0e38\u0e13\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01\u0e04\u0e37\u0e19\u0e19\u0e35\u0e49\u0e44\u0e27\u0e49\u0e41\u0e25\u0e49\u0e27',
    checkin_past_missed:'\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e44\u0e14\u0e49\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01\u0e2a\u0e33\u0e2b\u0e23\u0e31\u0e1a\u0e04\u0e37\u0e19\u0e19\u0e35\u0e49',
    checkin_streak:'{n} วันต่อเนื่อง 🔥',
    sos_title:'ผิวแพ้?',sos_sub:'ทำตามขั้นตอนฉุกเฉน',sos_close:'เข้าใจแล้ว',sos_tip1:'หยุดใช้ผลิตภัณฑ์ที่สงสัยทันที',sos_tip2:'ล้างหน้าด้วน้ำสะอาด อุณหภูมิห้อง',sos_tip3:'ทา Vaseline หรือ barrier cream บางๆ',sos_tip4:'หลีกเลี่ยงกรดและเรตินอล 5-7 วัน',sos_tip5:'หากมีอาการบวมแดง ปรึกษาแพทย์'}
};
function t6(k){return(T6[LANG]&&T6[LANG][k])||T6.en[k]||k;}
var GP_AMOUNT_RULES=[
  // Water-only steps — must come FIRST to prevent cleanser keyword match on note text
  {kw:['water rinse','rinse face'],
    amt:'',      amt_th:'',
    wait:'Pat dry gently',  wait_th:'ซับหน้าเบาๆ'},
  {kw:['cleansing balm','cleansing oil','oil cleanser'],
    amt:'1-2 pumps - massage 60s',           amt_th:'ต1-2 ปั๊ม - นวด 60 วินาที',
    wait:'Pat dry before next step',         wait_th:'ซับให้แห้งก่อนขั้นตอนต่อไป'},
  {kw:['foam','cleansing foam','gel cleanser','cleanser'],
    amt:'Cherry-sized amount',               amt_th:'ปริมาณเท่าลูกเชอร์รี่',
    wait:'Pat dry - 30s',                    wait_th:'ซับให้แห้ง - 30 วินาที'},
  {kw:['toner pad','toner pads'],
    amt:'1 pad - swipe then pat',            amt_th:'1 แผ่น - ปัดแล้วแตะ',
    wait:'20-30s - let absorb',              wait_th:'20-30 วินาที - ให้ดูดซึม'},
  {kw:['toner','skin softener','lotion toner'],
    amt:'2-3 drops or half pad',             amt_th:'2-3 หยด หรือครึ่งแผ่น',
    wait:'30s - pat in',                     wait_th:'30 วินาที - แตะให้ซึม'},
  {kw:['essence'],
    amt:'2-3 drops - press and pat',         amt_th:'2-3 หยด - กดแล้วแตะ',
    wait:'30s',                              wait_th:'30 วินาที'},
  {kw:['retinol','retinal','tretinoin'],
    amt:'Rice-grain - less is more',         amt_th:'ปริมาณเท่าเมล็ดข้าว - น้อยแต่มาก',
    wait:'20-30 min before moisturiser',     wait_th:'20-30 นาทีก่อนครีมบำรุง'},
  {kw:['vitamin c','ascorbic acid'],
    amt:'2-3 drops evenly',                  amt_th:'2-3 หยด ทาทั่ว',
    wait:'1 min dry-down',                   wait_th:'1 นาที รอให้แห้ง'},
  {kw:['aha','bha','pha','exfoliant','peeling'],
    amt:'Thin layer - avoid eye area',       amt_th:'ทาบางๆ - หลีกเลี่ยงรอบดวงตา',
    wait:'10 min - no actives on top',       wait_th:'10 นาที - ไม่ใช้ actives ซ้อน'},
  {kw:['serum','ampoule'],
    amt:'2-3 drops - press in',              amt_th:'2-3 หยด - กดให้ซึม',
    wait:'60s - let sink in',                wait_th:'60 วินาที - รอให้ดูดซึม'},
  {kw:['eye cream','eye gel'],
    amt:'Millet grain each eye',             amt_th:'เมล็ดข้า฿ท่างต่อข้าง',
    wait:'',                                 wait_th:''},
  {kw:['sleeping mask','sleeping pack'],
    amt:'Thin layer - last step',            amt_th:'ทาบางๆ - ขั้นสุดท้าย',
    wait:'',                                 wait_th:''},
  {kw:['moisturizer','moisturiser','cream','gel cream'],
    amt:'Hazelnut-sized - warm first',       amt_th:'เฮเซลนัต - อุ่นในมือก่อน',
    wait:'',                                 wait_th:''},
  {kw:['sunscreen','spf'],
    amt:'1/4 tsp full face',                 amt_th:'1/4 ช้อนชา ทั่วใบหน้า',
    wait:'',                                 wait_th:''},
  {kw:['mist','spray'],
    amt:'Hold 20cm - 2-3 sprays',            amt_th:'ห่าง 20ซม - พ่น 2-3 ครั้ง',
    wait:'Pat lightly',                      wait_th:'แตะเบาๆ'}
];
function guessAmountForStep(tx){if(!tx)return null;var l=tx.toLowerCase();for(var i=0;i<GP_AMOUNT_RULES.length;i++){var r=GP_AMOUNT_RULES[i];for(var j=0;j<r.kw.length;j++){if(l.indexOf(r.kw[j])>=0)return r;}}return null;}
function enhanceRoutineSteps(){var ss=document.querySelectorAll('.routine-step');if(!ss.length)return;var isTH=typeof LANG!=='undefined'&&LANG==='th';ss.forEach(function(s){if(s.querySelector('.rs-amount'))return;var b=s.querySelector('.rs-body');if(!b)return;var tx=['.rs-name','.rs-note','.rs-brand'].map(function(q){var e=s.querySelector(q);return e?e.textContent:'';}).join(' ');var r=guessAmountForStep(tx);if(r&&(isTH?r.amt_th:r.amt)){var el=document.createElement('div');el.className='rs-amount';el.textContent=isTH?(r.amt_th||r.amt):r.amt;b.appendChild(el);}});var a=Array.prototype.slice.call(ss);a.forEach(function(s,i){if(i===a.length-1)return;if(s.nextElementSibling&&s.nextElementSibling.classList.contains('rs-wait-chip'))return;var tx=['.rs-name','.rs-note'].map(function(q){var e=s.querySelector(q);return e?e.textContent:'';}).join(' ');var r=guessAmountForStep(tx);var wt=isTH?(r&&r.wait_th!==undefined?r.wait_th:r&&r.wait):r&&r.wait;if(r&&wt){var c=document.createElement('div');c.className='rs-wait-chip';c.textContent=wt;s.parentNode.insertBefore(c,s.nextSibling);}});}

function triggerSkinReactionAlert(){var ex=document.getElementById('gp-sos-sheet');if(ex)ex.remove();var tips=[t6('sos_tip1'),t6('sos_tip2'),t6('sos_tip3'),t6('sos_tip4'),t6('sos_tip5')];var h=tips.map(function(tip){return '<div class="gp-sos-tip"><span class="gp-sos-tip-dot"></span>'+tip+'</div>';}).join('');var ov=document.createElement('div');ov.id='gp-sos-sheet';ov.className='gp-sos-overlay';ov.innerHTML='<div class="gp-sos-sheet"><div class="gp-sos-handle"></div><div class="gp-sos-head"><span class="gp-sos-icon">🚨</span><div><div class="gp-sos-title">'+t6('sos_title')+'</div><div class="gp-sos-sub">'+t6('sos_sub')+'</div></div></div>'+h+'<button class="gp-sos-close-btn" onclick="closeSosSheet()">'+t6('sos_close')+'</button></div>';ov.addEventListener('click',function(e){if(e.target===ov)closeSosSheet();});document.body.appendChild(ov);}
function closeSosSheet(){var el=document.getElementById('gp-sos-sheet');if(el){el.style.pointerEvents='none';if(el.parentNode)el.parentNode.removeChild(el);}}
function renderEmergencySOS(){if(document.getElementById('gp-sos-fab'))return;var f=document.createElement('button');f.id='gp-sos-fab';f.className='gp-sos-fab';f.title='Skin reaction emergency';f.innerHTML='🆘';f.onclick=triggerSkinReactionAlert;document.body.appendChild(f);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',renderEmergencySOS);}else{renderEmergencySOS();}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',renderHomePhaseWidget);}else{renderHomePhaseWidget();}

document.addEventListener('DOMContentLoaded',()=>{
  const savedLang=localStorage.getItem('gp_lang')||'en';
  LANG=savedLang;
  document.querySelectorAll('.lang-btn').forEach(b=>{b.classList.toggle('active',b.textContent.toLowerCase()===savedLang);});
  applyTranslations();
  renderLibrary();
  initBuilder();
  renderConflictGrid();
  renderMyRoutines();
  /* Sync mobile drawer active-state on first load — previously only synced on showPage() navigation, so the drawer had no active pill until the user navigated once */
  var _initActiveBtn=document.querySelector('.nav-btn.active');
  if(_initActiveBtn && typeof _syncMobDrawerActive==='function') _syncMobDrawerActive(_initActiveBtn.dataset.page);
});

/* ── Mobile hamburger nav ── */
function toggleMobileNav(){
  var btn=document.getElementById('navHamburger');
  var drawer=document.getElementById('mobileNavDrawer');
  if(!btn||!drawer)return;
  var isOpen=drawer.classList.contains('open');
  if(isOpen){closeMobileNav();}else{openMobileNav();}
}
function openMobileNav(){
  var btn=document.getElementById('navHamburger');
  var drawer=document.getElementById('mobileNavDrawer');
  if(!btn||!drawer)return;
  btn.classList.add('open');
  btn.setAttribute('aria-expanded','true');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden','false');
  document.addEventListener('click',_mobileNavOutsideClick,true);
}
function closeMobileNav(){
  var btn=document.getElementById('navHamburger');
  var drawer=document.getElementById('mobileNavDrawer');
  if(!btn||!drawer)return;
  btn.classList.remove('open');
  btn.setAttribute('aria-expanded','false');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden','true');
  document.removeEventListener('click',_mobileNavOutsideClick,true);
}
function _mobileNavOutsideClick(e){
  var drawer=document.getElementById('mobileNavDrawer');
  var btn=document.getElementById('navHamburger');
  if(drawer&&!drawer.contains(e.target)&&btn&&!btn.contains(e.target)){
    closeMobileNav();
  }
}
/* Keep active state in drawer in sync with main nav */
function _syncMobDrawerActive(pageId){
  document.querySelectorAll('.mob-nav-btn').forEach(function(b){
    b.classList.toggle('mob-active',b.dataset.page===pageId);
  });
}

/* ═══ Desktop "Learn" nav dropdown (§C nav reorg, 2026-09-19) ═══════════════
   Groups Products / Ingredient Library / Conflict Checker under one nav-btn.
   Device Guide deliberately stays its own top-level button (Bow's call).
   Mirrors the existing mobile-drawer open/close/outside-click pattern above. */
function toggleNavDropdown(name){
  var wrap=document.getElementById('nav-'+name+'-dropdown');
  if(!wrap)return;
  if(wrap.classList.contains('open')){closeNavDropdown(name);}else{openNavDropdown(name);}
}
function openNavDropdown(name){
  var wrap=document.getElementById('nav-'+name+'-dropdown');
  var trigger=document.getElementById('nav-'+name+'-trigger');
  var panel=document.getElementById('nav-'+name+'-panel');
  if(!wrap||!trigger||!panel)return;
  // position:fixed panel — compute its spot from the trigger's real position
  // (see the CSS comment on .nav-dropdown-panel for why this can't be plain
  // CSS anchoring: .nav-links silently clips absolutely-positioned children).
  var r=trigger.getBoundingClientRect();
  var panelW=panel.offsetWidth||220;
  panel.style.top=(r.bottom+12)+'px';
  panel.style.left=Math.max(8,Math.min(window.innerWidth-panelW-8,r.left+r.width/2-panelW/2))+'px';
  wrap.classList.add('open');
  trigger.setAttribute('aria-expanded','true');
  panel.classList.add('open');
  panel.setAttribute('aria-hidden','false');
  document.addEventListener('click',_navDropdownOutsideClick,true);
  document.addEventListener('keydown',_navDropdownEscClose,true);
}
function closeNavDropdown(name){
  var wrap=document.getElementById('nav-'+name+'-dropdown');
  var trigger=document.getElementById('nav-'+name+'-trigger');
  var panel=document.getElementById('nav-'+name+'-panel');
  if(!wrap||!trigger||!panel)return;
  wrap.classList.remove('open');
  trigger.setAttribute('aria-expanded','false');
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden','true');
  document.removeEventListener('click',_navDropdownOutsideClick,true);
  document.removeEventListener('keydown',_navDropdownEscClose,true);
}
function _navDropdownOutsideClick(e){
  var wrap=document.getElementById('nav-learn-dropdown');
  if(wrap&&wrap.classList.contains('open')&&!wrap.contains(e.target)){
    closeNavDropdown('learn');
  }
}
function _navDropdownEscClose(e){
  if(e.key==='Escape')closeNavDropdown('learn');
}
/* Keep the dropdown's own items + trigger highlighted in sync with main nav */
function _syncLearnDropdownActive(pageId){
  var learnPages=['library','ingredients','conflict'];
  document.querySelectorAll('.nav-dropdown-item').forEach(function(b){
    b.classList.toggle('active',b.dataset.page===pageId);
  });
  var trigger=document.getElementById('nav-learn-trigger');
  if(trigger)trigger.classList.toggle('active',learnPages.indexOf(pageId)!==-1);
}

/* Patch showPage to also sync drawer + Learn-dropdown active state */
(function(){
  var _orig=window.showPage;
  if(typeof _orig==='function'){
    window.showPage=function(id,triggerBtn){
      _orig(id,triggerBtn);
      _syncMobDrawerActive(id);
      _syncLearnDropdownActive(id);
    };
  }
})();

/* Crystal loading veil — remove node after the CSS fade finishes (CSS already auto-dismisses) */
window.addEventListener('load',function(){
  var l=document.getElementById('gp-loader');
  if(l) setTimeout(function(){ if(l&&l.parentNode) l.parentNode.removeChild(l); }, 1800);
});

/* ═══════════ GP CALENDAR — Pass 1 (2026-08-08) ═══════════
   Card-in-hero month calendar for the EVENING My Routine view. Tapping a date
   drives the existing (now CSS-hidden) phase-tab + day-btn controls, so it
   reuses mrrPhaseTab/selectDay without re-plumbing them. Dot colour per date
   comes from projectPhaseTimeline (Pass 2 wires pei + accuracy). */
(function(){
  var WK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  var MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var PDOT={p1:'#4FB8D6',p2:'#2FB0D8',pei:'#33C6A0',p3:'#9B86E0',p4:'#8AA4B4',rec:'#C3B9C3'};
  var PLABEL={p1:'Barrier',p2:'Hydration',pei:'Ease-in',p3:'Treatment',p4:'Maintain',rec:'Recovery'};
  var NLABEL={recovery:'Recovery',active:'Active',device:'Device',normal:'Hydrate'};
  // Thai month/day/phase labels for the calendar (falls back to the EN tables).
  var MON_TH=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  var DOW_TH=['จ','อ','พ','พฤ','ศ','ส','อา'];
  var PLABEL_TH={p1:'เกราะผิว',p2:'เติมน้ำ',pei:'เริ่มช้า',p3:'รักษา',p4:'คงสภาพ',rec:'ฟื้นฟู'};
  var NLABEL_TH={recovery:'ฟื้นฟู',active:'ออกฤทธิ์',device:'อุปกรณ์',normal:'เติมน้ำ'};
  function _calL(en,th){return (typeof _mrrL==='function')?_mrrL(en,th):en;}
  var PFULL={p1:'Barrier Repair',p2:'Hydration',pei:'Ease-in',p3:'Treatment',p4:'Maintenance',rec:'Recovery'};
  var MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function fmtD(ms){ if(ms==null)return ''; var d=new Date(ms); return d.getDate()+' '+MO[d.getMonth()]; }
  function gpViewPlan(mount){
    var rd=getRd(mount); if(!rd||typeof projectPhaseTimeline!=='function')return;
    var tl=projectPhaseTimeline(rd); if(!tl||!tl.phases)return;
    var rows=tl.phases.map(function(p){
      var col=PDOT[p.phase]||'#AEEFFF', name=PFULL[p.phase]||p.phase, num=(typeof _phDisp==='function')?_phDisp(p.phase):'';
      var st=p.status==='done'?'Done':(p.status==='current'?'Now':'Upcoming');
      var range=(p.startMs?fmtD(p.startMs):'')+(p.endMs?(' – '+fmtD(p.endMs)):(p.startMs?' → ongoing':''));
      var est=(p.estimated&&p.status!=='done')?'~ ':'';
      return '<div class="gpvp-row'+(p.status==='current'?' cur':'')+(p.status==='done'?' done':'')+'">'+
        '<span class="gpvp-dot" style="background:'+col+'"></span>'+
        '<div class="gpvp-main"><div class="gpvp-name">Phase '+num+' · '+name+'</div>'+
        '<div class="gpvp-meta">'+est+(range||'—')+'</div></div>'+
        '<span class="gpvp-status s-'+p.status+'">'+st+'</span></div>';
    }).join('');
    var html='<div class="gpvp-backdrop"><div class="gpvp-modal"><button class="gpvp-close" aria-label="Close">×</button>'+
      '<div class="gpvp-title">Your Skin Journey</div>'+
      '<div class="gpvp-sub">From barrier repair to your end goal. Dates are estimates and shift with your weekly check-ins.</div>'+
      '<div class="gpvp-list">'+rows+'</div></div></div>';
    var wrap=document.createElement('div'); wrap.className='gpvp-wrap'; wrap.innerHTML=html; document.body.appendChild(wrap);
    function close(){ if(wrap.parentNode)wrap.parentNode.removeChild(wrap); }
    wrap.querySelector('.gpvp-close').onclick=close;
    var bd=wrap.querySelector('.gpvp-backdrop'); bd.onclick=function(e){ if(e.target===bd)close(); };
  }
  function two(n){return (n<10?'0':'')+n;}
  function todayISO(){var d=new Date();return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());}
  function isoOf(y,m,d){return y+'-'+two(m+1)+'-'+two(d);}
  function msOf(iso){return new Date(iso+'T12:00:00').getTime();}
  function wkKey(iso){return WK[(new Date(iso+'T12:00:00').getDay()+6)%7];}
  window._gpCalState=window._gpCalState||{y:null,m:null,sel:null};
  function getRd(mount){var card=mount.closest('.builder-card,.qv-card');if(!card)return null;var id=card.dataset.cardId;if(!id||id==='gc-draft')return null;var rid=id.replace('gc-','');try{return getSavedRoutines().find(function(r){return r.id===rid;})||null;}catch(e){return null;}}
  function phaseForDate(rd,iso){
    try{
      if(typeof projectPhaseTimeline!=='function')return (rd&&(rd.activePhase||rd.startingPhase))||'p1';
      var tl=projectPhaseTimeline(rd);
      if(!tl||!tl.phases||!tl.phases.length)return (rd&&(rd.activePhase||rd.startingPhase))||'p1';
      var t=msOf(iso), ph=tl.phases;
      for(var i=0;i<ph.length;i++){
        if(ph[i].status==='skipped')continue;
        var sMs=(ph[i].startMs!=null)?ph[i].startMs:(ph[i].startDate?msOf(ph[i].startDate):null);
        var eMs=(ph[i].endMs!=null)?ph[i].endMs:(ph[i].endDate?msOf(ph[i].endDate):null);
        if(sMs==null&&eMs==null)continue;
        if((sMs==null||t>=sMs)&&(eMs==null||t<=eMs))return ph[i].phase;
      }
      var first=null, last=ph[ph.length-1];
      for(var j=0;j<ph.length;j++){if(ph[j].status!=='skipped'){first=ph[j];break;}}
      if(!first)return (rd&&(rd.activePhase||rd.startingPhase))||'p1';
      var fMs=(first.startMs!=null)?first.startMs:(first.startDate?msOf(first.startDate):null);
      if(fMs!=null&&t<fMs)return null;
      return last.phase;
    }catch(e){return (rd&&(rd.activePhase||rd.startingPhase))||'p1';}
  }
  function build(mount){
    var rd=getRd(mount); if(!rd){mount.dataset.built='1';return;}
    var st=window._gpCalState, now=new Date();
    if(st.y===null){st.y=now.getFullYear();st.m=now.getMonth();}
    if(!st.sel)st.sel=todayISO();
    var y=st.y,m=st.m, startWd=(new Date(y,m,1).getDay()+6)%7, dim=new Date(y,m+1,0).getDate(), tIso=todayISO();
    var h='<div class="gp-cal"><div class="gp-cal-head">'+
      '<button class="gp-cal-nav" data-d="-1" aria-label="Previous month">‹</button>'+
      '<div class="gp-cal-title">'+_calL(MON[m],MON_TH[m])+' '+y+'</div>'+
      '<button class="gp-cal-nav" data-d="1" aria-label="Next month">›</button></div>'+
      '<div class="gp-cal-dow">'+WK.map(function(d,i){return '<span data-full="'+d+'">'+_calL(d.slice(0,2),DOW_TH[i]||d.slice(0,2))+'</span>';}).join('')+'</div>'+
      '<div class="gp-cal-grid">';
    for(var i=0;i<startWd;i++)h+='<span class="gp-cal-cell empty"></span>';
    for(var day=1;day<=dim;day++){
      var iso=isoOf(y,m,day), _pf=(typeof planForDate==='function')?planForDate(rd,iso):null, pid=_pf?_pf.phase:phaseForDate(rd,iso), dot=PDOT[pid]||'#AEEFFF', cls='gp-cal-cell';
      if(iso===tIso)cls+=' today'; if(iso===st.sel)cls+=' sel'; if(iso<tIso)cls+=' past';
      // F2: a night the user actually completed gets a tick. checkinHistory already holds those
      // dates, so this is a read - no new state. Tick sits bottom-right; the phase dot keeps its
      // own corner so phase and completion stay separately readable across the month.
      var _done=(typeof _hasCheckedInOn==='function')&&_hasCheckedInOn(rd,iso);
      if(_done)cls+=' done';
      var _pl=_calL(PLABEL[pid]||'',PLABEL_TH[pid]||''), _nl=_pf?_calL(NLABEL[_pf.nightType]||'',NLABEL_TH[_pf.nightType]||''):'';
      h+='<button class="'+cls+'" data-iso="'+iso+'"><span class="gp-cal-dot" style="background:'+dot+'"></span><span class="gp-cal-dnum">'+day+'</span><span class="gp-cal-dphase">'+_pl+'</span><span class="gp-cal-dnight">'+_nl+'</span>'+
        (_done?'<span class="gp-cal-done" aria-label="Routine logged">\u2713</span>':'')+'</button>';
    }
    h+='</div></div>';
    mount.innerHTML=h; mount.dataset.built='1';
    mount.querySelectorAll('.gp-cal-nav').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();var nm=window._gpCalState.m+(+b.dataset.d);window._gpCalState.y+=Math.floor(nm/12);window._gpCalState.m=((nm%12)+12)%12;rebuildAll();});});
    mount.querySelectorAll('.gp-cal-cell[data-iso]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();pick(b.dataset.iso,mount);});});
  }
  function markPreview(card){
    var t=todayISO(), sel=window._gpCalState.sel;
    card.querySelectorAll('.phase-hero-box').forEach(function(hb){
      var old=hb.querySelector('.gp-cal-preview'); if(old)old.remove();
      if(sel&&sel>t){var tag=hb.querySelector('.ph-tag'); if(tag){var s=document.createElement('span');s.className='gp-cal-preview';s.textContent='Preview';tag.appendChild(s);}}
    });
  }
  function pick(iso,mount){
    var rd=getRd(mount); if(!rd)return; var card=mount.closest('.builder-card,.qv-card'); if(!card)return;
    window._gpCalPreviewing=true; setTimeout(function(){window._gpCalPreviewing=false;},700);
    window._gpCalState.sel=iso;
    // Record the viewed date up front - every early return below still needs it, because the
    // step ticks and the check-in card are both resolved from this date, not from today.
    card.dataset.gpSelIso=iso;
    function _gpRefreshDateUI(){
      setTimeout(function(){
        try{ if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps(); }catch(e){}
        try{ if(typeof _mrrSyncStepTicksAll==='function')_mrrSyncStepTicksAll(); }catch(e){}
        try{ if(typeof renderCheckinCards==='function')renderCheckinCards(); }catch(e){}
      },80);
    }
    // In recovery mode the hero stays pearl — tapping a date must NOT switch it to the underlying phase.
    // In recovery mode pearl owns today, the past and the recovery window - tapping those must not
    // switch the hero to the underlying phase. Dates BEYOND the window are a look-ahead at the real
    // plan and DO preview; tapping back to today puts the pearl hero back.
    if(rd.inRecoveryMode){
      var _inWin=(typeof _gpRecoveryWindow==='function')&&!!_gpRecoveryWindow(rd,iso);
      // Only TODAY and the live recovery window belong to pearl mode. Past dates are history -
      // clicking one must show that night's own routine. _gpRecoveryWindow already floors itself at
      // today, so a past date is never _inWin; the old 'iso <= today' test wrongly swallowed every
      // past date and left the steps card on whichever day was previously selected.
      if(_inWin||iso===todayISO()){
        if(!card.querySelector('.phase-hero-box.rec-pearl') && typeof activateRecoveryMode==='function'){
          _sbState.cardId=card.dataset.cardId; _sbState.originalPid=(rd.recovery&&rd.recovery.resumePid)||rd.activePhase||'p3';
          activateRecoveryMode();
        }
        // Pearl keeps the hero, but the night still has to be the RIGHT weekday. Without this the
        // day button kept whatever the previously viewed date selected, so tapping back onto today
        // rendered another day's recovery night.
        try{
          var _wdT=WK[(new Date(iso+'T12:00:00').getDay()+6)%7];
          var _db=card.querySelector('.day-btn[data-day="'+_wdT+'"]');
          if(_db&&!_db.classList.contains('active'))_db.click();
        }catch(e){}
        try{markPreview(card);}catch(e){} rebuildAll(); _gpRefreshDateUI();
        return;
      }
    }
    var pid=phaseForDate(rd,iso), wd=wkKey(iso);
    var active=card.querySelector('.phase-nav:not(.morning-phase-nav) .phase-tab.active');
    var needSwitch=(!active||active.getAttribute('data-phase')!==pid);
    // F1: switching phase re-renders the panel asynchronously, so the day button for the target
    // date may not exist yet. The old fixed 30ms wait sometimes missed it, leaving the steps card
    // on the previous day (or empty). Retry until the button is really there, then give up cleanly.
    function selDay(tries){
      var db=card.querySelector('.day-btn[data-phase="'+pid+'"][data-day="'+wd+'"]');
      if(db){
        db.click();
        markPreview(card); rebuildAll(); _gpRefreshDateUI();
        return;
      }
      if((tries||0)<15){ setTimeout(function(){ selDay((tries||0)+1); },40); return; }
      markPreview(card); rebuildAll();
    }
    if(needSwitch){var pt=card.querySelector('.phase-tab[data-phase="'+pid+'"]');if(pt){pt.click();selDay(0);}else{selDay(0);}}
    else selDay(0);
  }
  function rebuildAll(){document.querySelectorAll('.gp-cal-mount').forEach(function(mt){mt.removeAttribute('data-built');build(mt);});}
  function autoToday(n){
    try{
      var wd=WK[(new Date().getDay()+6)%7];
      var cur=document.querySelector('#myroutine-content .mrr-evening .day-btn.active');
      if(cur&&cur.getAttribute('data-day')===wd) return; // today already selected
      var tile=document.querySelector('.gp-cal-mount .gp-cal-cell.today');
      if(tile) tile.click();
    }catch(e){}
    if(n>0) setTimeout(function(){autoToday(n-1);},450);
  }
  function sweep(){
    document.querySelectorAll('.gp-cal-mount:not([data-built])').forEach(build);
  }
  function settlePick(){
    if(window._gpCalPicked) return;
    var mt=document.querySelector('.gp-cal-mount'); if(!mt||!getRd(mt)) return;
    var wd=WK[(new Date().getDay()+6)%7];
    var cur=document.querySelector('#myroutine-content .mrr-evening .day-btn.active');
    if(cur&&cur.getAttribute('data-day')===wd){ window._gpCalPicked=true; return; }
    var tile=document.querySelector('.gp-cal-mount .gp-cal-cell.today');
    if(tile) tile.click();
    setTimeout(function(){
      var c2=document.querySelector('#myroutine-content .mrr-evening .day-btn.active');
      if(c2&&c2.getAttribute('data-day')===wd) window._gpCalPicked=true;
    },300);
  }
  function relocateHeadline(){
    try{
      var head=document.querySelector('#myroutine-content .mrr-evening .day-card-head');
      var card=document.querySelector('#myroutine-content .mrr-evening .mrr-stepwrap');
      if(head&&card&&head.parentElement!==card){ card.insertBefore(head, card.firstChild); }
      var cap=document.querySelector('#myroutine-content .mrr-evening .day-card-head .mrr-nightcap');
      if(cap){ var _b=cap.querySelector('b')||cap; if(_b){ var _p=_b.textContent.split(' · '); if(_p.length>1 && _p[0].trim().length<=3) _b.textContent=_p.slice(1).join(' · '); } }
    }catch(e){}
  }
  function start(){
    if(!document.body){setTimeout(start,150);return;}
    var settleT;
    /* Self-heal: the engine writes raw .routine-step markup, then a deferred reflow turns it into
     the sidebar+detail card. Clicking dates faster than that settles let a stale render chain
     replace the panel AFTER its reflow had run, leaving raw steps and no .mrr-stepwrap - the
     steps card simply vanished. Rebuild whenever we see that state. */
  function healSteps(){
    try{
      document.querySelectorAll('#page-myroutine .builder-card[data-card-id]').forEach(function(card){
        var body=card.querySelector('.mrr-evening .day-card-body');
        if(!body)return;
        if(body.querySelector('.mrr-stepwrap'))return;
        if(body.querySelectorAll('.routine-step').length<2)return;
        if(typeof enhanceRoutineSteps==='function')enhanceRoutineSteps();
        if(typeof _mrrReflowAll==='function')_mrrReflowAll();if(typeof _qvReflowSteps==='function')_qvReflowSteps();
      });
    }catch(e){}
  }
  function tick(){ sweep(); healSteps(); relocateHeadline(); clearTimeout(settleT); settleT=setTimeout(settlePick,900); }
    try{ new MutationObserver(tick).observe(document.body,{childList:true,subtree:true}); }catch(e){}
    sweep(); tick();
  }
  start();
  window.gpCalRebuild=rebuildAll;
})();
