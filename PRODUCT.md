# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Thai and Japanese students and researchers at a university exchange event held at night around Loy Krathong. Three roles share one room:

- **Participants** scan a QR code with their own phone. Each learns to write their name and a wish in the other person's language, writes it on screen or on paper, colours a krathong, and floats it.
- **The host (MC)** runs the evening from a laptop: teaches the wishes on the big screen, opens the ceremony by floating the first golden krathong, and removes anything inappropriate.
- **Everyone in the room** watches the stage: a projector in a dimmed hall showing the night river where every krathong arrives with its handwriting.

## Product Purpose

Turn a language exchange into a shared ritual. A participant writes a few words in a script they have never written, and minutes later sees their own handwriting float on the river in front of the whole room. Success is a room of people who wrote something real in the other language and watched it arrive.

## Positioning

The participant's own handwriting, in the partner's script, rides their own krathong onto a shared projected river in real time. Learning (stroke order, pronunciation) and ritual (the opening ceremony, the floating) are one continuous flow, not a quiz bolted onto a visual.

## Operating Context

- Phones on mobile data or venue Wi-Fi, in a dark room, often one-handed. Camera capture needs HTTPS; drawing on screen is the default path.
- The host uses a laptop or tablet beside the stage and needs state at a glance under time pressure.
- The stage runs fullscreen on a 1080p projector in a dim hall, read from across the room. Projectors wash out deep blacks.
- The ceremony gates sending: phones stay locked until the host swipes the first krathong; phones unlock about 6.5 s later, timed to the golden ripple on stage.
- Server state is in memory (single replica on Railway). A restart returns the ceremony to "not open".

## Capabilities and Constraints

- Two language modes: Thai speakers write Japanese (TH_TO_JP), Japanese speakers write Thai (JP_TO_TH). UI copy exists in Thai and Japanese.
- Five preset wishes plus a custom wish (no machine translation; the UI says so).
- Name transliteration Thai ⇄ katakana is approximate and always editable.
- Stroke-order animation for Japanese from KanjiVG; Thai shows a looped-font dashed guide (not claimed as true stroke order).
- Writing on screen one character cell at a time, or photographing plain white paper (homography + adaptive threshold).
- Four colour zones per krathong: base, inner petal, outer petal, flower.
- Real-time Socket.io sync between phones, host and any number of stage screens; rate limits; host PIN.
- Stage keyboard shortcuts F, M, Q, H, D, L; demo mode; adaptive resolution.
- Stack: Express + Socket.io server; React 19 + esbuild for phone and host (`ui/`, built output committed in `public/app/`); plain ES modules + Three.js for the 3D scenes and stage. No CDN dependency for code; fonts from Google Fonts with system fallbacks.

## Brand Commitments

- Name: ลอยกระทง · ロイクラトン (Loy Krathong). The "3D / 3 มิติ" wording is dropped from titles.
- A new krathong mark replaces the old pink lotus logo.
- Bilingual Thai–Japanese everywhere a guest reads; neither language is a translation footnote of the other.
- The default music is an original Thai-style composition; the real Loy Krathong song is copyrighted and only plays if the host uploads a licensed file.

## Evidence on Hand

- Real wish content and readings in `public/js/language-data.js`.
- KanjiVG stroke data (CC BY-SA 3.0) in `public/js/data/stroke-data-ja.js`.
- No photography, no organiser logo, no partner names on hand. Do not invent institution names, sponsors or attendance numbers.

## Product Principles

1. The participant's handwriting is the hero; every screen leads toward it.
2. One clear action per phone screen; the next step is always obvious in both languages.
3. The host sees state before controls, and never loses sight of state behind a notification.
4. The stage is read from twenty metres away in a dim room; fewer, larger things.
5. Learning is shown, not lectured: stroke order, sound and meaning sit next to the text they explain.

## Accessibility & Inclusion

- Thai and Japanese text must never clip (Thai upper and lower vowel marks need generous line height).
- Touch targets at least 44 px; works one-handed; respects safe areas.
- Honour `prefers-reduced-motion`; keep an alternative to the swipe gesture (tap to send) where WebGL is missing.
- Text contrast at least 4.5:1 on the night ground.
