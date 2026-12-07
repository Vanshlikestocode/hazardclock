# Design

1. **Product.** Tells a small landlord which legal hazard deadline is next and proves it was met.
2. **Users.** Housing officers at a desk, interrupted, many times a day; a manager glancing once.
3. **Industry.** English social housing. They trust GOV.UK plainness, wall planners, gas-safety certificates.
4. **Personality.** Plain, steady, humane. The law is named after a child who died: no gore, no jokes, no scores.
5. **Colour.** A brick block on a wet night. Storm green dark (`#0a1713`), warm white text (`#ffe9d6`), wet brick.
   - **Peach** (`#ffb98a`) = lit windows, and every action.
   - **Status only, never decoration:** white = needs a decision, red = overdue, amber = due soon, mint = on time. Each also has a word.
   - **Paper** (white) = the record: anything printed or kept as evidence.
6. **Type.** Young Serif for headings. Atkinson Hyperlegible Next for everything else and for all numbers, because Young Serif's "1" looks like "I".
7. **References.** doomscalise.com (one scene you move through), Golden Lane Estate (a façade as a grid), a wall year-planner (hatched weekends), the CP12 gas certificate (numbered evidence).
8. **Components.** The block, fortnight strip, deadline lanes, day ruler, job row, status tag, choice row, paper sheet, forms, file drop, toasts with undo, empty and error states.
9. **Information.** Board first: the block on one side, the working list on the other. A case opens as a page while the camera goes in through its window: what to do next, why that date, what happened.
10. **Signature.** **The block.** Each window is a home, and its light is that home's most urgent deadline. Drag time forward and watch what happens if nobody acts.

## Rules for the scene

- It never slows the work: the list responds at once and the camera catches up.
- Everything in it has an ordinary control too, and it can be hidden for good. Without WebGL the list takes the full width.
- It stops when hidden, off screen, or (on the board) untouched for 25 seconds. Under reduced motion it is a still.
- Only the demo's rooms are furnished to match their cases. For a landlord's own homes the camera stops at the window.
- All of it is built in code (`src/scene/court.ts`); no outside models or pictures.

## Wireframes

    LANDING  [ the block, live; drag 21 days ] -> scroll: one report, start to finish -> price -> questions
    BOARD    [ the block ] | counts, fortnight strip, filters, rows: time left, duty, home, ruler
    CASE     [ the room ]  | the report, time left, record what happened, lanes, audit trail
    REPORT   which home (or press its window) -> what was said -> when

## Libraries

three.js (the block), Motion (rows sliding to their place), anime.js (ruler), Sonner (toasts and undo). React Bits count-up, Kokonut UI slide-text button and Watermelon UI accordion, restyled. The charts are hand-made.
