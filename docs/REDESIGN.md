# Smile Dental public experience

## Direction
Patients and parents in Bandung need to compare the practical details of care before sharing personal data. A smiling portrait makes a welcome. It is never evidence of an outcome. The faces in the gallery illustrate a visit, separate from the professional directory and approved reviews.

The initial review compared three approaches. A full-bleed photographic poster kept the old contrast and mobile crop problems. A schedule-first utility layout favored returning visitors but gave newcomers little sense of care. The selected approach pairs an unobstructed invitation with a portrait framed by the rising curve of a smile. The same curve appears in the page openings. The first screen offers booking and service comparison. A short directory and the visit gallery lead to clinician schedules, testimonials and reading.

## Surface brief
- Persuade on home, treatments, about and the directory. Keep prices, availability and booking within reach.
- Experience in the gallery only. Use tactile depth as a way to inspect one view at a time.
- Read on articles. Lead with the title, source and date, then a narrow, stationary column.
- Operate on contact, booking, account pages and role dashboards. Keep native controls, status changes and recovery paths close together.
- Preserve warm amber and dark mode. Reuse the italic text face to link to existing role screens. Replace synthetic illustrations and seeded profile placeholders with licensed editorial photography and initials.

## Motion plan
A portrait opens through a curved crop as the invitation settles. The gallery continues this gesture, bringing a selected view forward from an overlapping row and expanding it on demand. Keep the page still until the visitor interacts. A shared underline preserves navigation context. Reflow filtered results in place. Announce availability, errors and confirmation without delaying input. Spend 140–280 ms on feedback, up to 460 ms on the gallery, and at most 760 ms on the introductory photograph. Prefer composited transforms. Avoid scroll listeners that set React state. Remove spatial effects and stagger when reduced motion is requested.

## Evidence
The baseline was captured at release 2888f3e. The old full-image banner changed contrast with the chosen photo. The mobile form sent visitors past its summary to find the booking action. Password recovery was visually isolated. Public route data, authorization and payment eligibility remain server-owned. No access to original clinical portraits was assumed.

### Release verification

- The last healthy production revision was `2888f3e2379a028c31ddc56054d7b0033268e4e0`. The frontend is built by Vercel from `setup-main`. The VPS serves the API through Nginx and PM2. The release changes no server code, data model, API or environment contract. Restore the last healthy Vercel deployment and revert the merge through a PR if needed. Check the revision meta tag, service worker update, health and login again.
- Captured Chrome screenshots of 14 public routes at 390 and 1440 pixels. Checked 375, 390, 768, 1024, 1440 and 1920 pixels. Exercised all three authenticated dashboards at the same widths with isolated local fixtures. No production patient records appear in dashboard captures.
- Automated axe WCAG A/AA checks of public routes in light desktop and dark mobile found two low-contrast recovery links. Both were corrected and the scan returned no violations, including reset with a token-shaped placeholder. This is a sampled check, not a compliance certification.
- Checked keyboard focus, touch swiping, desktop dragging, dialog and Escape, menu, search, service and doctor links, and booking preselection. A Chrome mobile emulation with 4× CPU slowdown also exercised normal and reduced motion. Lab event timings do not establish field INP or physical device performance.
- Frame-by-frame review found a double exposure on gallery dismissal. An opaque image now travels back to the selected thumbnail while only the backdrop and controls fade. A second capture showed a single continuous image and immediate changes under reduced motion. A separate mobile review found an overlapping WhatsApp action. Detail pages now place it below the content and keep practice times together. Verified that the map loads when scrolled into view.
- Impeccable's static detector reported gray text on red. The selectors are separate ghost and danger button rules. Inspected both rules manually.
- Local registration, validation, saved booking selections, submission, access control, simulated deposit, invoice PDF, odontogram and admin reporting passed. No live appointment or payment was submitted. Reproduce repository checks with `npm run check` and `npm test --prefix client` using a disposable local test database.
