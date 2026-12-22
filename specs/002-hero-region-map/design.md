# Design

Blend the existing dotted-map artwork into `.landing-hero` as an absolutely positioned background layer behind the intro copy, masked so it fades toward the text column and bottom edge. The hero keeps its dark navy field in both themes (existing landing treatment).

Interaction mirrors `PhZoneMap`: hover/focus raises one region's opacity and shows a small tooltip panel with the region name, YoY figure, comparison date, and latest observation date. Dot shades stay decorative; the tooltip carries the statistics. Clicking or pressing Enter/Space routes to `/dashboard?region=...`.

On narrow screens the map stays as a faded background; tap activates navigation directly. Reduced-motion users get instant state changes (only opacity transitions, already covered by global reduced-motion handling if present — verify).
