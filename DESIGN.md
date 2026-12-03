---
name: ลอยกระทง · ロイクラトン (Loy Krathong)
description: A quiet night river where the krathong is the only light; a Thai–Japanese writing ritual across phone, host and projector.
colors:
  midnight: "#090E19"
  deep-river: "#142331"
  river-sunken: "#0F1A26"
  river-raised: "#1C3043"
  jade: "#254039"
  jade-ink: "#8EC3A7"
  champagne-gold: "#D4B477"
  gold-hi: "#E2C78E"
  gold-lo: "#B8975A"
  gold-ink: "#17120A"
  candle-flame: "#E9A23B"
  warm-ivory: "#F5F0E6"
  ivory-2: "#CFC9BC"
  ivory-3: "#A8A397"
  hairline: "rgba(245, 240, 230, 0.12)"
  hairline-strong: "rgba(245, 240, 230, 0.22)"
  gold-tint: "rgba(212, 180, 119, 0.1)"
  paper: "#F7F1E3"
  ink: "#1E1A15"
  ink-2: "#6E6558"
  vermilion: "#E07A5F"
  amber: "#D9A54A"
typography:
  display:
    fontFamily: "Trirong, Shippori Mincho, serif"
    fontSize: "clamp(42px, 12.5vw, 56px)"
    fontWeight: 500
    lineHeight: 1.35
  headline:
    fontFamily: "Trirong, Shippori Mincho, serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.45
  title:
    fontFamily: "Trirong, Shippori Mincho, serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.45
  body:
    fontFamily: "Anuphan, Zen Kaku Gothic New, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Anuphan, Zen Kaku Gothic New, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  bilingual-subline:
    fontFamily: "Shippori Mincho, serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.32em"
  learn-th:
    fontFamily: "Noto Sans Thai Looped, Anuphan, sans-serif"
    fontSize: "clamp(30px, 9vw, 40px)"
    fontWeight: 400
    lineHeight: 1.6
  learn-ja:
    fontFamily: "Klee One, Zen Kaku Gothic New, serif"
    fontSize: "clamp(30px, 9vw, 40px)"
    fontWeight: 400
    lineHeight: 1.6
  stage-display:
    fontFamily: "Trirong, serif"
    fontSize: "clamp(44px, 5.4vw, 116px)"
    fontWeight: 500
    lineHeight: 1.35
rounded:
  hairline: "4px"
  sm: "6px"
  md: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "28px"
  host-gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.champagne-gold}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.sm}"
    padding: "6px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.gold-hi}"
  button-primary-active:
    backgroundColor: "{colors.gold-lo}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.sm}"
    padding: "6px 20px"
    height: "48px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ivory-2}"
    rounded: "{rounded.sm}"
    height: "48px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "#F1A28C"
    rounded: "{rounded.sm}"
    height: "48px"
  input:
    backgroundColor: "rgba(9, 14, 25, 0.55)"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    height: "50px"
  segmented-option-selected:
    backgroundColor: "{colors.river-raised}"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.hairline}"
    height: "44px"
  row:
    backgroundColor: "transparent"
    textColor: "{colors.warm-ivory}"
    padding: "18px 4px"
  sheet:
    backgroundColor: "{colors.deep-river}"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.md}"
  paper-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hairline}"
    padding: "22px 20px 20px"
  float-chip:
    backgroundColor: "rgba(9, 14, 25, 0.72)"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "44px"
---

# Design System: ลอยกระทง · ロイクラトン (Loy Krathong)

## Overview

**Creative North Star: "The Night River"**

A night river under a full moon, where the krathongs' candles are the warmest light. Every surface is the dark water itself: Midnight and Deep River grounds, ivory text, and a single champagne-gold accent that behaves like reflected candlelight. The interface does not decorate the festival; it gets out of the way so that the participant's own handwriting, carried on a real-time 3D krathong, is the brightest thing on any screen.

The system serves three surfaces from one stylesheet. The phone is a single 560px column with one action per step and a fixed bottom action bar. The host page is a dense, hairline-divided control board that shows state before controls. The projector stage is full-bleed 3D river with a small HUD (mark, counter, QR, feed) sized in viewport units to be read from twenty metres in a dim hall. Structure comes from 1px hairlines and rows, not cards; containers appear only when something floats over the 3D scene or camera.

Thai and Japanese are equal citizens. Every guest-facing title is a pair: a Thai line in Trirong and a Japanese line in Shippori Mincho, with the font priority swapping when the interface runs in Japanese. Learning text gets its own handwriting-adjacent faces, Noto Sans Thai Looped and Klee One, so the script being learned always looks like something a hand could write. The brief rejected the festival-poster default outright: no neon purple, no gradient text or fills, no glowing cards, no emoji. That rule binds the interface, not the world. The sky, the moon and its halo, candlelight on the water and distant lanterns may use gradients and light, because they are the place the participant stands in; buttons, text and cards never do.

**Key Characteristics:**
- Night ground (Midnight #090E19 / Deep River #142331) with Warm Ivory text; one accent, Champagne Gold.
- Hairline rows and 1px dividers instead of cards; 6px and 12px radii only.
- Bilingual Thai–Japanese title pairs; dedicated learning faces for the target script.
- Handwriting always lives on Paper with Ink, never on the night ground.
- Light comes from the environment (the 3D scene and the CSS night river behind the phone), never from UI chrome.
- Calm, decelerating motion on one easing curve; reduced motion removes travel and keeps opacity and colour feedback.

## Colors

A near-monochrome night palette in which gold is the only voice and paper is the only bright surface.

### Primary
- **Champagne Gold** (`champagne-gold`): the single accent. Primary buttons, focus outlines, the caret, active progress segment, selected rings, leading row icons, the brand mark stroke, links. **Gold Hi** (`gold-hi`) is its hover state and the stage's emphasis text (counter, feed wish, Japanese sublines); **Gold Lo** (`gold-lo`) is its pressed state, completed progress segments and the empty-state mark. **Gold Ink** (`gold-ink`) is the only text color on gold fills. **Gold Tint** (`gold-tint`) marks a selected row or pressed toggle.

### Secondary
- **Jade** (`jade`): the river's green depth. Used as the "open" host-state fill (at 50%) and a krathong swatch. **Jade Ink** (`jade-ink`) is its legible text form: connected dot, "open" state, completed characters, the camera-ready shutter.

### Tertiary
- **Candle Flame** (`candle-flame`): exists only as the flame inside the brand mark (and as one krathong paint swatch). Never a UI accent.

### Neutral
- **Midnight** (`midnight`): page ground on all three surfaces, the action bar, the write pad, the stage canvas clear.
- **Deep River** (`deep-river`): raised floating surfaces (sheets, dialogs, toasts at 97%). **River Sunken** (`river-sunken`) and **River Raised** (`river-raised`) are its neighbours; River Raised fills the selected segment and the custom-swatch chip.
- **Warm Ivory** (`warm-ivory`): primary text. **Ivory 2** (`ivory-2`) secondary text and descriptions; **Ivory 3** (`ivory-3`) tertiary text, placeholders, idle chevrons.
- **Hairline** (`hairline`) and **Hairline Strong** (`hairline-strong`): every divider, row rule, button outline and input stroke is ivory at 12% or 22% alpha.
- **Paper** (`paper`), **Ink** (`ink`), **Ink 2** (`ink-2`): the handwriting surface: paper card, write-pad box, pattern cells, stage sign cards, host thumbnails.
- **Vermilion** (`vermilion`) and **Amber** (`amber`): state only. Vermilion is error and disconnected; Amber is warning and the "waiting" host state.

### Named Rules
**The One Light Rule.** Champagne Gold is the only accent. Jade, Amber and Vermilion speak state, Candle Flame lives only in the mark, and krathong paint swatches belong to the participant, not the interface.

**The Paper Rule.** Handwriting is always shown on Paper with Ink, framed by a 1px inset ink hairline. Never place a participant's strokes directly on the night ground.

**The Alpha Hairline Rule.** Dividers and strokes are Warm Ivory at 12% (rest) or 22% (emphasis), rising to about 32-34% on hover. Do not introduce opaque grey borders.

## Typography

**Display Font:** Trirong (Thai) with Shippori Mincho; the order swaps to Shippori Mincho first when the interface language is Japanese.
**Body Font:** Anuphan with Zen Kaku Gothic New and system-ui; swaps likewise for Japanese.
**Learning Fonts:** Noto Sans Thai Looped (Thai target text), Klee One (Japanese target text).
**Mono:** ui-monospace / Cascadia Mono, only for the stage URL and keyboard keys.
**Tokens:** every stack is a custom property in `public/css/style.css`: `--font-th-display`, `--font-ja-display`, `--font-ja-body` and `--font-mono` name the faces; `--font-display` and `--font-body` are the roles, and `body[data-lang='ja']` re-points them at the Japanese faces. Components use the role tokens; a hardcoded `font-family` stack is a bug. Measured with Chrome's platform-font report, no Thai or Japanese text on the phone, host or stage falls back to a system face.

**Character:** A high-contrast Thai serif and a Japanese Mincho give titles a ceremonial, literary voice; Anuphan and Zen Kaku Gothic keep the working text plain and calm. The learning faces are deliberately hand-like so the script being learned reads as writable.

### Hierarchy
- **Display** (500, clamp(42px, 12.5vw, 56px), 1.35): the phone welcome title only.
- **Headline** (500, 30px, 1.45, balanced wrap): one per phone step.
- **Title** (500, 22px, 1.45): host section heads, dialog and sheet titles, the "sent" card; 24px in the custom-wish form.
- **Body** (400, 16px, 1.65): all running text; secondary copy in Ivory 2 at 1.6.
- **Label** (400, 13-14.5px, 1.5): field labels, progress, metadata, host small print, in Ivory 2 or Ivory 3. No uppercase.
- **Bilingual subline** (Shippori Mincho 500, letter-spaced 0.12-0.4em, usually Gold or Gold Hi): the Japanese half of a bilingual name or title, set directly under its Thai line. Wordmark 12px / 0.2em, welcome 18px / 0.32em, stage 15-44px.
- **Learning text** (400, clamp(30px, 9vw, 40px), 1.6): the target-language wish; wish rows at 20-22px / 1.55; readings in Gold italic, kana and meanings in Ivory 2.
- **Stage scale** (viewport-clamped): banner clamp(44px, 5.4vw, 116px); counter clamp(44px, 3.8vw, 84px) tabular lining numerals in Gold Hi; lesson text clamp(34px, 3.7vw, 80px); nothing on the stage HUD drops below 15px.

### Named Rules
**The Open Vowel Rule.** Thai stacks marks above and below the line. Display never goes below 1.35 line-height, body below 1.5, and learning text below 1.5. Never clip Thai or Japanese.

**The Bilingual Pair Rule.** A guest-facing title is a Thai line plus a Japanese line, neither one a footnote. Swap font priority with `data-lang`, not by translating one away.

**The Learning Face Rule.** Text the user is learning to write is set in Noto Sans Thai Looped or Klee One, never in the UI body face.

## Layout

Three spatial models share one token set.

- **Phone:** a single column, max 560px, 20px side gutters, steps entering with 28px top padding and 28px under the head. A fixed bottom action bar (Midnight with a top hairline, inner max 520px) carries the one primary action; content reserves 128px plus the safe area beneath it, and `scroll-padding` keeps a focused or scrolled-to control clear of the bar. Safe-area insets are honoured top and bottom. A five-segment 2px progress bar sits under the top bar. The welcome is the one full-bleed phone screen: the 3D krathong hero (up to 540px wide, sized to the viewport so the language choice stays above the fold) over the night scene, then the bilingual title, then two 84px language rows.
- **Host:** a live-event control board. A sticky top bar with the state badge, an inline stats strip (38px tabular numbers), then the board, every region divided by hairlines. Above 1180px it fills the viewport (100dvh) in three columns: ceremony over moderation, lessons, stage controls; each column scrolls inside itself, so the ceremony control, the state and the newest krathongs to moderate are visible without scrolling the page. Under 820px of height the opened-ceremony pad collapses to a one-line confirmation. At 1180px the board becomes two columns (ceremony and moderation, lessons and stage); at 820px one column. The moderation section appears once the ceremony has started or anything has been sent. Host controls are 44px.
- **Stage:** full-bleed canvas; HUD pinned to the corners in viewport units (title top-left at 4vh / 3.4vw, counter top-right, QR bottom-right, feed bottom-left at 34vw wide). Center is reserved for the river, the opening banner and the lesson panel (max 80vw / 1540px). Wish cards are a few readable notes over the water, never a wall: at most 12 at once (fresh arrivals first, then the nearest), 6 in "near only" mode, never above 30% of the screen height so the sky and moon stay clear, and never under a HUD panel or each other, including while a card eases to a new spot. The far bank is a floodlit wat (a gold bell chedi between two tiered-gable halls with chofa, joined by a lit cloister), painted once into a canvas billboard; it brightens with the ceremony and its reflection streaks down the river. Both banks are a lived-in riverside town: palms, rain trees, banana and bamboo, stilt houses with lit windows, and people at the water's edge holding candles or phones, painted as cards from one atlas with moon and lamp light baked in so a venue laptop keeps its frame rate; the town warms as the ceremony opens. Krathongs scatter rather than queue: each guest's krathong picks, from its id, which bank to set off along, how far it glides out from the pier, its pace, its lane across the river and a slow sideways wander, and close neighbours ease apart along and across the current, so the river fills evenly instead of piling up at one spot. The host's krathong keeps the centre lane.
- **Sheets** are bottom sheets on phones and become centered dialogs from 760px.
- **Rhythm:** 4 / 8 / 12 / 20 / 28 / 32px are the recurring steps; rows pad 14-18px vertically.

### Named Rules
**The One Action Rule.** A phone step has exactly one primary (gold) button, in the action bar. Everything else is secondary, quiet or a row.

## Elevation & Depth

The interface is flat and tonal; depth belongs to the 3D river. Surfaces separate by hairline and by a step in river tone (Midnight to Deep River to River Raised). Shadows exist only on things that physically float: dialogs, sheets and toasts over the scene, the paper card and write-pad box lifted off the ground, and sign cards over the stage river. Over 3D or camera, chrome uses translucent Midnight panels (72-90%) rather than blur. Stage text carries a dark halo, never a light one, so it reads over moving water on a washed-out projector.

### Shadow Vocabulary
- **Lift** (`--shadow-1`): paper card, note card, write-pad box.
- **Float** (`--shadow-2`): sheets, dialogs, toasts, the loupe.
- **Stage panel** (`0 40px 120px -30px rgba(0,0,0,0.85)`): the projected lesson panel only.
- **Selection ring** (`0 0 0 2px midnight, 0 0 0 3.5px gold`): selected swatch and pen; a ring, not a glow.
- **Dark halo** (`text-shadow` in rgba(4,7,13,0.85-0.9)): stage HUD and swipe hint text.

### Named Rules
**The Only Light Rule.** Light comes from the world: in 3D the candle flame, the moon, water reflections and a restrained bloom pass; behind the phone UI the CSS night river (a sky gradient down to the horizon, the moon with a soft halo, a moon path of glints, a few far lanterns). Environmental gradients and glows are allowed only there, and only where the real light would be. UI chrome (cards, buttons, text) never emits light: no colored outer shadows, no luminous text-shadows.

**The Quiet Steps Rule.** The full night scene (moon, hills, far lights) belongs to the welcome. On the working steps it fades out on the step's 260ms and only the river ground stays, so nothing sits behind a title or a control: no stray hairline may read as a second divider beside a real one.

## Shapes

Two radii and a hairline. 6px (`sm`) for interactive controls (buttons, inputs, segmented control, host state badge); 12px (`md`) for floating containers (sheets, dialogs, toasts, status lines, stage QR and lesson panels). Paper-like things (paper card, pattern cells, sign cards, thumbnails, keyboard keys) use a tighter 4px so they read as cut paper. Circles are reserved for swatches, pens, dots, the shutter and drag handles; the full pill only for the float chip. Icons are 24-unit line drawings at 1.5px stroke, round caps and joins, in currentColor; the krathong mark shares that drawing language with a filled flame.

## Components

### Buttons
Quiet, tactile, outlined by default; gold is earned.
- **Shape:** gently rounded (6px), 48px tall by default; small 40px (44px on coarse pointers), large 56px; icon-only buttons are square.
- **Primary:** Champagne Gold fill, Gold Ink text at 600, 20px side padding. Hover to Gold Hi, press to Gold Lo.
- **Secondary (default):** transparent with a Hairline Strong outline and ivory text; hover adds an 8% ivory tint.
- **Quiet:** no outline, Ivory 2 text that brightens to ivory on hover.
- **Danger:** vermilion outline at 45% with light vermilion text; only inside confirmations and moderation.
- **Pressed toggle:** Gold Tint fill, 60% gold outline, Gold Hi text.
- **States:** press scales to 0.98 over `--t-press`; disabled is 40% opacity; busy hides the label behind a 1.5px spinner.

### Segmented control
- **Style:** a 6px track with a hairline border on translucent Midnight; options are text-only.
- **State:** the checked option fills with River Raised plus an inset Hairline Strong; options are 44px tall on touch. Arrow keys move selection (radiogroup).
- **Zone tiles** (colour check): a four-column grid of 80px tiles, each a 28px dot in that zone's current colour over its name. The selected tile takes a gold ring and a Gold Hi label. Picking a tile scrolls the swatches into view and lights that part of the 3D krathong for 1.4s, so the choice is visible on the object, not only on the control.

### Rows
The system's main list and choice pattern, replacing cards.
- Full-width buttons between hairlines, 18px vertical padding, a leading gold icon, a text stack, and a trailing chevron that nudges 3px right and turns gold on hover. Hover tint 4%, press 8%. Selected wish rows take Gold Tint with a filled gold check mark.
- **Language choice** (welcome only): the one place rows become panels, because they are the first thing a guest touches and must read as tappable at a glance. 84px tall, 12px radius, river fill with a Hairline Strong edge, a 52px circle holding the script's first letter (ก, あ), the language name over a one-line promise in that language, and a 40px go circle that fills gold on hover and press.

### Cards / Containers
- **Corner Style:** 12px for floating panels; 4px for paper.
- **Background:** Deep River (sheet, dialog, toast) or translucent Midnight over 3D (status line, sent card, stage panels).
- **Shadow Strategy:** see Elevation; Float for overlays, none for in-flow content.
- **Border:** 1px Hairline or Hairline Strong; the stage lesson panel takes a 40% gold border.
- **Internal Padding:** 20-24px.

### Inputs / Fields
- **Style:** 50px min height, 1px Hairline Strong stroke, translucent Midnight fill, 17px text, gold caret; name field 60px / 21px; PIN field centered with 0.5em tracking.
- **Focus:** border turns gold with a 3px gold ring at 16% alpha.
- **Error / Disabled:** messages beneath in Amber (warn) or Vermilion (error); disabled at 50%.

### Navigation
- **Phone:** top bar with the wordmark and a connection indicator (8px dot: jade connected, amber waiting, vermilion off; hidden until the first connection attempt settles, so a fresh load never flashes "offline"), then the 2px five-segment progress (gold now, gold-lo done, hairline ahead) with a step label. Back and forward live in the action bar.
- **Host:** sticky translucent top bar with mark, role, and a state badge (6px, 44px tall, 16px/600) tinted Amber for waiting, Gold for opening, Jade for open. When the connection drops, a Vermilion banner spans the board until the host has reconnected and re-authenticated, and the board then resyncs from the server's snapshot. No connected projector is a fault, not a statistic: its stats cell turns Amber with the warning icon on an 8% Amber tint, and the stage column's note says so in Amber.

### Paper card and sign card (signature)
The handwriting carrier. Paper fill, Ink text, 4px corners, Lift shadow. On stage, sign cards are clamp(140px, 11vw, 280px) wide, hang on gold hairline leaders above their krathongs, and the host's card is a warmer paper with a 1.5px gold ring.

### 3D krathong (signature)
A real-time Three.js krathong replaces every static hero image: banana-leaf base, inner and outer petals and marigolds in four participant-colourable zones (defaults: base #3B1216, inner petal #E3CFA0, outer petal #C9A55C, flower #F5F0E6), a lit candle and incense. It is lit by a cool moon (hemisphere #93A7C0 over #0C141C, directional #DFE7F2) and its own warm candle, tone-mapped Neutral, over the shared scene palette (midnight, river, jade, gold, ivory, mist #33465A). The leaves carry a procedural banana-leaf texture with a bend at every fold; candlelight shines through leaves and flowers, the marigolds form a pom-pom ring, wax drips down the candle, and a contact shadow and a flame streak sit on the water under it. Under reduced motion the flame burns steady. On the phone the welcome hero is up to 540px wide and the colour check's up to 340px (on short phones it takes only the height the rest of the step leaves, at least 180px, and the zone tiles compact to 64px, so both swatch rows clear the action bar); each starts as a low, wide candle glow on the water where the krathong will sit (never a round orb in the sky, which would read as a second moon) and crossfades to the model over 1s once its shaders have compiled in parallel, so the page never stalls on a shader link. The water around every krathong is the same moonlit river: ripples are drawn in the water shader (at most 10 live, fading with distance) and the moon lays a path that widens toward the horizon. The stage renders with 2x MSAA by default (4x looked the same at projector size and cost a quarter of the frame rate on an integrated GPU; `?msaa=4` brings it back); on a weak venue laptop, `?pr=0.8` trades resolution for frame rate, and the frame-rate governor steps resolution down on its own but never during the 14s opening show.

### Motion
One decelerating curve (`--ease`) for everything; `--ease-io` only for looping drifts. Press 140ms, state changes 260ms, entrances 560ms. Entrances rise 10px from 0 opacity with a 3px blur; wish rows stagger by 45ms. Stage transitions run longer (0.7-1.6s) to read across a room.
- **Moments:** the welcome arrives in sequence (title rises at 120ms, the Japanese line tracks in at 260ms, the tagline at 420ms, the language choice at 380ms) while the hero krathong fades in from its candle glow; a step change crossfades the whole screen over 260ms through a View Transition where the browser has one, and the step into the river holds the previous screen until the river's first frame is drawn (at most 900ms) so the crossfade lands on water, never on a dark canvas; a picked swatch pulses once and the krathong part it paints lights briefly; the launch is the one long moment (the krathong glides off, the camera lifts to the moon, then the sent card rises).
- **Over WebGL:** anything that enters over a live 3D canvas (the sent card) rises without the blur, because a blur filter over a moving canvas drops frames.
- **Reduced motion:** a single `--move` custom property (1, or 0 under `prefers-reduced-motion`) multiplies every keyframe's travel, blur and letter-spacing, so reduced motion keeps each fade and colour change and loses the movement. Ambient river loops stop. The 3D scenes read the same query: the camera holds, the launch becomes a short fade, and krathongs on the stage keep drifting because the river's flow is the event itself, but arrivals glide out about 2.8 times slower (same distance) and a wish card that had to move keeps its new place rather than hopping back.
- **Never in the way:** no animation delays input. A tap paints its response within 140ms; measured on the welcome, 54-138ms from touch to the next step on screen.

## Do's and Don'ts

### Do:
- **Do** use Champagne Gold for one primary action per phone step and for focus, selection and leading icons; nothing else is accent.
- **Do** divide content with ivory-alpha hairlines (12% / 22%) and full-width rows before reaching for a container.
- **Do** set every guest-facing title as a Thai line plus a Japanese line, and swap font priority through `data-lang`.
- **Do** set target-language text in Noto Sans Thai Looped or Klee One, with line-height of at least 1.5.
- **Do** keep every touch target at least 44px (buttons, segments, swatches, pens, chips, character cells, drag handles), host controls included: the host runs on whatever tablet or laptop is at the venue.
- **Do** show handwriting on Paper with Ink and a 1px ink inset hairline.
- **Do** animate with `--ease` and the `--t-press` / `--t-state` / `--t-enter` durations, and multiply every keyframe's travel and blur by `--move` so reduced motion keeps the fade.
- **Do** use 1.5px-stroke line icons from the shared icon set, inline SVG in currentColor.
- **Do** give stage text a dark halo and keep stage HUD text at 15px or larger.

### Don't:
- **Don't** use emoji anywhere, in copy, labels or icons.
- **Don't** use gradient fills on surfaces or buttons, or gradient text. Functional fades (the camera scrim, the edge masks on the 3D canvas, the hard-stop range fill) and the environment (the CSS sky and moon halo, the 3D sky and water shading, candle glow) are part of the river and are allowed.
- **Don't** make UI chrome glow: no colored outer shadows, luminous text-shadows or neon edges. Candlelight, moonlight and bloom inside the 3D scene are the world's own light and stay.
- **Don't** use purple or violet in the interface palette.
- **Don't** introduce a second accent; Jade, Amber and Vermilion are state colors and Candle Flame belongs to the mark.
- **Don't** wrap list content in cards; use rows and hairlines.
- **Don't** use radii other than 4px (paper), 6px (controls), 12px (floating panels), circles and the chip pill.
- **Don't** use uppercase labels or opaque grey borders.
