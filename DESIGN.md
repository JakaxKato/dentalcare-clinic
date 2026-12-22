---
name: Smile Dental
description: "Public clinic pages, booking and account access for families in Bandung."
colors:
  amber: "rgb(245 158 11)"
  honey: "rgb(251 191 36)"
  ochre: "rgb(217 119 6)"
  chestnut: "rgb(120 53 15)"
  gold: "rgb(252 224 130)"
  focus: "rgb(146 64 14)"
  cream: "rgb(255 254 249 / 60%)"
  surface-bg: "#fafaf8"
  paper: "#ffffff"
  ink: "#0c0a09"
  body: "#292524"
  muted: "#57534e"
  line: "#a8a29e"
  night-hero: "#141210"
  night-panel: "#1c1917"
  night-copy: "#d6d3d1"
  error: "#be123c"
  night-error: "#fda4af"
typography:
  display:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.68rem, 12.25vw, 5.25rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  display-wide:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.8rem, 5.5vw, 5.35rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  clinic-title:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 5vw, 5.25rem)"
    fontWeight: 600
    lineHeight: 1.07
    letterSpacing: "-0.04em"
  clinic-heading:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.375rem, 4vw, 3.875rem)"
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: "-0.04em"
  emphasis:
    fontFamily: "Newsreader, Georgia, serif"
    fontWeight: 400
    letterSpacing: "-0.03em"
  service-title:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  muted:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.625
  field:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  label:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.25rem"
  button:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  clinic-label:
    fontFamily: "Figtree Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: "1rem"
    letterSpacing: "0.17em"
rounded:
  xl: "0.75rem"
  2xl: "1rem"
  3xl: "1.5rem"
  full: "9999px"
spacing:
  page-gap: "clamp(3.5rem, 7vw, 6.5rem)"
  content-start: "clamp(2.25rem, 4.5vw, 4.5rem)"
  content-end: "clamp(4rem, 7vw, 7rem)"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0.625rem 1.25rem"
  button-primary-hover:
    backgroundColor: "{colors.honey}"
  button-booking:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0.875rem 1.5rem"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.body}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0.625rem 1.25rem"
  button-ghost:
    textColor: "{colors.muted}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0.625rem 1.25rem"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.body}"
    typography: "{typography.field}"
    rounded: "{rounded.xl}"
    padding: "0.625rem 1rem"
    width: "100%"
  search:
    backgroundColor: "{colors.paper}"
    typography: "{typography.field}"
    rounded: "{rounded.full}"
    padding: "0.75rem 1.25rem"
    width: "100%"
  navigation-link:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    padding: "0.5rem 0"
  navigation-link-current:
    textColor: "{colors.ink}"
  time-option:
    rounded: "{rounded.xl}"
    typography: "{typography.label}"
    padding: "0.75rem 0"
  time-option-checked:
    backgroundColor: "{colors.amber}"
    textColor: "#000000"
  visit-summary:
    backgroundColor: "{colors.cream}"
    rounded: "{rounded.xl}"
    padding: "1.5rem"
  gallery-control:
    rounded: "{rounded.full}"
    size: "2.75rem"
  gallery-control-hover:
    backgroundColor: "{colors.amber}"
    textColor: "#000000"
---

# Design System: Smile Dental

## Overview

**Creative North Star: "The curve of a smile"**

A portrait sits beside the invitation to book. Its lower left corner curves upward, leaving the face and the words easy to see. A short phrase in Newsreader italic carries the same shape into headings across the public site.

The pace changes when a visitor starts comparing care. A service row puts the estimated price and duration together. A doctor’s name stays close to the practice hours. During booking, the same details appear again in the visit summary so the visitor can check the choice before continuing.

**Key Characteristics:**

- A curved photographic opening with text on a solid surface.
- Figtree headings with a short italic phrase in chestnut or pale gold.
- Dark lettering on amber for booking and selected options.
- Thin dividers, open lists and one centered photograph in the gallery.

## Colors

Warm stone backgrounds keep the amber actions visible beside the photographs. The amber values come from the RGB channels in `client/src/index.css`. The public page styles combine them with Tailwind stone and rose.

### Primary

- **Amber** (`amber`) — The booking action and selected time or branch. Use dark lettering.
- **Honey** (`honey`) — Button hover and focus rings, plus small labels on dark sections.
- **Ochre** (`ochre`) — The current route underline, gallery progress and the selected time border.
- **Chestnut** (`chestnut`) — Italic phrases, service prices and specialty text on light backgrounds.
- **Pale gold** (`gold`) — The same emphasis on dark surfaces and the dark theme focus outline.
- **Deep amber** (`focus`) — The default keyboard outline and the search field ring in the light theme.

### Neutral

- **Cream** (`cream`) — A translucent wash behind the information strip, visit summary and contact form.
- **Warm white** (`surface-bg`) — The home introduction and the shared body background.
- **White** (`paper`) — The main reading surface and fields.
- **Ink** (`ink`) — Headings and text on amber in the light theme, plus the main dark canvas.
- **Dark stone** (`body`) — Default body text and field values in the light theme.
- **Warm gray** (`muted`) — Explanations, placeholders and inactive links on white.
- **Stone** (`line`) — Input and search borders on light surfaces.
- **Night hero** (`night-hero`) — The home introduction in dark mode.
- **Night panel** (`night-panel`) — Dark tinted sections and form fields.
- **Light stone** (`night-copy`) — Supporting copy and form labels on dark surfaces.

### Feedback

- **Rose** (`error`) — Validation messages on light surfaces.
- **Light rose** (`night-error`) — Validation messages on dark surfaces.

**The Amber Rule.** Keep text dark on amber in both themes. Use chestnut on light surfaces and pale gold on dark surfaces when the words themselves need emphasis.

## Typography

Figtree Variable is the default, with system sans-serif fallbacks. Newsreader italic at weight 400 falls back to Georgia and serif. The two faces meet inside one heading, as in “Pilihan *perawatan*”. The home invitation puts the italic phrase on its own line at 1.06 times the heading size.

### Hierarchy

- **Display and headings.** Use the fluid display sizes on either side of 768px. Page titles and section headings share weight 600 and tight tracking. The section scale also suits the shorter booking and account headings. Balance heading lines.
- **Titles and labels.** Service titles grow from 20px to 24px at 1024px. Doctor names use weight 500. Reserve the spaced uppercase label and its 36 × 2px line for short headings such as “Visi”.
- **Reading.** Introductory copy grows from 16px to 18px at 1024px. The home introduction caps its paragraph at 26rem. Articles use a 22ch title measure and a stationary 64ch reading column, with 18px type at 1.78 line height and 20px at 1.75 from 768px.
- **Data.** Use tabular figures for prices, appointment times and gallery counters. Keep the unit next to its value, including “menit” and “WIB”.

## Layout

The shared container centers content within 80rem, including the gutters. Sections use `page-gap` above and below. Inner pages use `content-start` and `content-end`. Controls sit 8–12px apart, form groups 20–24px apart and service cards 36px across and 32px down.

| Width | Change in composition |
| --- | --- |
| Below 640px | Use 16px container gutters. Stack the introduction before the portrait, the toolbar before results and the booking summary before submission. The home introduction has 20px gutters. |
| 640px and up | Increase gutters to 24px. Align the search field with the results heading and show two service columns. |
| 768px and up | Split the home opening equally. Inner banners give 46% to the image. Show two columns for doctors and accounts, and three for clinic information. |
| 1024px and up | Use 32px gutters, three service columns and the full navigation. Booking uses a 1.5 to 1 split with an 80px gap. The summary sticks 7rem from the top. |
| 1280px and up | Increase desktop navigation spacing from 20px to 32px. |
| 1600px and up | Align the home text to an 84rem frame with at least 4rem at the left. Increase the introductory paragraph to 20px. |

## Elevation & Depth

Public listings sit directly on the page. A cream or dark stone band groups related information. A 1px divider uses dark stone at 16% or white at 18% for directory rows and form sections.

**Shadow vocabulary.** The compact primary button outside the page body has a slight amber shadow (`0 1px 2px 0 rgb(180 83 9 / 15%)`) that broadens on hover (`0 4px 24px rgba(180,83,9,0.16)`). Inside `.clinic-page` the primary button stays flat. The mobile menu uses the larger neutral shadow to separate it from the page below.

**Gallery depth.** The center photo fills the frame. Its neighbors sit 88% of a frame to either side, scaled to 83%, turned 16 degrees toward the center and shown at 72% opacity. The stage uses 1400px perspective. Below 768px it measures 76vw with a 1.12 aspect ratio. At larger widths it measures the smaller of 58vw and 50rem with a 1.7 aspect ratio.

**Motion.** Use the shared easing curve in `client/src/utils/motion.js` and `--clinic-ease`. Feedback takes 140ms, content changes and gallery expansion 240ms, layout changes 360ms, photo selection 460ms and the introductory portrait 760ms. With reduced motion, skip the timed transitions, stagger and scroll movement. Keep all navigation controls available.

## Shapes

- **Photo crops.** Give only the lower left corner of the home portrait a 58% horizontal and 62% vertical radius. Crop at 67% across and 48% down. Inner banners use 42% and 68%. Account photos use a 40% lower left radius from 768px.
- **Everyday surfaces.** Use 12px corners for fields, appointment times, service photos and the summary. Gallery panes and home article photos use 16px. The larger consultation photo and map use 24px.
- **Controls.** Use pill shapes for buttons and search. Keep avatars and gallery direction buttons circular.

## Components

**Navigation.** The sticky header keeps “Buat Janji” visible beside the mobile menu. The inner bar grows from 64px to 76px at 1024px. A 2px ochre underline follows the current desktop route. The mobile menu highlights the current row. Escape closes the menu and returns focus to its toggle.

**Buttons and links.** Use a calendar beside “Buat Janji” in the page and an outgoing arrow in the desktop header. The larger booking link gains 28px horizontal padding at 640px and drops to 16px in the home introduction at 380px and below. Use the outlined secondary button for retries and the ghost button for “Keluar”. A press scales the button to 97%. Primary and secondary controls have a 2px focus ring with a 2px offset. Booking submission dims to 60% when disabled, account submission to 70% while busy.

**Search and forms.** Place a 19px search icon inside the pill. Cap its width at 24rem from 640px. The 2px ring surrounds the whole search field. Standard fields use a visible label 6px above the value. Link validation text to the field and announce it as an alert. Keep the field mounted while feedback changes.

**Directory entries.** A service card links as one unit, with a 1.52 aspect ratio photograph, title, two lines of description, estimated cost and duration. Hover lifts the photo 3px and moves the arrow outward. A doctor row begins with a 64px or 80px avatar. Show initials if the profile photo is missing or fails. The initials background deepens on hover and keyboard focus.

**Time choices and summary.** Render available times as radio buttons in a grid with a minimum column width of 4.8rem and 8px gaps. A checked time has an amber fill, black text and an ochre border. A 2px ring marks keyboard focus. Keep the doctor, service, time and estimated charge in the summary. Its padding increases from 24px to 32px at 640px.

**Gallery and reviews.** Pair 44px arrow controls with a two-digit counter and a 64px progress track. Hide controls for a single item. Support the arrow keys, Home, End and horizontal swipes. Open the selected photo in a native dialog on a 90% black backdrop. Restore focus to the selected photo on close. Keep the illustration caption separate from published patient stories.

## Do's and Don'ts

### Do:

- **Do** give the opening text its own solid surface and leave the face clear of controls.
- **Do** keep estimates in IDR and times in WIB next to the choice they describe.
- **Do** preserve the default 3px keyboard outline with a 3px offset on links and the dedicated rings on form controls.
- **Do** give gallery users labeled buttons and keyboard controls alongside swipe gestures.

### Don't:

- **Don't** use illustrative portraits as clinician identities, patient endorsements or evidence of a treatment outcome.
- **Don't** show a verified visit badge without the verification flag on a published review.
- **Don't** put a shadow around every directory entry or place the opening text over a changing photo.
- **Don't** require movement, a swipe or a timed reveal to read details or complete booking.
