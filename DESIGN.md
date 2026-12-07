# Design

1. **Product.** Tells a small landlord which legal hazard deadline is next and proves it was met.
2. **Users.** Housing officers at a desk, interrupted, many times a day; a manager glancing once.
3. **Industry.** English social housing. They trust GOV.UK plainness, wall planners, gas-safety certificates.
4. **Personality.** Plain, steady, exact. Must not feel like a tech start-up or a horror story about mould.
5. **Colour.** A 1950s post-war estate in daylight: concrete, render and painted spandrel panels.
   - Concrete base, white surfaces, soot ink.
   - **Panel green** = brand and every action.
   - **Status only, never decoration:** signal red = overdue, works yellow = due soon, sky blue = on time, plum = needs a person's decision. Each also has a word and a shape.
6. **Type.** Hammersmith One (Johnston's lettering, the voice of London's public signs) for headings and numerals. Atkinson Hyperlegible Next (Braille Institute) for everything else: built to be read by anyone.
7. **References.** Golden Lane Estate (grid of coloured panels); a wall year-planner (hatched weekends); the CP12 gas certificate (boxed, numbered evidence); London bus-stop timetable (time as the biggest thing).
8. **Components.** Block façade, day ruler, duty row, case sheet, status tag, forms, file drop, tables, dialogs, toasts, empty and error states.
9. **Information.** Board first: decide, overdue, due soon, on time. A case opens as a page: what to do next, why that date, what happened. Rules and Method are public.
10. **Signature.** **The day ruler**: every deadline drawn as the working days that count, with weekends and bank holidays hatched out. On the landing page it is joined by **the block**: a façade where each window is a home and its panel shows the real demo status.

## Directions considered

- *Night estate, lit windows* (dark, amber): striking, but the same near-black-plus-warm-accent as other projects, and wrong for a desk tool.
- *GOV.UK clone*: trusted, but impersonates government.
- ***Daylight estate*** (chosen): nothing else in the portfolio is light and architectural, and the panel grid is already a status board.

## Wireframes

    LANDING  [ headline + button ][ the block: 24 windows, live status ]
             [ try it: type a report -> suggestion -> dates on a day ruler ]
             [ what each date is based on ] [ price slider ] [ what's not built ] [ legal ]
    BOARD    Needs a decision (n) ... Overdue ... Due soon ... On time  | rows: time left, duty, home, ruler
    CASE     next duty huge | duties with rulers | record what happened | audit trail

## Motion

Façade panels fill in once on load (anime.js); ruler days fill in when a date is first calculated; nothing loops. Off under reduced motion.

## Libraries

React Bits (count-up), Kokonut UI (file upload), Watermelon UI (if one fits), ECharts (coming workload), anime.js (façade, ruler), Sonner (toasts). All restyled to tokens; nothing pulled that has no job.
