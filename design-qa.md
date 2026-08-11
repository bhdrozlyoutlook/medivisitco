# Design QA — Medivisitco landing page

## Evidence

- Source URL: `https://mi-saashub.webflow.io/`
- Source desktop: `design-reference/source/reference-desktop-full.png`
- Source mobile: `design-reference/source/reference-mobile-full.png`
- Implementation desktop: `design-reference/implementation/medivisitco-motion-desktop-full.png`
- Implementation mobile: `design-reference/implementation/medivisitco-motion-mobile-full.png`
- Side-by-side comparisons: `design-reference/implementation/comparison-motion-desktop.png`, `design-reference/implementation/comparison-motion-mobile.png`
- Focused feature comparison: `design-reference/implementation/comparison-features-focused.png`
- Rechecked feature comparison: `design-reference/feature-recheck/comparison-feature-desktop-final.png`, `design-reference/feature-recheck/comparison-feature-mobile-final.png`
- Motion evidence: `design-reference/implementation/medivisitco-motion-before.png`, `design-reference/implementation/medivisitco-motion-after.png`
- Desktop viewport: 1440 × 1000 CSS px, device scale factor 1
- Mobile viewport: 390 × 844 CSS px, device scale factor 1
- Source pixels: desktop 1440 × 11743; mobile 390 × 16287
- Implementation pixels: desktop 1440 × 9908; mobile 390 × 13070
- Density normalization: none; source and implementation were captured at the same CSS width and device scale factor.
- State: landing page at top, navigation menu closed for the full-page comparison.

## Full-view comparison

The implementation preserves the reference's section order, alternating whitespace density, centered heading hierarchy, purple accent palette, rounded image panels, dark integration band, testimonial grid, three-column article section, dark CTA and light multi-column footer. The shorter total page height is an accepted product-content difference: duplicate finance-template copy was replaced with concise Turkish Medivisitco content while the visible section composition and rhythm remain aligned.

## Focused comparisons

- Hero: two-column desktop composition and stacked mobile composition use the source card, glow and phone assets. Heading scale, review row, CTA position and mobile ordering match the reference pattern.
- Feature mosaic: the broken post-hero placement was replaced with an explicit 15-column asymmetric desktop grid. All six cards now have stable positions, the narrow report card no longer crops, and the mobile layout retains a readable vertical order.
- Dark integration section: the missing first-pass art was replaced with the source three-phone composition and eight locally stored tool logos. The tool logos float continuously around the phones.
- Product showcase: the first-pass generic phone trio was replaced with the source phone, field-photo, notification and multi-device assets.
- Motion system: hero copy/cards animate on entry; section headings, cards, benefit content, product gallery, automation panel, testimonials, articles and CTA reveal on scroll with directional/staggered movement. Notification bubbles and CTA side cards use restrained continuous motion. `prefers-reduced-motion` disables nonessential motion.
- Mobile navigation: compared against `reference-mobile-menu.png` and `medivisitco-mobile-menu.png`; the bordered full-width dropdown, centered links and nested Pages menu are working.
- No additional icon close-up was needed: visible decorative and interface assets are local copies of the source files, while navigation controls use simple text and CSS lines.

## Required fidelity surfaces

- Fonts and typography: Poppins is used for display and body text with matching 600/400 hierarchy, tight display letter spacing and responsive 72 px → 39 px hero scale. Turkish wrapping remains readable with no clipping.
- Spacing and layout rhythm: desktop and mobile grids preserve the source hierarchy, section isolation, rounded panel sizes and centered title rhythm. No horizontal overflow or section collision was observed.
- Colors and visual tokens: white canvas, near-black `#080d18`, purple `#5c4ee5`, light lavender badges and neutral gray surfaces match the source visual system.
- Image quality and asset fidelity: 80 source assets were downloaded locally; there are no hotlinked images. Hero, feature, phone, testimonial, article and CTA assets render sharply without placeholder or handmade SVG substitutes.
- Copy and content: product copy was intentionally localized and adapted to Medivisitco while keeping the source hierarchy and approximate line lengths.
- Accessibility and behavior: semantic navigation/buttons, labels and alt text are present. Active tabs expose `aria-selected`. Mobile menu, nested Pages menu and benefit tabs work; `/`, `/login`, `/register` and `/app` return HTTP 200. Browser console errors: none.

## Comparison history

### Pass 1 — blocked

- P1: lazy-loaded image regions were blank in the initial full-page capture. Fixed by scrolling through the page before capture and waiting for image decode.
- P1: dark integration panel lacked the reference's phone composition. Fixed with the three original local phone assets.
- P2: hero used only the floating card. Fixed by adding the source glow and two-phone composition with desktop/mobile placement.
- P2: the product showcase used a generic repeated phone layout. Fixed with the source phone, field photo, notification bubbles and multi-device panel.
- P2: mobile menu appeared closed during automation because the QA run used a blocked cross-origin host. Fixed by validating through `localhost`; mobile and nested menus now pass.

### Pass 2 — passed

- Re-captured desktop and mobile at matching viewports.
- Confirmed all primary routes return 200, benefit tab selection becomes active, menus open, and no console errors occur.
- No actionable P0, P1 or P2 findings remain. Minor text-length differences are expected Medivisitco localization, not unresolved layout defects.

### Pass 3 — user-reported post-hero issue, fixed and passed

- P1: the feature mosaic after the hero used ambiguous grid placement; cards collided into one column and the sixth card was hidden. Fixed with explicit desktop/tablet/mobile placement and verified in the focused source/implementation comparison.
- P1: the reference's reveal choreography was absent. Added a reusable Intersection Observer reveal system with up/left/right/scale variants and stagger delays.
- P2: the dark integration panel lacked the reference's floating tool-logo motion. Added the original local tool assets and continuous floating motion without external hotlinks.
- P2: the final report card was cropped by `object-fit: cover`. Corrected its column width and rendered it with `object-fit: contain`.
- Motion test: the first feature card measured near-zero opacity with a 54 px downward transform before entry, then `opacity: 1` and `transform: none` after scrolling into view.
- Final desktop audit: 0 unrevealed visible elements, 0 console errors, tabs changed content correctly, and all primary routes returned HTTP 200.
- Final mobile audit: menu opens correctly; only two intentionally CSS-hidden testimonial cards report zero-height unrevealed nodes.

### Pass 4 — feature section source reconstruction, fixed and passed

- P1: the previous feature area resembled the source but used a simplified six-card mosaic. Source DOM measurement showed a nested composition: a 947 px left area containing two 600 px cards and three 329 px cards, plus a separate 316 px right column containing QR, download and phone cards.
- Rebuilt the section with all eight original local image assets, including the previously omitted independent phone and download-link assets.
- Desktop evidence at 1440 px: source and implementation are both 1550 px high; the feature layout begins at y=424; primary card dimensions now match at 461×600, 300×329, 316×288 and 316×504.
- Mobile evidence at 390 px: source and implementation are both 3412 px high. Card y positions, widths and heights match in sequence: 358×467, 358×496, 358×392, 358×395, 358×318, 358×344, 358×81 and 358×450.
- Typography was normalized to the measured responsive source values: card titles 28/36.96 desktop and 22/29.04 mobile; body copy 16/28 desktop and 14/24.5 mobile; technology labels 14/24.5 and 16/28.
- Post-fix capture reports no horizontal overflow, no console errors and no unrevealed feature elements on desktop or mobile. Turkish Medivisitco copy remains the only intentional content difference.

### Pass 5 — Syncly hero reconstruction, fixed and passed

- New hero source: `https://syncly-website-template.webflow.io/`.
- Source evidence: `design-reference/syncly-hero/source-desktop-hero-full.png`, `design-reference/syncly-hero/source-mobile-hero-full.png`, initial loader captures, source HTML/CSS and measured DOM JSON.
- Implementation evidence: `design-reference/syncly-hero/local-desktop-settled.png`, `design-reference/syncly-hero/local-mobile-settled.png`, `design-reference/syncly-hero/local-desktop-initial.png`, `design-reference/syncly-hero/local-mobile-menu.png`.
- Combined visual QA: `design-reference/syncly-hero/comparison-desktop.png` and `design-reference/syncly-hero/comparison-mobile.png`; source is left and Medivisitco is right at identical viewports and states.
- Desktop geometry at 1440 px matches the source: navigation 72 px; hero ends at y=1974; app pill 156×40 at x=642/y=160; h1 1280×269 at x=80/y=248 with 112/134.4 typography; phone stage 688×722 at x=376/y=679; content begins at y=1561; partner strip begins at y=1698.
- Mobile geometry at 390 px matches the source: navigation 60 px; hero ends at y=1068; app pill 149×40 at x=121/y=80; h1 342×115 at x=24/y=168 with 48/57.6 typography; phone stage 278×292 at x=56/y=363; content begins at y=735; partner strip begins at y=919.
- Source BDOGrotesk, Playfair Display italic, Material Symbols, both phone mockups, four avatars and five partner logos are stored locally; there are no runtime hotlinks to the Webflow source.
- The left phone asset was adapted with the built-in ImageGen edit workflow so the embedded Syncly lockup reads `MediVisitco`; the final transparent project asset is `web/public/syncly-assets/mockup-left-medivisitco-v3.png`.
- Entry loader, hero reveal, rotating italic action word, moving partner strip, working primary/secondary CTAs and responsive mobile menu are implemented. `prefers-reduced-motion` removes nonessential motion.
- Turkish copy and Medivisitco branding are intentional product adaptations; measured hierarchy, alignment, spacing, color, typography and interaction states remain faithful to the source.
- Final focused comparisons show no clipping, horizontal overflow, broken images or actionable P0/P1/P2 visual findings.

## Follow-up polish

- P3: replace the finance-specific text embedded inside inherited mockup images with future Medivisitco product screenshots once the real dashboard UI is finalized.

final result: passed
