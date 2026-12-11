# Public UI pass 2: design plan

Goal: a second UI/layout polish pass on every public page except the homepage, so each page feels designed, not templated. This doc is self-contained. An agent with no other context can carry on from here.

Repo: kobinaq/SMN, app in `web/` (Next.js, Payload CMS 3). Integration branch: `feat/public-ui-pass` (from origin/dev), worktree `/workspace/smn-fe-uipass`.

Pages in scope: About, Programs, Cohorts (index), single cohort, One-on-One, Specialized Workshops, Resources, single resource, Partnerships, Agency (hidden), Events, single event, Contact. Home does not change.

---

## 1. Brief and constraints

### Intent (from the owner, Faithful)
- Pages should feel designed, not templated. Vary section structures instead of repeating Band + h2 + list stacks. Use one clear spacing scale and a strong hierarchy.
- Better typography and line length. More image and asset presence. Stronger CTAs. Mobile polish at 375px.
- Keep the Nov 2 colors and League Spartan headings. NO eyebrow labels (no small uppercase label above headings).
- Reuse `web/src/components/site/kit.tsx` and `web/src/components/motion/Reveal.tsx`.
- Everything stays CMS-driven. Click-to-edit, the pay buttons and the price panel keep working. Keep every fact, price and offer the same; copy may be tightened.
- Faithful dislikes sections that are just a heading and main text with a bullet list. Replace each one with a fitting form:
  - process: numbered steps or a timeline
  - program details: comparison or spec table
  - story or claim: split layout with an image, or a pull quote
  - numbers: stat or fact row
  - FAQs and "what's included": short labelled blocks or accordions
- NO uniform icon-card grids.

### Hard rules
- Feature branches only. PRs into `dev` only. Never merge to dev/main, never release, never force-push, never rebase. (The integration branch merges group branches with merge commits.)
- Never touch `/workspace/smn` or the CRP repo. Work only in your own worktree.
- Do not touch payments logic, Paystack, PayButton internals, CourseCheckoutButton, checkout or the payment API. Restyle around them only.
- Editor, CMS page and click-to-edit overlay stay gated off production via `VERCEL_ENV`, exactly as now.
- No secrets, no env changes. Never read or print `/home/box/.config/tsa/claude.env` (or anything in `/home/box/.config/tsa/`).
- US spelling in all copy and code comments. Never change `info@socialmarketersnetwork.com`.
- Shared component changes must be additive (opt-in variant props or new components). Default rendering of existing kit components and block renderers must not change, so home stays pixel-identical.
- Payload field names are never renamed. Add optional fields only when needed, with a committed migration.
- Run servers only on your assigned port. Kill only your own processes by PID. No watchers left running.

---

## 2. Design system

### What exists (read before changing)
- `web/src/components/site/kit.tsx` exports: `Band` (tone canvas/raised/blue/light; size sm `py-12 sm:py-16`, md `py-16 sm:py-24`, lg `py-20 sm:py-32`), `Kicker` (deprecated, renders an eyebrow; do not use), `SectionHead`, `Masthead` (type-only or full-bleed image via `image`/`alt`), `Sequence` (numbered rows with `.ordinal`), `EditorialCard`, `Checklist` (the bullet list), `DefinitionGrid` (equal-cell grid), `StatRow`, `CtaBand`, `Marquee`, `SplitBody`, `Placeholder`.
- `web/src/components/motion/Reveal.tsx`: GSAP scroll reveal (`delay`, `y`), respects reduced motion.
- `web/src/app/globals.css`: `.display-1/2/3` fluid headings (display-2 = `clamp(2.1rem, 1.1rem + 4.2vw, 4.5rem)`, display-3 = `clamp(1.6rem, 1.1rem + 2.1vw, 2.75rem)`), `.ordinal`, `.rule`, `.container-wide` (max 1280px, 1.5rem gutters under 640px, 2.5rem above), `.tnum`.
- Images: `web/src/lib/images.ts` (`img.*`). Use these for fallbacks; CMS media wins when set.
- Colors and tokens: `text-text-1/2/3`, `bg-canvas`, `bg-raised`, `bg-inset`, `border-edge-subtle`, `text-accent`, `text-ai`. Do not add new colors.

### Spacing scale (use only these)
| Use | Mobile | `sm`+ |
|---|---|---|
| Band vertical (default) | `py-16` | `sm:py-24` |
| Band, hero-adjacent or closing | `py-20` | `sm:py-32` (`size="lg"`) |
| Compact band (stat row, strip) | `py-12` | `sm:py-16` (`size="sm"`) |
| Heading to first content | `mt-8` | `sm:mt-12` |
| Heading to its lede | `mt-4` | `sm:mt-5` |
| Between paragraphs | `space-y-4` | `sm:space-y-5` |
| Grid gaps | `gap-6` | `lg:gap-12` or `lg:gap-16` for split layouts |
| Stacked blocks inside a band | `space-y-10` | `sm:space-y-14` |

Do not mix `py-14`, `py-20` on custom `<section>`s with Band sizes. Prefer `Band` so the scale stays in one place.

### Type scale and measure
- Page title (Masthead): `font-display display-1` on hero, never smaller than `display-2` on detail headers.
- Section heading: `font-display display-2 text-text-1`, `max-w-3xl`, `text-balance`.
- Sub-heading inside a section: `font-display display-3` for lead items, `font-display text-2xl` for list items, `text-xl` for table row labels.
- Body: `text-base leading-relaxed text-text-2` on mobile, `sm:text-lg sm:leading-8` only for ledes. Max line length `max-w-prose` (about 65ch) for body, `max-w-2xl` for ledes, `max-w-xl` beside a form.
- Pull quote: `font-display display-3`, `max-w-3xl`, accent rule `border-l-4 border-accent pl-6`.
- Small meta: `text-sm text-text-3`. Never `text-[11px]` for anything a user must read (events stat row currently does this; fix).
- Numbers: `tnum font-display display-3` or `display-2`.

### Image treatment
- Each page gets at least one real image beyond the masthead. Prefer split layouts (`lg:grid-cols-[1.1fr_0.9fr]`, image `aspect-[4/5]` on mobile, `lg:aspect-[5/4]`) with `next/image` `fill` and honest `sizes`.
- Full-bleed band images use a dark gradient overlay (`from-near-black/80`) so `text-text-1` passes contrast.
- Alternate image side left/right down a page. No images inside uniform card grids except content-driven ones (articles, events, cohorts), which use `aspect-[16/10]`.
- Alt text: descriptive for content images, `alt=""` for purely decorative.

### CTA styles
- Primary: `Button` (existing). One primary per band. In heroes, primary plus a text link or `variant="secondary"`.
- Closing: `CtaBand` with a lede and one primary action. Every page ends in one.
- Sticky mobile action on detail pages with a price or register action (opt-in; see `StickyAction` below). Tap targets `min-h-11`.
- Link CTAs get an arrow and `min-h-11`.

### Mobile rules (375px)
- No horizontal overflow (`document.scrollWidth <= innerWidth`). Tables become stacked label/value rows below `sm`, never horizontal scroll.
- Split layouts stack with the heading and text first, image second, except where the image is the hook (single event, single cohort header).
- Tap targets at least 44px. Form inputs keep `text-base` (no iOS zoom).
- Hero `min-h` uses `svh`. Respect `env(safe-area-inset-top)` as the current headers do.

### Kit additions (additive only, new exports; do not edit existing defaults)
Add to `kit.tsx` (or a new `web/src/components/site/layouts.tsx` if kit.tsx grows past about 700 lines; group A creates it first, others import from it, see section 4):
- `SpecTable` (rows of label / value / optional note; stacked on mobile; optional highlighted column for comparison across 2 or 3 programs).
- `Timeline` (vertical line with dots and dated or phased steps; variant of `Sequence` with a rail and a duration `meta`).
- `PullQuote` (accent rule, `display-3`, optional attribution).
- `SplitFeature` (text + image, `reverse` prop, optional `children` for a CTA).
- `FactStrip` (3 to 4 numbers or facts inline on one rule, no boxes; opt-in alternative to `StatRow`).
- `LabeledBlocks` (short labeled blocks in a 12-col rhythm: label column `lg:col-span-4`, body `lg:col-span-8`, rule between). This is the replacement for "heading + bullets" when items are parallel facts.
- `AccordionList` (native `<details>`, same markup the Programs FAQ uses today, styled with a plus/minus indicator).
- `StickyAction` (mobile-only bottom bar, `sm:hidden`, fixed, renders passed children; hidden when the in-page action is in view is optional, skip if costly).
- `Band` opt-in prop `size="xl"` is NOT needed; do not extend. `Masthead` may gain an opt-in `align="split"` variant with a side image; only if two groups agree. Group A owns the change, others rebase-free merge it at integration.

Rules for using them: each page uses at least three different structures; no two adjacent bands share a structure; `Checklist` stays for genuinely short, flat lists (4 items or fewer, no body text), and is never the only content of a band.

---

## 3. Per page

Content sources (important, found in the code): the pages below render from code copy in `web/src/lib/pages/*.ts` plus Payload collections (courses/cohorts, events, blog, resources, media, site settings). The only pages that render from CMS `pages` blocks (via the parity guard `web/src/lib/page-blocks/parity.ts`) are `home` and `about`. Other CMS pages render through `RenderBlocks` at `app/(preview)/preview/pages/[slug]` (preview only). "Stay CMS-driven" therefore means: keep reading from these same sources, keep passing text, links and images through them, and do not hard-code facts in JSX.

Block definitions: `web/src/blocks/*.ts` (hero, text-section, card-grid, founder-story, steps, faqs, cta-band, partner-logos, newsletter, enquiry-form, course-list, price-panel; registered in `blocks/index.ts`). Renderers: `web/src/components/page-blocks/RenderBlocks.tsx` and helpers. Click-to-edit: `web/src/lib/page-blocks/click-to-edit.ts` and `components/page-blocks/ClickToEditOverlay.tsx`. Tests: `components/page-blocks/blocks.test.ts`, `lib/page-blocks/parity.test.ts`, `click-to-edit.test.ts`, `price-cta.test.ts`.

General migration rule for every page: prefer no schema change. Where a new optional field is needed, add it to the block or global, write a committed Payload migration in `web/src/migrations/` named `<UTC timestamp>_<group>_<name>.ts` (prefix `p2a_`, `p2b_`, `p2c_`) and register it in `migrations/index.ts`. Any seed or content script must call the existing non-prod guard (`lib/assert-non-prod`) and only run after confirming the local `DATABASE_URL` host is the dev database. Never run against production.

Bullet-list inventory (every one must be replaced; list each in the final PR body):

| # | Page | Current bullet section | Replacement |
|---|---|---|---|
| 1 | About | "Who it is for" `Checklist` | `LabeledBlocks` with a short audience descriptor each, beside a `SplitFeature` image |
| 2 | Programs | per-program "Who it's for", "What you'll develop", "What you leave with" `Checklist`s inside `ProgramBody` | `SpecTable` comparison across the 3 programs (hub); detail uses `LabeledBlocks` |
| 3 | Programs | "Why learn" `Checklist` | `FactStrip` plus `PullQuote` |
| 4 | Programs | FAQ `<details>` | `AccordionList` (restyle, same content) |
| 5 | Cohorts index | card grid of equal cells | feature card for the next open cohort plus a list rows layout |
| 6 | Single cohort | `ProgramBody` checklists | `Timeline` for what you develop, `SpecTable` for facts, `LabeledBlocks` for who it is for |
| 7 | One-on-One | checklists plus facts box | `SpecTable` (duration, sessions, included), `Sequence` for how sessions run |
| 8 | Workshops | checklists | `LabeledBlocks` per format, `Sequence` for engagement steps, split image |
| 9 | Partnerships | "Partnership shapes" `Checklist` | `SpecTable` (shape / what you get / who it suits) |
| 10 | Partnerships | `DefinitionGrid` of opportunities | `SplitFeature` rows alternating image side |
| 11 | Resources | "categories" `Checklist` under articles | inline filter chips linked to anchors, not a list |
| 12 | Single resource | description plus format lines | `SpecTable` (format, type) beside the download form, "what's inside" as `LabeledBlocks` if data exists |
| 13 | Events | "What to expect" numbered boxes and "Event types" icon grid | `Sequence`-style rows without icons; event types become a single typographic row of four labeled blocks with no icons |
| 14 | Single event | `highlights` dot list | `Timeline` or `LabeledBlocks` (what you will learn) |
| 15 | Agency | numbered `h3` services list | `SplitFeature` stacked services with images, `Sequence` retained for approach |
| 16 | Contact | icon channel list | `LabeledBlocks` channels without icons, email as the lead item |

If the code shows a list not in this table when you reach a page, replace it too and add it to the PR body.

### 3.1 About (`app/(site)/about/page.tsx`, `components/about/AboutPage.tsx`)
Current: `Masthead` with image, a 2-col founder band (text left, image right), "approach" `DefinitionGrid`, "who it is for" `Checklist`, `CtaBand`. Renders through `AboutPage`, fed by the CMS parity guard (`parity.ts` types `AboutContent`: hero, founder, approach items, audience string[], close).
Target:
- Hero: keep image masthead; title `display-1`, lede `max-w-2xl`, one primary CTA.
- Founder: keep the split but add a `PullQuote` taken from the first founder paragraph; image `aspect-[4/5]`, larger on `lg` (`lg:grid-cols-[0.9fr_1.1fr]`), text `max-w-prose`.
- Approach: replace the equal `DefinitionGrid` with `Sequence` or a `LabeledBlocks` layout (large title column, body column) so items read as principles, not cards.
- Audience (#1): `LabeledBlocks`, each item a short audience name (existing string) with no invented facts; keep strings as the label and reuse `approach`-style body only if CMS has one. Pair with a full-bleed `img.academyGroup` band for presence.
- Close: `CtaBand`.
CMS: parity guard stays strict. Do not change the `AboutContent` shape in a breaking way. If a pull quote is derived from existing paragraphs, no schema change. Any new optional field must be added to `parity.ts` (`optText` style), the `founder-story` block, a migration, and `parity.test.ts`.
Files: `components/about/AboutPage.tsx`, `components/site/kit.tsx` (additions), `lib/page-blocks/parity.ts` (only if fields added), tests.
Acceptance: parity tests green; CMS about page still renders in preview; no eyebrow; 375px stacks cleanly; audience list no longer a bullet list.

### 3.2 Programs (`app/(site)/programs/page.tsx`, `components/programs/ProgramBlocks.tsx`, `lib/pages/programs.ts`)
Current: `Masthead` with a kicker prop (ignored), then three `ProgramSections` bands each with title, descriptor, paragraphs and per-section `Checklist`, then "Why learn" checklist, FAQ `<details>`, `CtaBand`.
Target:
- Hero with image (`img.courseSocial` or similar from `images.ts`), two actions.
- A comparison band at the top of the hub: `SpecTable` across Cohort / One-on-One / Workshops (audience, format, duration, price shown only where data exists, CTA per column). Data from `lib/pages/programs.ts` and catalogue (`loadCatalogue`); add a `compare` field to `ProgramCopy` (optional) rather than hard-coding in JSX.
- Each program: alternating `SplitFeature` (image left/right), paragraph, and a compact `LabeledBlocks` for "who it's for" and "what you'll develop"; a single primary CTA each.
- Why learn (#3): `FactStrip` or `PullQuote`.
- FAQ (#4): `AccordionList`.
- Close: `CtaBand`.
Edit `ProgramBody` additively: add `layout?: "default" | "split"` and keep default output identical, because `ProgramDetail` also uses it.
CMS: program copy lives in `lib/pages/programs.ts` (code). Add optional `image` and `compare` there. No DB change needed.
Acceptance: three programs reachable via anchors; every old fact still present; hub readable at 375 with the table stacked.

### 3.3 Cohorts index (`programs/cohorts/page.tsx`)
Current: Masthead, then a `gap-px` grid of equal cells (title, summary, next cohort, seats, price, link).
Target: lead row for the soonest open cohort (large, image from the course `image` media or `img.cohortPage`, date and seats as a `FactStrip`, primary CTA), remaining cohorts as list rows with date, price and an arrow link (no equal grid). Empty state: keep text, add a CTA to register interest. Keep `gridFillSpan` out of it.
Data: `resolveCourseRows`, `coursePrice`, `nextCohortLine`, `seatsLeftLine` unchanged. Courses already have an `image` upload field (`collections/Courses.ts`); use it when present.
Acceptance: next cohort link works; price format unchanged.

### 3.4 Single cohort (`programs/cohorts/[slug]/page.tsx` + `ProgramDetail`)
Current: header with back link, `ProgramBody` (title, descriptor, paragraphs, checklists), `ProgramFacts` box, then a raised band with Apply/Pay. Pay button via `PayButton` (`programPayTarget`).
Target: split header (title, lede, facts and the pay/apply actions on one side, course image on the other); `SpecTable` replaces `ProgramFacts` styling (add `ProgramFacts variant="table"`, default unchanged); "what you'll develop" as `Timeline`, "who it is for" as `LabeledBlocks`, "what you leave with" as a labeled pair; the action band keeps `payAction`, adds a mobile `StickyAction` with the same props (do not re-implement pay logic; pass the same `payAction` node or link). Price panel and pay copy remain "Pay and enroll".
Acceptance: pay button renders in the same conditions as before (`price-cta` tests); Apply link unchanged; priced and unpriced states both checked.

### 3.5 One-on-One (`programs/one-on-one/page.tsx`)
Current: `ProgramDetail` with facts (price, duration, sessions, included) and enquiry form or pay button (`Pay and book`).
Target: split header with image (`img.mentorshipTalk` or `courseGrowth`; do not use mentor pages that were removed), `SpecTable` for facts (included list rendered as table rows), a `Sequence` "how it runs" built from the catalogue (`sessionCount`, `daysPerWeek`, `durationWeeks`) with no invented content; enquiry form unchanged beside a short reassurance block.
Acceptance: pay path unchanged when priced; enquiry form submits when unpriced.

### 3.6 Specialized Workshops (`programs/specialized-marketing-workshops/page.tsx`)
Current: `ProgramDetail` with `workshopProgram` copy and the workshop enquiry form.
Target: split hero with image (`img.eventWorkshop`), `LabeledBlocks` per section, a `Sequence` for the engagement (brief, design, deliver) only if present in `workshopProgram`; otherwise reuse existing section headings; form moved into a two-column band (value on left, form on right) with an `id="enquiry"` anchor kept.
Acceptance: form fields and enquiry type unchanged.

### 3.7 Resources hub (`resources/page.tsx`, `lib/pages/resources-hub.ts`)
Current: Masthead (kicker prop ignored), a band holding only the heading `resourcesCategories.title` (empty band, remove), articles band with a `Checklist` of categories and a `gap-px` grid, tools band with a grid, subscribe band.
Target: lead article feature (largest cover, `display-3` title) plus a two-column list of the rest as rows with thumbnail; categories as anchor chips; tools as a table-like list (title, type, format, Download link) instead of cards; subscribe band as a split with a short pitch. Keep `EmptyProof` states.
Acceptance: no empty band; links `/resources/<slug>` unchanged; newsletter form unchanged.

### 3.8 Single resource (`resources/[slug]/page.tsx`)
Current: article header with cover and `max-w-3xl` paragraphs; tool header with `ResourceDownloadForm`.
Target (article): wider cover with caption, byline row (author, date, read time only if computed from body), body `max-w-prose text-lg leading-8`, first paragraph as a lede, a closing "Keep learning" block with next article and a subscribe link. Target (tool): split header with the resource image (`img.res*`) and the form as the strong CTA card; `SpecTable` for format and type. Keep `ResourceDownloadForm` untouched.
Acceptance: download flow unchanged; static params unchanged.

### 3.9 Partnerships (`partnerships/page.tsx`, `lib/pages/partnerships.ts`)
Current: Masthead, "why" paragraphs, opportunities `DefinitionGrid` (2 cols), "shapes" `Checklist`, steps `Sequence`, enquiry split with `EnquiryForm`, `CtaBand`.
Target: image masthead; "why" as a `SplitFeature` with `PullQuote`; opportunities (#10) as alternating `SplitFeature` rows; shapes (#9) as `SpecTable`; steps become `Timeline`; enquiry band keeps id `enquiry` and form fields; `FactStrip` only if real numbers exist in copy (do not invent).
Acceptance: `EnquiryForm` props unchanged; anchors work.

### 3.10 Agency (hidden; `agency/page.tsx`, `lib/pages/agency.ts`)
Current: Masthead, numbered services as stacked `h3` blocks (manual "1." prefix), approach `Sequence`, `CtaBand` in the middle, audience paragraph, enquiry band, relationship paragraph. Gated by `agencyEnabled`; robots follow it. Do not change that gating.
Target: services (#15) as `SplitFeature` rows (no manual numbering); approach `Timeline`; audience as a `PullQuote`; move `CtaBand` to the end after the enquiry; relationship paragraph becomes a small note under the form.
Acceptance: `agencyEnabled` false still yields noindex; page still reachable by URL.

### 3.11 Events (`events/page.tsx`, `components/events/*`)
Current: image Masthead, a 3-box stat row (11px captions), `EventTypeNav`, featured event plus `EventCard` grid, "Event types" icon grid (4 cards), "What to expect" numbered boxes, bottom CTA box. Gated by `eventsEnabled`.
Target: stat row becomes a `FactStrip` with readable captions; keep `EventTypeNav` and `FeaturedEvent` (restyle only via additive props); event cards stay a content grid; "Event types" (#13) becomes one typographic row of four labeled blocks with no icons (remove the `Video/Sparkles/Users/MessageCircle` imports); "What to expect" becomes `LabeledBlocks` beside a photo (`img.communityEvent`); closing `CtaBand` replaces the boxed CTA, with join and apply actions.
Acceptance: filter by `?type=` still works; empty states unchanged; `eventsEnabled` gate unchanged.

### 3.12 Single event (`events/[slug]/page.tsx`)
Current: full-height image hero with date tile, a details list with icons, `highlights` dot list, sticky register aside with `EventRegisterButton`, "Up next" card.
Target: slightly shorter hero (`min-h-[60svh]`), date tile kept; a `FactStrip` for date, time, venue, price (icons dropped or kept as plain glyphs, no icon cards); highlights (#14) as `LabeledBlocks` titled "What you will get" (use existing strings); register card keeps the same elements and `EventRegisterButton` props; add `StickyAction` on mobile that links to the register card anchor (do not call registration logic from it). Keep the preview-only notice and sign-in note.
Acceptance: register button states unchanged for free, paid, signed-out, unpublished.

### 3.13 Contact (`contact/page.tsx`)
Current: image Masthead, a raised band with a left channel list (icon squares, 4 items) and a right form card (`ContactForm`).
Target: channels (#16) as `LabeledBlocks`, email as the lead item with a large `mailto` link, no icon squares; form card gets a heading, a response-time line only if the code already states one, and sticks on `lg`; a final band with the WhatsApp link as a clear secondary CTA.
Acceptance: `?type=` default still preselects; email value comes from `getSiteSettings()` and is never hard-coded.

---

## 4. Execution plan

Three parallel groups, each in its own worktree from origin/dev. Prompts are in `/workspace/tsa-polish/` (prompt-p2a/b/c.md, prompt-int.md, shared rules in common.md).

| Group | Branch | Worktree | Port | Pages |
|---|---|---|---|---|
| A | `feat/polish-about-partnerships` | `/workspace/smn-fe-p2a` | 3104 | About, Partnerships, Agency, Contact |
| B | `feat/polish-programs` | `/workspace/smn-fe-p2b` | 3105 | Programs, Cohorts, single cohort, One-on-One, Workshops |
| C | `feat/polish-resources-events` | `/workspace/smn-fe-p2c` | 3106 | Resources, single resource, Events, single event |

Per group:
1. Read `web/AGENTS.md` and `web/CLAUDE.md`. `npm ci` in `web/` if needed.
2. Screenshot BEFORE at 1280 and 375 (local build or production URL) into `/workspace/tsa-polish/out/<group>/`. Also screenshot home before and after to prove it is unchanged.
3. Implement. Kit additions go in a NEW file per group to avoid merge conflicts: A `components/site/layouts.tsx` (the shared set above), B `components/programs/layouts.tsx`, C `components/events/layouts.tsx`. If a group needs a primitive that another group also needs, it builds a local copy and the integration step dedupes into `site/layouts.tsx`. Do not edit existing kit exports.
4. Migration files (if any) prefixed `p2a_`, `p2b_`, `p2c_`. Register in `migrations/index.ts` last, so conflicts there are trivial.
5. Checks: `npm run typecheck`, `npm run lint` (0 errors), vitest, `npm run build`, relevant Playwright specs (update selectors that changed).
6. Commit with clear messages. Push the branch. DO NOT open a PR. No force-push, no rebase.
7. Write `SUMMARY.md` in the screenshot dir (not in the repo) and print a `RESULT:` block with branch, head SHA, check results, screenshot paths, risks.

Integration (branch `feat/public-ui-pass`, from origin/dev, worktree `/workspace/smn-fe-uipass`):
1. `git fetch`; for each group branch: `git merge --no-ff origin/<branch>`. Merge, never rebase. Resolve conflicts (expect `kit.tsx`, `migrations/index.ts`, `ProgramBlocks.tsx`); keep both sides' additions.
2. Dedupe duplicated layout primitives into `components/site/layouts.tsx`, one commit.
3. Run `npm ci`, `npm run typecheck`, `npm run lint` (0 errors), `npx vitest run`, `npm run build`, and the Playwright suite.
4. Playwright screenshots at 1280 and 375 for every page in scope plus home. Compare home with the production or pre-change shots (must be identical). Assert no horizontal overflow and no console errors on each page at both widths.
5. Push, then open ONE PR into `dev` titled "Public UI pass 2". Body lists, per page, the bullet-list replacement (table in section 3), screenshot links, tests run, risks, and migration notes. Add the preview URL.
6. Preview URL pattern: `https://smn-git-<branch-slug>-kobinas-projects-3c6d1cf6.vercel.app` (branch slug = branch name with `/` and other non-alphanumerics replaced by `-`, e.g. `feat-public-ui-pass`). Check the preview, not just local.
7. Never merge or release the PR; the owner does that.

---

## 5. Global acceptance checks

- Home page pixel-identical at 1280 and 375 (before vs after). No edits to home components, `lib/pages/home.ts`, or default rendering of shared kit components and block renderers.
- Every in-scope page: at least 3 distinct section structures, no two adjacent bands alike, a real image beyond the masthead (where an image exists), one clear primary CTA, closing `CtaBand`.
- Zero remaining "heading plus bullet list only" sections (see table; search for `Checklist` and `<ul` in the touched files).
- No eyebrow labels anywhere (no `Kicker`, no `eyebrow` class use, no `kicker=` props passed on touched pages).
- Spacing and type follow section 2; body measure at most about 65ch.
- 375px: no horizontal overflow, tap targets at least 44px, no console errors, tables stack.
- Click-to-edit overlay, preview pages, parity guard tests, price-cta tests and PayButton usage unchanged and green. Editor and CMS pages still gated by `VERCEL_ENV`.
- Pay flows still render in the same states: cohort ("Pay and enroll"), one-on-one ("Pay and book"), event register.
- Contact email comes from site settings; `info@socialmarketersnetwork.com` unchanged. US spelling in all copy.
- `npm run typecheck`, `npm run lint` (0 errors), vitest, `npm run build`, Playwright all pass.
- Migrations (if any) are committed, idempotent, DEV database only, and were not run against production.
- No secrets or env changes in the diff.

---

## Progress

Updated Fri Dec 11, 15:08 (Ghana time).

- Plan written (this doc).
- Group branches `feat/polish-about-partnerships`, `feat/polish-programs`, `feat/polish-resources-events`: worktrees exist at `/workspace/smn-fe-p2a`, `/workspace/smn-fe-p2b`, `/workspace/smn-fe-p2c` (from origin/dev). **No code written, no commits, no branches pushed.**
- The Claude Code run was started at 15:07 and all three runs exited at once with "You've hit your 5-hour limit, resets 5:20pm (Africa/Accra)". Nothing was built.
- Integration branch `feat/public-ui-pass`: holds only this plan. No PR is open.
- Left: everything in the execution plan.
- To resume after 17:20 Ghana time: run `/workspace/tsa-polish/run.sh` (setsid), wait for `/workspace/tsa-polish/status.log` to show ALL_DONE, then run `/workspace/tsa-polish/prompt-int.md` in `/workspace/smn-fe-uipass`. Prompts are in `/workspace/tsa-polish/` (`prompt-p2a.md`, `prompt-p2b.md`, `prompt-p2c.md`, `prompt-int.md`).
