/**
 * Interpolated into two rules below — the explicit opt-in and the OS-preference fallback.
 * Kept as one constant so the two copies cannot drift apart.
 */
const DARK_THEME_VARS = `
  --fg: #d4dbe3;
  --fg-2: #b4bdc7;
  --fg-muted: #98a2ad;
  --bg: #0d1117;
  --bg-chrome: #1a2029;
  --bg-subtle: #151b24;
  --bg-hover: #121a25;
  --bg-chip: #1f2630;
  --border: #2f3741;
  --border-strong: #636e7b;
  --accent: #58a6ff;
  --accent-bg: #13253d;
  --zebra: #111923;
  --success: #34c08b;
  --overlay: rgba(1, 4, 9, 0.7);
  --flash: #4d3800;
  --hatch: rgba(212, 219, 227, 0.11);
  --warn: #d4a72c;
  --warn-bg: #3a2d00;
  --success-bg: #0f3326;
  --danger: #ff6a62;
  --danger-bg: #3a1a1c;
  --syn-keyword: #d2a8ff;
  --syn-string: #7ee787;
  --syn-number: #ffa657;
  --syn-annotation: #58a6ff;
`;

export const STYLES = `
/* Statistics: counts that lead to the list they count */
.stats-link { text-decoration: none; }
.stats-page { display: flex; flex-direction: column; gap: 24px; padding: 8px 0 32px; }
.stats-block h3 { margin: 0 0 8px; font-size: 0.95rem; }
.stats-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.stats-table th, .stats-table td { padding: 8px 12px; border-bottom: 1px solid var(--border); text-align: right; }
.stats-table thead th { background: var(--bg-subtle); font-size: 0.8rem; color: var(--fg-muted); }
.stats-table th:first-child { text-align: left; font-weight: 600; }
.stats-table tbody th { font-weight: 500; }
.stats-zero { color: var(--fg-muted); }
.stats-run { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0; padding: 0; list-style: none; }
.stats-run strong { font-size: 1.25rem; margin-right: 4px; }
.source-containers { padding: .5rem; color: var(--fg-muted); }

:root {
  color-scheme: light dark;
  --fg: #1f2328;
  --fg-2: #404850;
  --fg-muted: #5a6470;
  /* Sticky headers repaint the page background to cover the content scrolling under them,
     so --bg must match body's background exactly rather than relying on the Canvas keyword */
  --bg: #ffffff;
  /* Surfaces, each with one meaning: chrome (header, nav) frames the page; --bg-subtle is a table's
     structure (header and section rows); --accent-bg is the open or selected row; --bg-hover is the
     pointer; --bg-chip is a small label. Inactive cases take no flat fill (--inactive-fill) */
  --bg-chrome: #e9edf2;
  --bg-subtle: #f0f3f7;
  --bg-hover: #f3f7fc;
  --bg-chip: #eef0f3;
  --border: #d5dbe2;
  /* Edges of controls and labels, which need 3:1 where a table's rules do not */
  --border-strong: #8c959f;
  --accent: #0b5cc7;
  --accent-bg: #e8f1fc;
  --zebra: #eef4fb;
  --success: #0f7b3f;
  --overlay: rgba(15, 23, 42, 0.45);
  --flash: #fff2ba;
  --hatch: rgba(31, 35, 40, 0.1);
  --warn: #946200;
  --warn-bg: #fff6c2;
  --success-bg: #dff5e6;
  --danger: #c9252f;
  --danger-bg: #ffebe9;
  /* Test code colours, each 4.5:1 or better on --bg-chip, where code sits. Comments reuse --fg-muted */
  --syn-keyword: #7a1fa2;
  --syn-string: #0a6b3a;
  --syn-number: #9a4a00;
  --syn-annotation: #0b5cc7;
  --inactive-fill: repeating-linear-gradient(135deg, transparent 0 6px, var(--hatch) 6px 7px), var(--bg);
  --header-h: 48px;
  /* Breathing room between the app header and the first sticky header; sticky tops start below it */
  --page-gap: 16px;
  --stick-top: calc(var(--header-h) + var(--page-gap));
  --nav-w: 240px;
  --guide-w: 380px;
  --sticky-h: 44px;
  --filter-h: 56px;
}

:root[data-theme="light"] { color-scheme: light; }

:root[data-theme="dark"] {
  color-scheme: dark;${DARK_THEME_VARS}}

/*
 * With no explicit choice, follow the OS. The :not() is what makes an explicit "light"
 * survive an OS dark preference; without it the media query would always win.
 */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {${DARK_THEME_VARS}}
}

* { box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", sans-serif;
  line-height: 1.6;
  margin: 0;
  padding: 0;
  color: var(--fg);
  background: var(--bg);
}

/*
 * Global menu bar. Everything else that sticks is offset below it by --header-h, so its
 * height must stay fixed rather than growing with its contents.
 */
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--header-h);
  padding: 0 16px;
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border);
}

.app-header-lead {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.app-crumbs {
  flex: 1 1 auto;
  min-width: 0;
}

.app-crumbs ol {
  display: flex;
  align-items: baseline;
  margin: 0;
  padding: 0;
  list-style: none;
}

/*
 * The path is cut from its outer end: the page's own title is what the reader came for, so the levels
 * above give up width first (their shrink factor dwarfs the title's) and drop out below 700px. Cutting
 * the joined string at its end instead would remove exactly that title.
 */
.crumb {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.crumb-ancestor {
  flex: 0 100 auto;
  color: var(--fg-muted);
  font-size: 0.85rem;
}

.crumb-ancestor::after {
  content: "›";
  margin: 0 8px;
  color: var(--border-strong);
}

.crumb-ancestor a {
  color: inherit;
  text-decoration: none;
}

.crumb-ancestor a:hover {
  color: var(--accent);
  text-decoration: underline;
}

.crumb-current {
  flex: 0 1 auto;
}

.app-header-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 700px) {
  .crumb-ancestor { display: none; }
}

.app-header-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--fg-muted);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 0.8rem;
  font-family: inherit;
  line-height: 1;
  cursor: pointer;
}

.header-btn:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.header-btn-icon {
  padding: 6px;
}

.header-kbd {
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 0.72rem;
  font-family: inherit;
  color: var(--fg-muted);
}

.layout {
  display: flex;
  align-items: flex-start;
}

.panel-resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: col-resize;
  /* Pointer drags would otherwise scroll the page or select text on touch/trackpad gestures */
  touch-action: none;
  z-index: 20;
}

.panel-resizer-end { right: 0; }
.panel-resizer-start { left: 0; }

.panel-resizer:hover,
.panel-resizer.panel-resizer-active,
.panel-resizer:focus-visible {
  background: var(--accent);
  opacity: 0.5;
  outline: none;
}

.layout-nav-collapsed .nav-outline {
  display: none;
}

/*
 * A column that stays put while only the entry list scrolls.
 */
.nav-outline {
  position: sticky;
  top: var(--header-h);
  flex: 0 0 var(--nav-w);
  width: var(--nav-w);
  height: calc(100vh - var(--header-h));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-right: 1px solid var(--border);
  padding: 20px 12px;
  background: var(--bg-chrome);
}

.nav-empty {
  color: var(--fg-muted);
  font-size: 0.85rem;
  padding: 6px 8px;
}

.nav-outline ul {
  list-style: none;
  margin: 0;
  padding: 0;
  /* min-height:0 lets this flex item shrink below its content height, which is what makes
     it — rather than the whole sidebar — the thing that scrolls */
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.nav-outline-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  text-align: left;
  border: none;
  background: none;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--fg);
}

.nav-outline-item:hover {
  background: var(--bg-hover);
}

.nav-outline-item.nav-outline-current {
  background: var(--accent-bg);
  color: var(--accent);
  font-weight: 600;
}

/* One line per entry: the label gives way (ellipsis, full text in the title) before the count does */
.nav-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The item aligns its text on the baseline, which would leave the icon riding above the numbers */
/* Nothing in the planned range under it: still reachable, but plainly not where to look */
.nav-outline-empty { opacity: 0.45; }

.nav-guide {
  flex: 0 0 auto;
  align-self: center;
  display: flex;
  color: var(--fg-muted);
}

.nav-outline-item .count {
  flex: 0 0 auto;
  color: var(--fg-muted);
  font-weight: normal;
}

.nav-outline-view .nav-outline-item {
  font-weight: 500;
  font-size: 0.95rem;
}

.nav-outline-domain {
  margin-top: 10px;
}

.nav-outline-domain:first-child {
  margin-top: 0;
}

.nav-outline-domain .nav-outline-item {
  font-weight: 500;
  font-size: 0.95rem;
}

.nav-outline-feature {
  margin-top: 4px;
}

.nav-outline-feature .nav-outline-item {
  padding-left: 20px;
  font-weight: 500;
  font-size: 0.9rem;
}

.nav-outline-suite .nav-outline-item {
  padding-left: 32px;
  font-weight: 400;
  font-size: 0.85rem;
}

.nav-outline-guide .nav-outline-item {
  padding-left: 44px;
  font-style: italic;
  color: var(--fg-muted);
}

.nav-outline-category .nav-outline-item {
  padding-left: 44px;
  font-weight: 400;
}

/*
 * Vertical rules show what hangs under what: one per ancestor level, at the ancestor's text indent
 * plus a small step, painted behind the buttons so hover and current backgrounds cover them.
 */
.nav-outline li {
  --rule: linear-gradient(var(--border), var(--border));
}

.nav-outline-feature {
  background: var(--rule) 14px 0 / 1px 100% no-repeat;
}

.nav-outline-suite,
.nav-outline-folded.nav-outline-guide,
.nav-outline-folded.nav-outline-category {
  background: var(--rule) 14px 0 / 1px 100% no-repeat, var(--rule) 26px 0 / 1px 100% no-repeat;
}

.nav-outline-guide:not(.nav-outline-folded),
.nav-outline-category:not(.nav-outline-folded) {
  background: var(--rule) 14px 0 / 1px 100% no-repeat, var(--rule) 26px 0 / 1px 100% no-repeat, var(--rule) 38px 0 / 1px 100% no-repeat;
}

/* A folded suite's node is a feature-level row, so what hangs under it sits one step in from it, not two */
.nav-outline-folded.nav-outline-guide .nav-outline-item,
.nav-outline-folded.nav-outline-category .nav-outline-item {
  padding-left: 32px;
}

.app {
  flex: 1;
  min-width: 0;
  padding: var(--page-gap) 32px 80px;
}

/*
 * A scope page has no title band of its own to keep clear of the app header, and its filter bar
 * already pads the input by 9px, so the gap is dropped there. --stick-top is restated because a
 * custom property computed at :root does not see this override of --page-gap.
 */
.app-scope {
  --page-gap: 0px;
  --stick-top: var(--header-h);
}

/*
 * Stacked sticky headers for the hierarchy (domain -> feature -> test suite -> section).
 * Each level shares the same height (--sticky-h); top is offset by the level index so
 * headers stack instead of overlapping, starting below the global menu bar (--header-h).
 * .app's left/right padding would otherwise show through, so sticky-header cancels it
 * out itself and paints its own background.
 */
.sticky-header {
  position: sticky;
  z-index: 10;
  height: var(--sticky-h);
  display: flex;
  align-items: center;
  background: var(--bg);
  margin-left: -32px;
  margin-right: -32px;
  padding-left: 32px;
  padding-right: 32px;
}

.sticky-level-0 {
  top: calc(var(--stick-top) + var(--sticky-h) * 0);
  z-index: 14;
  /* The gap above the first header stays open when scrolled, so it is painted over: otherwise cases
     would scroll through it, visible between the app header and this one */
  box-shadow: 0 calc(-1 * var(--page-gap)) 0 var(--bg);
}
.sticky-level-1 { top: calc(var(--stick-top) + var(--sticky-h) * 1); z-index: 13; }
.sticky-level-2 { top: calc(var(--stick-top) + var(--sticky-h) * 2); z-index: 12; }
.sticky-level-3 { top: calc(var(--stick-top) + var(--sticky-h) * 3); z-index: 11; }
.sticky-level-4 { top: calc(var(--stick-top) + var(--sticky-h) * 4); z-index: 10; }

.domain-section {
  margin-bottom: 40px;
}

.domain-title {
  font-size: 1.6rem;
  border-bottom: 4px solid var(--accent);
  margin: 0 0 24px;
  /* .sticky-header's padding-left/right exist only to extend the background; cancel
     them here so the text itself lines back up with .app's padding */
  padding-left: 0;
  padding-right: 0;
  justify-content: space-between;
  gap: 12px;
}

.feature-section {
  margin-bottom: 32px;
}

.feature-title {
  font-size: 1.3rem;
  color: var(--fg-muted);
  border-bottom: 2px solid var(--border);
  margin: 0 0 16px;
  padding-left: 0;
  padding-right: 0;
  justify-content: space-between;
  gap: 12px;
}

.suite-title {
  font-size: 1.1rem;
  border-bottom: 1px solid var(--border);
  margin: 0 0 24px;
  padding-left: 0;
  padding-right: 0;
  justify-content: space-between;
  gap: 12px;
}

.suite-title-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.suite-title-right {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
}

.suite-title-count {
  color: var(--fg-muted);
  font-weight: normal;
  font-size: 0.85rem;
  white-space: nowrap;
}

.suite-section {
  margin-bottom: 48px;
  padding-bottom: 24px;
  border-bottom: 4px solid var(--border);
}

.suite-section:last-child {
  border-bottom: none;
}

.empty {
  color: var(--fg-muted);
  padding: 24px;
}

/* Overview: a flat table of every test case, so it needs no sticky stacking beyond its own header */

/*
 * The first thing to stick on a scope page (the page's title lives in the app header), with the table
 * header below it. It sits in a wrapper that ends with the table, so on a suite page it scrolls away
 * before the section headers (which stick at the same height) arrive. Like .sticky-header it repaints
 * the page background across .app's side padding. Its height is fixed, so its contents cannot wrap:
 * the container queries below shrink them instead.
 */
.filter-bar {
  position: sticky;
  top: var(--stick-top);
  z-index: 11;
  height: var(--filter-h);
  display: flex;
  align-items: center;
  margin: 0 -32px;
  padding: 0 32px;
  background: var(--bg);
}

.overview-search {
  flex: 1 1 auto;
  min-width: 0;
  height: 38px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 0.9rem;
  background: var(--bg);
  color: var(--fg);
}

/* In the narrow table layout the toggles' labels give way (full text in the title) before the input does */
/*
 * Wide layout: the table is a grid, with each tbody and row a subgrid of it, because a sticky row
 * is held by its containing block and in a real table that is the whole table: a case's row would
 * stay pinned long after its case had scrolled past. As a grid, the containing block is the case's
 * own tbody. The thead is dissolved so its row can be the sticky one (a sticky th would be held by
 * a thead no taller than itself).
 */
@container scope-table (min-width: 601px) {
  .scope-table:not(.plan-table) {
    display: grid;
    grid-template-columns: var(--scope-cols);
  }
  .scope-table:not(.plan-table) > thead { display: contents; }
  .scope-table:not(.plan-table) > tbody,
  .scope-table:not(.plan-table) > thead > tr,
  .scope-table:not(.plan-table) > tbody > tr {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
  }
  .scope-table:not(.plan-table) > thead > tr {
    position: sticky;
    top: calc(var(--stick-top) + var(--filter-h));
    z-index: 9;
  }
  .scope-table:not(.plan-table) > thead > tr > th {
    position: static;
    border-top: 1px solid var(--border);
    background: var(--bg-subtle);
  }
  .scope-table:not(.plan-table) > tbody > tr > .row-detail-cell,
  .scope-table:not(.plan-table) > tbody > tr.row-detail > td,
  .scope-table:not(.plan-table) > tbody > tr.scope-group > th { grid-column: 1 / -1; }
}

@container scope-table (max-width: 600px) {
  .filter-toggle-text {
    max-width: 5.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.filter-toggle {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  margin-left: 12px;
  font-size: 0.8rem;
  color: var(--fg-muted);
  white-space: nowrap;
  cursor: pointer;
}

/* The plan page: what a run covers, chosen per case, with the reason beside each choice */
/*
 * Everything that controls the plan sticks together, so it stays in view however far the table scrolls.
 * Its height varies with how the range chips and buttons wrap, so the page measures it into --filter-h
 * (which the table head's offset is built from) rather than fixing it. It is its own container, as the
 * wrap is for the other scope pages, so the filter row's actions shrink by its width.
 */
.plan-bar {
  position: sticky;
  top: var(--stick-top);
  z-index: 12;
  container: scope-table / inline-size;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 -32px;
  padding: 12px 32px 0;
  background: var(--bg);
}

.plan-bar .filter-bar {
  position: static;
  height: auto;
  min-height: var(--filter-h-min, 56px);
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 9px 0;
}

.plan-bar .overview-search { flex: 1 1 14rem; }

.plan-bar .filter-actions { margin-left: 4px; }

.plan-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
}

.plan-range {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.filter-chips { padding: 8px 0; }

/*
 * A scope page keeps the pickers and the search together as it scrolls. The search row inside is a fixed
 * height; the chips above it wrap, so the page measures the whole bar into --filter-h and the table
 * head's offset is built from that.
 */
.scope-bar {
  position: sticky;
  top: var(--stick-top);
  z-index: 12;
  margin: 0 -32px;
  padding: 0 32px;
  background: var(--bg);
}
.scope-bar .filter-bar {
  position: static;
  height: var(--filter-h-min, 56px);
  margin: 0;
  padding: 0;
}

.plan-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--fg-muted);
}

.plan-range-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: default;
}

.plan-chip-x {
  border: none;
  background: none;
  padding: 0 2px;
  font: inherit;
  line-height: 1;
  color: inherit;
  cursor: pointer;
}

.plan-chip-x:hover { color: var(--danger); }


/* Multi-choice picker (tags, hierarchy parts): a button with a checklist popover under it */
.picker-anchor { position: relative; display: inline-flex; align-items: center; gap: 2px; flex: 0 0 auto; margin-left: 8px; }

.picker-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg-subtle);
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.85rem;
  white-space: nowrap;
  cursor: pointer;
}
.plan-range .picker-btn { height: auto; padding: 3px 8px; font-size: 0.8rem; }
.plan-range .picker-anchor { margin-left: 0; }
.picker-btn:disabled { opacity: 0.5; cursor: default; }
.picker-btn:hover:not(:disabled) { background: var(--accent-bg); color: var(--accent); }
.picker-btn-on { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.picker-btn:focus-visible, .picker-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

.picker-badge {
  min-width: 1.3em;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--bg);
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
}


.picker-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  width: 18rem;
  max-width: calc(100vw - 32px);
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  box-shadow: 0 8px 24px var(--overlay);
}

.picker-search {
  flex: 0 0 auto;
  margin-bottom: 4px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
}

.picker-list { max-height: min(20rem, calc(100vh - var(--header-h) - 140px)); overflow-y: auto; }

.picker-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 5px 10px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
}
.picker-item:hover { background: var(--bg-subtle); }
.picker-item-on { font-weight: 600; }
.picker-check { flex: 0 0 1em; color: var(--accent); }
.picker-label { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.picker-count { flex: 0 0 auto; color: var(--fg-muted); font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.picker-none { margin: 6px 10px; color: var(--fg-muted); font-size: 0.85rem; }

.chip-join { font-size: 0.8rem; font-weight: 600; color: var(--fg-muted); }
.chip-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }

.plan-note {
  font-size: 0.8rem;
  color: var(--fg-muted);
}

.plan-summary {
  font-size: 0.85rem;
  color: var(--fg-muted);
}

.plan-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.plan-actions .copy-btn:disabled { opacity: 0.5; cursor: default; }

.decision-group {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.decision-btn {
  border: none;
  background: var(--bg);
  padding: 3px 10px;
  font: inherit;
  font-size: 0.78rem;
  color: var(--fg-muted);
  cursor: pointer;
}

.decision-btn + .decision-btn { border-left: 1px solid var(--border); }
.decision-btn:hover { background: var(--bg-hover); }
.decision-r.decision-on { background: var(--accent-bg); color: var(--accent); font-weight: 600; }
.decision-s.decision-on { background: var(--bg-chip); color: var(--fg-muted); font-weight: 600; }

/* A case still to be decided is marked at the row's edge, so it stands out in a long list */
.plan-undecided td:first-child { box-shadow: inset 3px 0 0 var(--warn); }

.plan-reason {
  width: 100%;
  min-width: 10rem;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
}

/* Ticking several cases to give them a decision or a reason together */
.plan-select-cell { width: 1%; text-align: center; }
.plan-select { cursor: pointer; }
.scope-group .plan-select { margin-right: 8px; vertical-align: middle; }

.plan-decision-filter {
  flex: 0 0 auto;
  padding: 6px 6px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8rem;
}

.plan-selection {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
}

.plan-selection-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.plan-selected-count { font-size: 0.85rem; font-weight: 600; color: var(--accent); }

.plan-bulk-reason {
  flex: 1 1 14rem;
  min-width: 0;
  padding: 5px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
}

.plan-overwrite { margin-left: 0; }

.plan-done {
  white-space: nowrap;
  text-decoration: none;
}

@media (max-width: 700px) {
  .plan-done-text { display: none; }
}

.run-plan { white-space: nowrap; text-decoration: none; }

/* The header cannot wrap, so the plan link gives its room to the run's name first; the run menu still has it */
@media (max-width: 900px) {
  .run-plan { display: none; }
}

/* Icon alone where the header is short of room: the title and aria-label still name the button */
@media (max-width: 1100px) {
  .guide-toggle-text { display: none; }
}

/* The name opens the case as the ID does, for the mouse; the ID button stays the one keyboard and assistive technology use */
.expand-name { cursor: pointer; }

.expand-caret {
  display: inline-block;
  width: 1em;
  margin-right: 2px;
  color: var(--fg-muted);
}

/*
 * A case opened in place: each case is its own tbody, the row on top and its detail below. The
 * detail is the card's body alone, since the row already carries the ID, name, tags and marks.
 */
.row-detail > td { padding: 0; border-top: none; }
.row-detail .test-case { margin-bottom: 0; border: 0; border-radius: 0; background: transparent; }
.case-open > .overview-row > td { background: var(--accent-bg); }
.case-open > .overview-row > td:first-child,
.case-open > .row-detail > td { box-shadow: inset 3px 0 0 var(--accent); }
.case-open > .row-detail > td { border-bottom: 1px solid var(--border); }
/* An open case's buttons sit at the right of its tags cell, so the table has no column of its own that is empty until a case opens */
.tags-cell { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
.row-actions { margin-left: auto; white-space: nowrap; }

/*
 * On a scope page a case opens below its row and is recorded there, so the row stays in view as
 * the heading of a long case. It sticks under the filter bar and the table head (one level below
 * the head, so the head stays on top) and, being inside the case's own tbody, lets go when the
 * case has scrolled past. Its top is the table's, not a section header's, so it is not on the
 * level stack.
 */
.scope-table:not(.plan-table) { --scope-thead-h: 38px; }
/* The sticky row below is placed by that constant, so the head has to be exactly that tall: its natural height (line-height times font size) is a fraction short, and the gap shows the page scrolling behind it */
.scope-table:not(.plan-table) > thead > tr > th { box-sizing: border-box; height: var(--scope-thead-h); font-size: 0.8rem; font-weight: 600; color: var(--fg-muted); }
.scope-table:not(.plan-table) .overview-row.sticky-row {
  position: sticky;
  top: calc(var(--stick-top) + var(--filter-h) + var(--scope-thead-h) + var(--scope-pin-h));
  z-index: 8;
}
/* A section's heading row clears the same stack. A case's row does not: jumpToId nudges by its sticky top, and a margin as well would count it twice */
.scope-table:not(.plan-table) .scope-group {
  scroll-margin-top: calc(var(--stick-top) + var(--filter-h) + var(--scope-thead-h));
}
.scope-group-copy { float: right; margin: -3px 0; }

.full-scope-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 12px;
}
.full-scope-bar .hidden-note { margin: 0; }

/* A section heading row has no sticky header of its own for jumpToId to nudge by, so it clears the stack here */
.plan-table .scope-group { scroll-margin-top: calc(var(--stick-top) + var(--filter-h) + var(--plan-thead-h, 38px)); }

.plan-yaml {
  font-size: 0.8rem;
  color: var(--fg-muted);
}

.hidden-note {
  margin: 0 0 16px;
  font-size: 0.85rem;
  color: var(--fg-muted);
}

.link-btn {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
}

a.link-btn { text-decoration: none; }
.link-btn:hover { text-decoration: underline; }
.link-btn:disabled { opacity: 0.5; cursor: default; text-decoration: none; }
.link-btn-danger:hover { color: var(--danger); }

/* Language picker: a short list under the header icon, opened like the run menu */
.lang-anchor { position: relative; }

.lang-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 200;
  min-width: 10rem;
  max-height: calc(100vh - var(--header-h) - 24px);
  overflow-y: auto;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  box-shadow: 0 8px 24px var(--overlay);
}

.lang-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 6px 10px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.lang-item:hover { background: var(--bg-subtle); }
.lang-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.lang-item-current { font-weight: 600; }
.lang-mark { display: inline-block; width: 1em; color: var(--accent); }

/* The run being recorded into, always named in the header so results never go to the wrong one */
.run-anchor { position: relative; }

.run-btn {
  max-width: clamp(7rem, 30vw, 12rem);
  gap: 6px;
}

.run-btn-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-dot { font-size: 0.6rem; line-height: 1; }

.run-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 200;
  width: min(26rem, 92vw);
  max-height: calc(100vh - var(--header-h) - 24px);
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  box-shadow: 0 8px 24px var(--overlay);
}

.run-menu-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  font-size: 0.85rem;
  font-weight: 600;
}

.run-menu-note { font-size: 0.72rem; font-weight: 400; color: var(--fg-muted); }
.run-menu-empty { margin: 0; padding: 14px; font-size: 0.85rem; color: var(--fg-muted); }
.run-menu-list { margin: 0; padding: 4px; list-style: none; }

.run-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 6px 2px 2px;
  border-radius: 6px;
}

.run-row:hover { background: var(--bg-subtle); }
.run-row-off .run-name { color: var(--fg-muted); font-weight: 500; }
.run-row-active { background: var(--accent-bg); }
.run-row-active:hover { background: var(--accent-bg); }

.run-pick {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  background: none;
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.run-pick:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 6px; }
.run-mark { flex: 0 0 auto; color: var(--accent); font-size: 0.7rem; line-height: 1.7; }
.run-text { display: flex; min-width: 0; flex-direction: column; }
.run-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.88rem; font-weight: 600; }
.run-meta { font-size: 0.72rem; color: var(--fg-muted); }

.run-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  font-size: 0.75rem;
}

.run-rename {
  flex: 1 1 auto;
  min-width: 0;
  height: 30px;
  margin: 4px;
  padding: 0 8px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
}

.run-new {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--border);
}

.run-new-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
}

.run-new-input:focus-visible { outline: 2px solid var(--accent); outline-offset: -1px; }

.overview-search:focus {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}

.overview-table {
  width: 100%;
  /* Not \`collapse\`: collapsed borders are painted by the table, so they scroll away from a sticky thead */
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid var(--border);
  /* The top edge belongs to the sticky thead instead, so it stays when the table scrolls under the header */
  border-top: none;
  font-size: 0.9rem;
}

.overview-table > thead > tr > th,
.overview-table > tbody > tr > th,
.overview-table > tbody > tr > td {
  border-bottom: 1px solid var(--border);
  padding: 6px 10px;
  text-align: left;
  vertical-align: top;
}

.overview-table > thead > tr > th + th,
.overview-table > tbody > tr > td + td {
  border-left: 1px solid var(--border);
}

.overview-table > tbody:last-child > tr:last-child > td {
  border-bottom: none;
}

/* The child combinators matter: a case opened in a row holds tables of its own (steps, test data) whose heads must not stick to the page */
.overview-table > thead > tr > th {
  position: sticky;
  top: calc(var(--stick-top) + var(--sticky-h));
  z-index: 9;
  background: var(--bg-subtle);
  border-top: 1px solid var(--border);
}

.scope-table > thead > tr > th {
  top: calc(var(--stick-top) + var(--filter-h));
}

.overview-row {
  cursor: pointer;
}

.overview-row:hover {
  background: var(--bg-hover);
}

.overview-id {
  white-space: nowrap;
}

.overview-name {
  min-width: 12rem;
}

.overview-status {
  max-width: 9rem;
}

.overview-nowrap {
  white-space: nowrap;
}

.section-index {
  margin: 0 0 16px;
}

/*
 * Struck-off cases get a hatch over the paper colour rather than a flat grey (which the section and
 * header rows already use) or reduced opacity (which would drop the text under 4.5:1). Their ID and
 * name are also struck through, so the state does not rest on the pattern alone.
 */
.row-inactive td {
  background: var(--inactive-fill);
  color: var(--fg-muted);
}

.row-inactive .overview-link,
.row-inactive .overview-name {
  color: var(--fg-muted);
  text-decoration: line-through;
}

/* An inline-block child does not inherit the strike, so the open/close caret stays plain */
.row-inactive .expand-caret { display: inline-block; text-decoration: none; }

.status-lozenge {
  display: inline-block;
  padding: 1px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: var(--bg);
  color: var(--fg-muted);
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.scope-table {
  margin-bottom: 24px;
}

.filter-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: 12px;
}

.filter-count {
  color: var(--fg-muted);
  font-size: 0.85rem;
  white-space: nowrap;
}


.scope-link {
  font-size: 0.8rem;
  color: var(--accent);
  text-decoration: none;
  white-space: nowrap;
}

.scope-link:hover {
  text-decoration: underline;
}

/* A heading row ahead of each section: it names where the rows below sit, in place of the
   hierarchy columns the table used to repeat on every row */
.scope-table .scope-group th {
  padding: 8px 10px;
  background: var(--bg-subtle);
  color: var(--fg);
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.5;
  text-align: left;
}
.scope-path-parent { color: var(--fg-muted); font-weight: 400; }

/* One step in from a section's heading; the same grey, since a tint of its own would read as a state */
.scope-table .scope-subgroup th { padding: 6px 10px 6px 24px; font-size: 0.9rem; font-weight: 600; line-height: 1.6; }
/* A rail from the group's heading down through its cases, and a step in for the ID: a case after the last one, written by hand, is then plainly outside it. The open case keeps its accent bar. */
.scope-table .scope-subgroup th { box-shadow: inset 3px 0 0 var(--border-strong); }
.scope-table .case-grouped:not(.case-open) > .overview-row > td:first-child { padding-left: 24px; box-shadow: inset 3px 0 0 var(--border-strong); }
.scope-table .case-grouped.case-open > .overview-row > td:first-child { padding-left: 24px; }
/*
 * A group's heading is in its own tbody, so a sticky heading there would let go at once. This slot is a
 * zero-height sticky element that carries a copy of the heading while the group is in view, and the open
 * case's sticky row sits one pin lower meanwhile.
 */
.scope-table-wrap { --scope-pin-size: 36px; }
.group-pin-slot { --scope-thead-h: 38px; --scope-pin-size: 36px; position: sticky; z-index: 9; top: calc(var(--stick-top) + var(--filter-h) + var(--scope-thead-h)); height: 0; }
.group-pin { box-sizing: border-box; display: flex; align-items: center; height: var(--scope-pin-size); padding: 0 10px 0 24px; border-bottom: 1px solid var(--border); background: var(--bg-subtle); box-shadow: inset 3px 0 0 var(--border-strong); color: var(--fg); font-size: 0.9rem; font-weight: 600; white-space: nowrap; overflow: hidden; }
.group-pin-section > .scope-path-parent { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.group-pin-section > .scope-path-leaf { flex: 0 0 auto; }
.group-pin > :first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.group-pin .scope-subgroup-count { flex: 0 0 auto; }
.scope-table:not(.plan-table) { --scope-pin-h: calc(var(--scope-pin-n, 0) * var(--scope-pin-size, 36px)); }
.group-pin-section { padding-left: 10px; box-shadow: none; font-size: 0.95rem; font-weight: 700; }
.scope-subgroup-count { margin-left: 10px; color: var(--fg-muted); font-size: 0.8rem; font-weight: 400; font-variant-numeric: tabular-nums; }
.scope-subgroup .link-btn { margin-left: 8px; }
/* Set apart by a hatch like an inactive case's and muted text; opacity would take the text under its contrast ratio */
.scope-table .case-rest .overview-row { background: var(--inactive-fill); color: var(--fg-muted); }

.scope-table .scope-group a {
  color: inherit;
  text-decoration: none;
}

.scope-table .scope-group a:hover {
  color: var(--accent);
  text-decoration: underline;
}

/*
 * The suite page's main column is what is left after the sidebar and the guide panel, so the table
 * switches layout on the wrap's own width, not the viewport's. Horizontal scroll was rejected: it
 * would make the wrap the scroll container, so the filter bar and thead would stop sticking to the
 * page, and it would add a nested scroller. Same breakpoint as .cards, so both change together.
 */
.scope-table-wrap { container: scope-table / inline-size; }

/* The actions beside the filter input shrink to icons before the input is squeezed */
@container scope-table (max-width: 760px) {
  .filter-actions { gap: 8px; margin-left: 8px; }
  /* The filter bar has a fixed height and cannot wrap, so the run count gives way to the input */
  .run-progress-text { display: none; }
  .filter-actions .scope-link { display: none; }
  .filter-actions .copy-btn > span:last-child {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
}

@container scope-table (max-width: 600px) {
  .scope-table:not(.plan-table), .group-pin-slot { --scope-thead-h: 0px; }
  .scope-table,
  .scope-table > tbody,
  .scope-table > tbody > tr,
  .scope-table > tbody > tr > td,
  .scope-table > tbody > tr > th { display: block; }
  /* Kept for assistive technology, hidden visually */
  .scope-table { border-top: 1px solid var(--border); }
  .scope-table > thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .scope-table .overview-row {
    display: grid;
    grid-template-columns: max-content auto auto 1fr;
    grid-template-areas: "id name name name" "id status method tags";
    column-gap: 10px;
    row-gap: 2px;
    padding: 6px 10px;
    border-bottom: 1px solid var(--border);
  }
  .scope-table > tbody:last-child > tr:last-child { border-bottom: none; }
  .scope-table .overview-row > td { padding: 0; border: 0; }
  .scope-table .overview-id { grid-area: id; }
  .scope-table .overview-name { grid-area: name; min-width: 0; }
  .scope-table .overview-status { grid-area: status; max-width: none; }
  .scope-table .overview-method { grid-area: method; font-size: 0.8rem; color: var(--fg-muted); }
  .scope-table .overview-method::before { content: attr(data-label) ": "; }
  .scope-table .overview-tags { grid-area: tags; }
  .scope-table .overview-row.has-result { grid-template-areas: "id name name result" "id status method tags"; }
  .scope-table .overview-result { grid-area: result; justify-self: end; }
  /* The row is the grid here, so it carries the fill that the cells carry in the wide layout */
  .case-open > .overview-row { background: var(--accent-bg); }
  .case-open > .overview-row > td { background: none; }
  .case-open > .overview-row > td:first-child { box-shadow: none; }
  .case-open > .overview-row { box-shadow: inset 3px 0 0 var(--accent); }
  .scope-table .case-grouped:not(.case-open) > .overview-row > td:first-child { padding-left: 0; box-shadow: none; }
  .scope-table .case-grouped:not(.case-open) > .overview-row { padding-left: 12px; box-shadow: inset 3px 0 0 var(--border-strong); }
  .scope-table > tbody > tr.row-detail { border-bottom: 1px solid var(--border); }
  .plan-table .overview-row {
    grid-template-columns: max-content max-content auto auto 1fr;
    grid-template-areas: "sel id name name name" "sel id status method tags" "sel id decision reason reason";
  }
  .plan-table .plan-select-cell { grid-area: sel; }
  .plan-table .overview-decision { grid-area: decision; }
  .plan-table .overview-reason { grid-area: reason; }
  /* The row carries the inactive fill now that its cells have no box of their own */
  .scope-table .row-inactive { background: var(--inactive-fill); }
  .scope-table .row-inactive td { background: none; }
  .scope-table .scope-group th { border-bottom: 1px solid var(--border); }
}

.overview-link {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
}

.overview-link:hover {
  text-decoration: underline;
}

.guide {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px 20px;
  margin-bottom: 24px;
}

/*
 * Guides carry no sticky header of their own, so jumpToId's offset trick does not apply to
 * them. scroll-margin-top does the same job declaratively: clear the menu bar plus the levels
 * that stay stuck above a guide on the long page (domain, feature, test suite). A suite page's
 * guide lives in a side panel instead.
 */
.guide,
.guide h2 {
  scroll-margin-top: calc(var(--stick-top) + var(--sticky-h) * var(--guide-depth, 3));
}

.guide-empty { margin: 0; padding: 16px; color: var(--fg-muted); font-size: 0.9rem; }

/*
 * The guide docked beside the cases. Like .nav-outline it is a sticky column with its own scroll,
 * mirrored on the right; overscroll-behavior stops a flick at the end of the guide from carrying
 * on into the page of cases.
 */
.guide-panel {
  position: sticky;
  top: var(--header-h);
  flex: 0 0 var(--guide-w);
  width: var(--guide-w);
  height: calc(100vh - var(--header-h));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-left: 1px solid var(--border);
  background: var(--bg);
  /* Above every sticky header and table head (up to 14) that the page's cases can slide under it */
  z-index: 15;
}

.guide-panel-head {
  flex: 0 0 auto;
  height: var(--sticky-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px 0 20px;
  border-bottom: 1px solid var(--border);
}

.guide-panel-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--fg-muted);
}

.guide-panel-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 12px 20px 40px;
}

.guide-panel-body:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.guide-panel .guide {
  background: none;
  border: none;
  border-radius: 0;
  padding: 0;
  margin: 0;
}

.header-btn-on,
.header-btn-on:hover {
  background: var(--accent-bg);
  color: var(--accent);
  border-color: var(--accent);
}

/*
 * Too narrow to share the row with the cases: float over them instead of squeezing them. It starts
 * below the filter bar, whose Guide and Copy buttons sit at the right edge, exactly where it lands.
 */
@media (max-width: 1100px) {
  .guide-panel {
    position: fixed;
    top: calc(var(--header-h) + var(--filter-h));
    right: 0;
    bottom: 0;
    width: min(var(--guide-w), 90vw);
    height: auto;
    z-index: 50;
    box-shadow: -8px 0 24px var(--overlay);
  }
}

@media print {
  .guide-panel,
  .nav-outline,
  .filter-bar,
  .app-header-actions,
  .app-header-lead .header-btn,
  .test-case-actions {
    display: none;
  }

  .sticky-header {
    position: static;
  }

  .test-case,
  .steps-table tr {
    break-inside: avoid;
  }
}

.guide-summary {
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--fg-muted);
  list-style-position: outside;
}

.guide-summary:hover {
  color: var(--fg);
}

.guide[open] .guide-summary {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.guide h2 { font-size: 1.2rem; }
.guide h3 { font-size: 1.05rem; }
.guide-body > :first-child { margin-top: 0; }
.guide-body > :last-child { margin-bottom: 0; }

.guide table {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
  font-size: 0.9rem;
}

.guide th,
.guide td {
  border: 1px solid var(--border);
  padding: 6px 10px;
  text-align: left;
}

.guide th {
  background: var(--bg-chip);
}

.guide code {
  background: var(--bg-chip);
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 0.9em;
}

.guide pre {
  background: var(--bg-chip);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}

.guide pre code {
  background: none;
  padding: 0;
}

.guide ul, .guide ol {
  padding-left: 24px;
}

.category-section {
  margin-bottom: 32px;
}

.category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.category-header h3 {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-header-right {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
}

.category-header .count {
  color: var(--fg-muted);
  font-weight: normal;
  font-size: 0.85rem;
  white-space: nowrap;
}

.copy-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  border-radius: 6px;
  padding: 5px 10px;
  cursor: pointer;
  font-size: 0.8rem;
  color: var(--fg-muted);
  white-space: nowrap;
}

.copy-btn:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.copy-btn-copied {
  color: var(--success);
}

/*
 * A test case: a header band (sticky, so the ID stays in view while stepping through a long case)
 * over a body. The band is opaque because it repaints over the body scrolling beneath it, and the
 * card itself has no padding so the band can reach its edges.
 */
.test-case {
  border: 1px solid var(--border);
  border-radius: 6px;
  margin-bottom: 16px;
  background: var(--bg);
}

.test-case-head {
  /* .sticky-header assumes it sits in .app's padding; here it fills the card instead */
  margin: 0;
  padding: 0 8px 0 16px;
  gap: 10px;
  background: var(--bg-subtle);
  border-bottom: 1px solid var(--border);
  border-radius: 6px 6px 0 0;
}

.test-case-id {
  flex: 0 0 auto;
  font: 600 0.8rem ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--fg-muted);
  white-space: nowrap;
}

.test-case-name {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.test-case-badges,
.test-case-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
}

.test-case-actions { gap: 2px; }

.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid transparent;
  background: none;
  border-radius: 6px;
  padding: 5px 7px;
  font: inherit;
  font-size: 0.8rem;
  color: var(--fg-muted);
  text-decoration: none;
  cursor: pointer;
}

.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.icon-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.icon-btn.copy-btn-copied { color: var(--success); }

/* The check replaces a 13px icon, so it takes the icon's box: text at the row's line height would be taller and push the row down while it shows */
.icon-btn > span[aria-hidden] { display: inline-flex; align-items: center; justify-content: center; width: 13px; height: 13px; line-height: 1; }

.test-case-body {
  display: grid;
}

.case-sources { min-width: 0; }
.source-snippet { margin: 8px 0 0; min-width: 0; }
/* What the test checks, as a sentence: the reader who never opens the code stops here */
.source-title { flex: 1 1 14rem; min-width: 0; color: var(--fg); font-size: 0.95rem; font-weight: 600; overflow-wrap: anywhere; }
.source-snippet figcaption { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; margin-bottom: 6px; font-size: 0.8rem; color: var(--fg-muted); }
.source-head:not(.has-title) .source-path { color: var(--fg); }
/* Path and buttons gather at the right whether or not a title takes the left, so every snippet reads alike */
.source-head .source-path { margin-left: auto; }
.source-head .source-view { margin-left: 0; }
/* One panel holds every snippet: a rule between them says "next test", so no box is drawn inside the box */
.case-sources .source-snippet + .source-snippet { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--border); }
@container cards (max-width: 600px) {
  .source-title { flex-basis: 100%; }
  .case-sources .source-snippet + .source-snippet { margin-top: 12px; padding-top: 12px; }
}
.source-path { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }
.source-snippet pre { overflow-x: auto; margin: 0; padding: 8px; background: var(--bg-chip); border-radius: 4px; font-size: 0.85em; }
/* The row this case runs with, read before the code: set apart by its label and a left rule, not by a colour of its own */
.source-row { margin-bottom: 6px; }
.source-row-label { display: block; margin-bottom: 2px; color: var(--fg-muted); font-size: 0.75rem; letter-spacing: 0.04em; text-transform: uppercase; }
.source-row pre { border-left: 3px solid var(--border-strong); }
/* What each value of the row is called in the code below, as name = value pairs the reader can match to row.name */
.source-args { display: flex; flex-wrap: wrap; gap: 2px 16px; margin: 4px 0 0; font-size: 0.8rem; line-height: 1.4; }
/* Baseline, because the name is body type and the value monospace: their boxes differ in height but the text must sit on one line */
.source-args div { display: flex; align-items: baseline; gap: 6px; }
.source-args dt { color: var(--fg-muted); }
.source-args dt::after { content: " ="; }
.source-args dd { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.95em; line-height: inherit; overflow-wrap: anywhere; }
/* Drawn like an editor's parameter hint: smaller and muted, and not part of the text, so copying yields the code as written */
.arg-hint::before { content: attr(data-hint) ": "; color: var(--fg-muted); font-family: system-ui, sans-serif; font-size: 0.9em; font-style: italic; margin-right: 0.2em; user-select: none; }
/* The value a row gives a name the body reads, after it: a chip, so it is not mistaken for code */
.value-hint::after {
  content: attr(data-value);
  display: inline-block;
  max-width: 28ch;
  margin-left: 0.4em;
  padding: 0 0.4em;
  overflow: hidden;
  vertical-align: bottom;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: var(--bg);
  color: var(--fg-muted);
  font-size: 0.9em;
  user-select: none;
}
/* A gutter mark for each line that checks something; a glyph, so colour alone does not carry it. It sits in the pre's left padding so the code's own indentation is untouched */
.source-snippet-other pre, .source-snippet-other .source-row { opacity: 0.55; }
.dim-line { opacity: 0.5; }
.source-narrowed { margin: 0 0 4px; font-size: 0.8rem; color: var(--fg-muted); }
.source-snippet pre.has-asserts { position: relative; padding-left: 26px; }
/* Zero width and inline-block, not absolute: an absolutely placed element is block level, and a selection would then copy a line break after it */
.assert-mark { position: relative; display: inline-block; width: 0; height: 1.4em; vertical-align: top; overflow: visible; user-select: none; }
.assert-mark::before { content: "✓"; position: absolute; top: 0; left: -18px; width: 14px; line-height: 1.4; color: var(--accent); font-family: system-ui, sans-serif; font-weight: 700; text-align: center; }
.source-setup { margin: 0 0 6px; font-size: 0.8rem; color: var(--fg-muted); }
.source-setup summary { cursor: pointer; }
.source-setup-note { margin: 4px 0; }
.source-setup pre { margin: 0 0 4px; }
.source-part { margin: 0 0 4px; font-size: 0.8rem; color: var(--fg-muted); }
.source-helpers { margin: 6px 0 0; font-size: 0.8rem; color: var(--fg-muted); }
.source-helpers summary { cursor: pointer; }
.source-helper { margin: 6px 0 0; }
.source-helper figcaption { margin-bottom: 2px; }
.source-helper pre { margin: 0; }
/* The build's result for the test, apart from the tester's own marks: a glyph and a word, never colour alone */
.last-run { display: flex; flex-wrap: wrap; gap: 0 12px; align-items: baseline; margin: 0; font-size: 0.85rem; white-space: nowrap; }
.last-run-status { font-weight: 700; }
.last-run-failed .last-run-status { color: var(--danger); }
.last-run-passed .last-run-status { color: var(--success); }
.last-run-none { color: var(--fg-muted); }
.last-run-message { margin: 0; padding: 6px 12px; border-bottom: 1px solid var(--border); background: var(--danger-bg); font-size: 0.85rem; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.source-row pre + pre { margin-top: 2px; }
.source-snippet pre code { background: none; padding: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.hljs-keyword, .hljs-built_in, .hljs-type, .hljs-literal, .hljs-selector-tag { color: var(--syn-keyword); }
.hljs-string, .hljs-regexp, .hljs-char { color: var(--syn-string); }
.hljs-number, .hljs-symbol { color: var(--syn-number); }
.hljs-meta, .hljs-attr, .hljs-attribute, .hljs-tag, .hljs-name { color: var(--syn-annotation); }
.hljs-meta .hljs-string { color: var(--syn-string); }
.hljs-comment, .hljs-quote, .hljs-doctag { color: var(--fg-muted); font-style: italic; }
/* The whole file over the page. The case card is a container-query box, so this is mounted on <body> and sized to the window */
.source-viewer {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--overlay);
}
.source-viewer-frame {
  display: flex;
  flex-direction: column;
  width: min(1100px, 100%);
  max-height: 100%;
  min-height: 0;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  overflow: hidden;
}
.source-viewer-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 8px 12px; border-bottom: 1px solid var(--border); background: var(--bg-chrome); font-size: 0.85rem; }
.source-viewer-bar .source-path { min-width: 0; flex: 1 1 240px; }
.source-viewer-count { color: var(--fg-muted); white-space: nowrap; }
.source-viewer-jump { max-width: 280px; padding: 3px 6px; border: 1px solid var(--border-strong); border-radius: 4px; background: var(--bg); color: var(--fg); font: inherit; }
.source-viewer-close { width: 28px; height: 28px; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg); color: var(--fg); cursor: pointer; }
.source-viewer-close:focus-visible, .source-viewer-jump:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.source-viewer-body { position: relative; flex: 1 1 auto; min-height: 0; overflow: auto; padding: 4px 0; font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; }
.src-line { display: flex; min-height: 1.5em; line-height: 1.5; }
.src-no { flex: 0 0 4.5em; padding-right: 12px; text-align: right; color: var(--fg-muted); user-select: none; }
.src-assert { flex: 0 0 1.6em; color: var(--accent); font-weight: 700; text-align: center; user-select: none; }
.src-code { flex: 1 0 auto; padding: 0 12px 0 0; background: none; font: inherit; white-space: pre; }
.src-line-hit { background: var(--accent-bg); box-shadow: inset 3px 0 0 var(--accent); }
.src-line-focus { outline: 2px solid var(--accent); outline-offset: -2px; }
.source-view { margin-left: auto; display: inline-flex; gap: 12px; }
/* A name in code that leads to its definition: marked without a colour of its own, which the syntax colours already use */
.src-ref { cursor: pointer; text-decoration: underline dotted var(--fg-muted); text-underline-offset: 2px; }
.src-ref:hover { text-decoration-style: solid; text-decoration-color: var(--accent); }
.src-ref:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-radius: 2px; }
.source-viewer-back { width: 28px; height: 28px; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg); color: var(--fg); cursor: pointer; }
.source-viewer-back:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.source-missing { margin: 4px 0 0; font-size: 0.85rem; color: var(--fg-muted); }

.test-case-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  font-size: 0.8rem;
  color: var(--fg-muted);
}

/* Spelled out rather than left to a tooltip, which touch and keyboard readers never see */
.inactive-note { color: var(--fg-muted); }
.place-note { min-width: 0; overflow-wrap: anywhere; }

/*
 * A case's detail reads as a procedure sheet: each kind of content is a label in a left gutter beside a spine
 * line, with no box or fill of its own, so the eye travels down one column and the breaks in the spine mark where
 * one part ends. Steps are the hero (darker spine, numbered nodes); the automated test is the reviewer's part and
 * is set off by distance. Colour carries state only. Boxes and tinted bands were tried and read as boxes in a
 * box; flat headings alone lost the boundaries. clip stays off: nothing here needs it.
 */
.panel { min-width: 0; }
.panel-head-split { display: flex; }
.panel-body > :first-child { margin-top: 0; }
.panel-body > :last-child { margin-bottom: 0; }
.panel > table { margin: 0; }
.test-case-body {
  --sheet-gut: 7.75rem; --sheet-in: 20px; --sheet-bar: transparent; --sheet-pad: 18px; --sheet-edge: 3px;
  --sheet-pad-r: 20px;
  padding: 0 var(--sheet-pad-r) 0 var(--sheet-pad);
  /* The label column is a header column, so it takes the header fill and one hairline edge; it starts after the
     open case's accent bar, which this element would otherwise paint over */
  background:
    linear-gradient(var(--border), var(--border)) calc(var(--sheet-pad) + var(--sheet-gut) - 1px) 0 / 1px 100% no-repeat,
    linear-gradient(var(--bg-subtle), var(--bg-subtle)) var(--sheet-edge) 0 / calc(var(--sheet-pad) + var(--sheet-gut) - var(--sheet-edge)) 100% no-repeat;
}
.scope-table > tbody > tr.row-detail > td { padding: 0; }
.test-case-body .test-case-setup { display: contents; }

/* every block = label in the gutter | content right of a spine segment; no box, no fill */
.test-case-body .panel,
.test-case-body > aside {
  display: grid; grid-template-columns: var(--sheet-gut) minmax(0, 1fr); align-items: start;
  margin: 0 calc(-1 * var(--sheet-pad-r)) 0 calc(-1 * var(--sheet-pad)); padding: 16px var(--sheet-pad-r) 16px var(--sheet-pad);
  border: 0; border-top: 1px solid var(--border); border-radius: 0; overflow: visible;
  background: linear-gradient(var(--sheet-bar), var(--sheet-bar)) calc(var(--sheet-gut) + var(--sheet-nudge)) 0 / 2px 100% no-repeat;
  background-origin: content-box;
  font-size: 0.875rem;
}
.test-case-body .panel > *,
.test-case-body > aside > * { grid-column: 2; min-width: 0; }
/* Named classes, not just the element: .handoff ul and the like set their own margin and would win */
.test-case-body .panel > *,
.test-case-body > aside.notes > *,
.test-case-body > aside.automation-note > *,
.test-case-body > aside.handoff > * { margin-left: calc(var(--sheet-in) + var(--sheet-nudge)); }
/* A bar that is part of the content (a note, the steps) stands off the label column's edge, or the two lines read as one */
.test-case-body .panel, .test-case-body > aside { --sheet-nudge: 0px; }
.test-case-body .steps-panel, .test-case-body > aside.notes { --sheet-nudge: 14px; }
.test-case-body .panel > .panel-head,
.test-case-body > aside > .eyebrow {
  grid-column: 1; grid-row: 1 / span 9; margin: 0; padding: 1px 12px 0 0; border: 0; background: none;
  font-size: 0.8rem; font-weight: 700; line-height: 1.5; letter-spacing: 0; text-transform: none; color: var(--fg);
}
.test-case-body .panel-body { padding: 0; }
.test-case-body > aside > p { margin-top: 0; margin-bottom: 0; }

/* notes keep their meaning colour on the spine and the label only */
.test-case-body > aside.notes { --sheet-bar: var(--warn); }
.test-case-body > aside.automation-note > .eyebrow { color: var(--fg); }

/* test data / pattern: tables lose their header fill, keep hairlines */
.test-case-body .test-data-body th, .test-case-body .pattern-table th { background: none; color: var(--fg-muted); font-weight: 600; }
.test-case-body .pattern-table-wrap.panel .pattern-table { width: calc(100% - var(--sheet-in)); }
.test-case-body .pattern-table-wrap.panel .pattern-table thead th { border-bottom-color: var(--border-strong); }

/* ---- steps: the hero. darker spine, numbered nodes on it, body-size type ---- */
.test-case-body .steps-panel { --sheet-bar: var(--border-strong); --step-no-w: 1.75rem; font-size: 0.95rem; }
.test-case-body .steps-panel > .steps-head { display: block; color: var(--fg); font-weight: 700; font-size: 0.85rem; }
.test-case-body .steps-panel > .steps-table { margin-left: var(--sheet-nudge); font-size: inherit; border-collapse: separate; border-spacing: 0; counter-reset: step; }
.test-case-body .steps-panel .steps-table thead { position: static; width: auto; height: auto; overflow: visible; clip: auto; }
.test-case-body .steps-panel .steps-table thead th { text-transform: none; letter-spacing: 0; padding-top: 2px; padding-bottom: 6px; border-bottom: 1px solid var(--border-strong); background: none; font-size: 0.75rem; font-weight: 600; color: var(--fg-muted); }
.test-case-body .steps-panel .steps-table thead th.step-no { font-size: 0; }
.test-case-body .steps-table tbody td, .test-case-body .steps-table tbody th { padding-top: 10px; padding-bottom: 10px; }
.test-case-body .steps-table .step-expected { border-left: 0; color: var(--fg); }
/* A value a parameterized case filled in: a chip with a dotted underline, so it is told from the template's own words without colour. The title names the pattern key. */
.param { padding: 0 3px; border-bottom: 1px dotted var(--fg-muted); border-radius: 3px 3px 0 0; background: var(--bg-chip); }
.test-case-body .steps-table tbody tr.step-row { counter-increment: step; }
/* The zebra stops short of the spine, or the stripe would paint over the line the numbered nodes sit on */
.test-case-body .steps-table tbody tr.step-even > th.step-no { background: transparent; }
.test-case-body .steps-table tbody th.step-no { padding-left: 0; padding-right: 0; font-size: 0; text-align: left; overflow: visible; }
.test-case-body .steps-table tbody th.step-no::before {
  content: counter(step); display: inline-block; box-sizing: border-box; width: 22px; height: 22px; margin-left: -10px;
  border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg); color: var(--fg);
  font-size: 0.75rem; font-weight: 600; line-height: 20px; text-align: center; font-variant-numeric: tabular-nums;
}
/* run state lives on the node (and the existing row tint / buttons), not on extra edges */
.test-case-body .steps-table tbody tr.step-current > :first-child,
.test-case-body .steps-table tbody tr.step-failed > :first-child { box-shadow: none; }
.test-case-body .steps-table tbody tr.step-current th.step-no::before { border-color: var(--accent); background: var(--accent); color: var(--bg); }
.test-case-body .steps-table tbody tr.step-done th.step-no::before { content: "✓"; border-color: var(--success); color: var(--success); }
.test-case-body .steps-table tbody tr.step-failed th.step-no::before { content: "✕"; border-color: var(--danger); color: var(--danger); }
.test-case-body .steps-table .step-note-row > td { padding-left: 1.75rem; }

/* ---- automated test: the reviewer's part. set off by distance, status readable in the gutter ---- */
.test-case-body .case-sources > .panel-head-split { display: flex; flex-direction: column; flex-wrap: nowrap; gap: 4px; justify-content: flex-start; }
.test-case-body .case-sources .panel-head-split .eyebrow { font-size: inherit; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--fg); }
.test-case-body .case-sources .last-run { flex-direction: column; gap: 0; white-space: normal; font-size: 0.75rem; font-weight: 400; }
.test-case-body .case-sources .last-run-status { font-size: 0.8rem; }
.test-case-body .case-sources .last-run-message { border: 0; border-radius: 4px; margin-bottom: 10px; }
.test-case-body .case-sources .source-snippet:first-child { margin-top: 0; }

/* narrow: the gutter folds away; label sits on top inside the same spine segment */
@container cards (max-width: 600px) {
  .test-case-body { --sheet-in: 14px; --sheet-pad: 12px; --sheet-pad-r: 12px; background: none; }
  .test-case-body .panel,
  .test-case-body > aside { grid-template-columns: minmax(0, 1fr); background-position: 0 0; }
  .test-case-body .panel > *,
  .test-case-body > aside > * { grid-column: 1; }
  .test-case-body .panel > .panel-head,
  .test-case-body > aside > .eyebrow { grid-row: auto; margin-left: var(--sheet-in); padding: 0 0 6px; }
  .test-case-body .steps-panel, .test-case-body > aside.notes { --sheet-nudge: 0px; }
  .test-case-body .case-sources > .panel-head-split { flex-direction: row; flex-wrap: wrap; gap: 2px 12px; align-items: baseline; }
  .test-case-body .case-sources .last-run { flex-direction: row; gap: 0 10px; }
  .test-case-body .steps-panel .steps-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .test-case-body .steps-table tbody tr.step-row { padding-left: 0; }
  .test-case-body .steps-table tbody td, .test-case-body .steps-table tbody th { padding-top: 0; padding-bottom: 0; }
  .test-case-body .steps-table tbody th.step-no { padding-left: 0; }
  .test-case-body .pattern-table-wrap.panel .pattern-table { width: 100%; }
}

/* Inside a panel the labels are plain words under the panel title, one step quieter */
.case-sources .source-row-label { text-transform: none; letter-spacing: 0; font-size: 0.8rem; }

.eyebrow {
  margin: 0 0 4px;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--fg-muted);
}

/* auto-fit rather than a media query: the card's width follows the sidebar and guide panel, not the window */
.test-case-setup {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 10px 24px;
  font-size: 0.9rem;
}

.preconditions ul {
  margin: 0;
  padding-left: 1.2em;
}

.pattern-table-wrap { font-size: 0.85rem; overflow-x: auto; }
.pattern-table { border-collapse: collapse; margin: 4px 0; }
.pattern-table th,
.pattern-table td { border: 1px solid var(--border); padding: 3px 10px; text-align: left; vertical-align: top; }
.pattern-table th { background: var(--bg-subtle); }
.pattern-table .pattern-code { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; }
.pattern-table td > :first-child { margin-top: 0; }
.pattern-table td > :last-child { margin-bottom: 0; }
/* Colour alone must not tell the columns apart, so the shared ones also lose their weight */
.pattern-table .pattern-same { color: var(--fg-muted); font-weight: 400; }
.pattern-table .pattern-gap td { background: var(--bg-subtle); text-align: center; padding: 2px 10px; }
.pattern-fold { margin-left: 0.75rem; font-weight: 400; text-transform: none; letter-spacing: 0; }
.pattern-table .pattern-current td { background: var(--accent-bg); font-weight: 600; }
.pattern-table .pattern-current .pattern-same { font-weight: 400; }

.test-data-body { font-size: 0.85rem; }
.test-data-body > :first-child { margin-top: 0; }
.test-data-body > :last-child { margin-bottom: 0; }
.test-data-body ul { margin: 0; padding-left: 1.2em; }
.test-data-body table { display: block; overflow-x: auto; border-collapse: collapse; margin: 4px 0; }
.test-data-body th,
.test-data-body td { border: 1px solid var(--border); padding: 3px 10px; text-align: left; }
.test-data-body th { background: var(--bg-subtle); }
/*
 * The icon is a mask so the generated HTML needs no markup inside the button, and it takes the text
 * color. The mask is a variable so the confirmation can swap the glyph for a check, as the other
 * copy buttons do, rather than only recolouring a small icon.
 */
.td-copy {
  --td-copy-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='9' width='13' height='13' rx='2'/%3E%3Cpath d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/%3E%3C/svg%3E");
  display: inline-block;
  width: 16px;
  height: 16px;
  margin: 0 0 -3px 6px;
  padding: 0;
  border: none;
  background-color: var(--fg-muted);
  -webkit-mask: var(--td-copy-icon) center / contain no-repeat;
  mask: var(--td-copy-icon) center / contain no-repeat;
  cursor: pointer;
}
.td-val:hover > .td-copy,
.td-copy:focus-visible { background-color: var(--fg); }
.td-copy:hover { background-color: var(--accent); }
.td-copy.td-copy-done,
.td-val:hover > .td-copy.td-copy-done {
  --td-copy-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E");
  background-color: var(--success);
}

.test-data-body code { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--bg-chip); padding: 1px 5px; border-radius: 4px; }

/* Fixed layout so every case's table shares the same column edges as they stack down the page;
   with auto layout each table sized itself to its own content, and the grid jumped between cases */
.steps-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 0.9rem;
}

/* The panel band is the visible column header and the table's own thead is hidden, so both must
   take their column edges from the same variables or the labels drift off their columns */
.steps-panel { --step-no-w: 2.5rem; --step-action-w: 45%; --step-result-w: 9rem; }
.steps-panel-run { --step-action-w: 38%; }
:lang(ja) .steps-panel { --step-result-w: 11.5rem; }
.steps-table .col-step-no { width: var(--step-no-w); }
.steps-table .col-step-action { width: var(--step-action-w); }

.steps-table th,
.steps-table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  text-align: left;
  vertical-align: top;
  overflow-wrap: break-word;
}

.steps-table thead th {
  border-bottom: 2px solid var(--border);
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--fg-muted);
}

.steps-table tbody tr.step-even > * { background: var(--zebra); }

.steps-table .step-no {
  text-align: right;
  font-size: 0.8rem;
  font-weight: 400;
  color: var(--fg-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.step-expected { border-left: 1px solid var(--border); color: var(--fg-2); }

/* Rendered Markdown in narrow cells: block margins would pad every cell, and the default list indent wastes width */
.step-cell > :first-child { margin-top: 0; }
.step-cell > :last-child { margin-bottom: 0; }
.step-cell p { margin: 0 0 6px; }
.step-cell ul, .step-cell ol { margin: 0 0 6px; padding-left: 1.3em; }
.step-cell code { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--bg-chip); padding: 1px 5px; border-radius: 4px; }
.step-cell pre { overflow-x: auto; margin: 6px 0; padding: 8px; background: var(--bg-chip); border-radius: 4px; font-size: 0.85em; }
.step-cell pre code { background: none; padding: 0; }
.step-cell table { display: block; overflow-x: auto; border-collapse: collapse; margin: 6px 0; font-size: 0.85em; }
.step-cell table th, .step-cell table td { border: 1px solid var(--border); padding: 3px 8px; }
.step-cell img { max-width: 100%; }

/*
 * Narrow cards stack Expected under Action. Keyed to the cards' own width rather than the
 * viewport, because the sidebar and the guide panel decide how much room the cards get.
 */
.cards { container: cards / inline-size; }

@container cards (max-width: 600px) {
  .steps-table,
  .steps-table tbody,
  .steps-table tr,
  .steps-table td,
  .steps-table th { display: block; }
  /* Kept for assistive technology, hidden visually */
  .steps-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .steps-table tr {
    display: grid;
    grid-template-columns: 2.2rem 1fr;
    grid-template-areas: "no action" "no expected";
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
  }
  .steps-table tbody tr.step-even { background: var(--zebra); }
  .steps-table tr > * { padding: 0 8px; border: 0; background: none !important; }
  .steps-table.steps-run tr.step-row {
    grid-template-areas: "no action" "no expected" "no result";
  }
  .steps-table tr.step-note-row { display: block; padding: 0 8px 8px; }
  .steps-table tr.step-note-row > td { padding: 0; }
  .steps-table tbody tr.step-current { background: var(--accent-bg); }
  .steps-table tbody tr.step-current > :first-child { box-shadow: none; }
  .steps-table .step-result { grid-area: result; padding-top: 6px; }
  .steps-table .step-result-group { display: flex; gap: 8px; }
  .steps-table .result-btn { flex: 1; height: 40px; }
  .steps-table .step-no { grid-area: no; }
  .steps-table .step-action { grid-area: action; font-weight: 600; }
  .steps-table .step-expected { grid-area: expected; padding-top: 4px; }
  .steps-table .step-expected::before {
    content: attr(data-label);
    display: block;
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--fg-muted);
  }
  .test-case-badges { display: none; }
}

/*
 * Run mode: a Result column of two real buttons (32px tall, against a 13px checkbox), finished
 * steps muted, the first unmarked step marked as where to go next, a failed step flagged on its
 * edge and followed by a row for what the tester saw.
 */
/* "不合格" is wider than "Fail"; the column is fixed-width, so a language with longer labels asks for more */
.steps-table .col-step-result { width: var(--step-result-w); }
.steps-table .step-result { vertical-align: top; }
.steps-table .step-result-group { display: flex; gap: 4px; }

.result-btn {
  flex: 1 1 0;
  white-space: nowrap;
  min-width: 3.5rem;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.result-btn:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.result-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.result-btn-pass[aria-pressed="true"],
.result-btn-pass[aria-pressed="true"]:hover {
  background: var(--success-bg);
  border-color: var(--success);
  color: var(--success);
}

.result-btn-fail[aria-pressed="true"],
.result-btn-fail[aria-pressed="true"]:hover {
  background: var(--danger-bg);
  border-color: var(--danger);
  color: var(--danger);
}

.steps-table .step-done > :not(.step-result) { color: var(--fg-muted); }
.steps-table tbody tr.step-current > * { background: var(--accent-bg); }
.steps-table tbody tr.step-current > :first-child { box-shadow: inset 3px 0 0 var(--accent); }
.steps-table tbody tr.step-failed > :first-child { box-shadow: inset 3px 0 0 var(--danger); }

.steps-table .step-note-row > td { background: var(--danger-bg); }
.steps-table .step-note-row.step-even > td { background: var(--danger-bg); }

.step-note-box { display: grid; gap: 6px; }

.step-note {
  width: 100%;
  min-height: 3.2rem;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
  line-height: 1.45;
  resize: vertical;
}

.step-note:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}

.step-note-tools {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.75rem;
  color: var(--fg-muted);
}

.link-btn-off { opacity: 0.5; cursor: default; }

.step-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step-image { position: relative; }

.step-images img {
  display: block;
  max-width: 14rem;
  max-height: 9rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
}

.image-open {
  display: block;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px;
  background: var(--overlay);
}

/* The controls sit on the image's own top edge rather than the window's corner, where they
   would be a long way from what is being looked at */
.lightbox-frame {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.lightbox-bar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lightbox-count { margin-right: auto; }

.lightbox-count {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg-muted);
  font-size: 0.8rem;
}

.lightbox-stage {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 0;
  max-width: 100%;
}

.lightbox-nav {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg);
  color: var(--fg);
  font-size: 1.6rem;
  line-height: 1;
  cursor: pointer;
}

.lightbox-nav:disabled { opacity: 0.35; cursor: default; }
.lightbox-nav:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.lightbox-link {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--bg);
  color: var(--accent);
  font-size: 0.8rem;
  text-decoration: none;
}

.lightbox-close {
  width: 32px;
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg);
  color: var(--fg);
  font-size: 0.9rem;
  cursor: pointer;
}

.lightbox-close:focus-visible,
.lightbox-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.lightbox-image {
  max-width: calc(100vw - 150px);
  max-height: calc(100vh - 100px);
  object-fit: contain;
  border-radius: 4px;
  background: var(--bg);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  cursor: default;
}

.image-tools {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 4px;
}

.image-tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg);
  color: var(--fg-muted);
  font-size: 0.7rem;
  line-height: 1;
  cursor: pointer;
}

.image-tool:hover { color: var(--accent); border-color: var(--accent); }
.image-tool-remove:hover { color: var(--danger); border-color: var(--danger); }
.image-tool-done { color: var(--success); border-color: var(--success); }

.run-status {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  white-space: nowrap;
}

.overview-result { white-space: nowrap; }

.run-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}


.icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
  background: none;
}

.run-chip {
  padding: 1px 8px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-chip);
  color: var(--fg-muted);
  font-size: 0.7rem;
  font-weight: 700;
}

.run-chip-pass {
  background: var(--success-bg);
  border-color: var(--success);
  color: var(--success);
}

.run-chip-fail {
  background: var(--danger-bg);
  border-color: var(--danger);
  color: var(--danger);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

/* A caveat for whoever runs the case, so it gets a callout rather than muted small print. Amber,
   not the accent blue: run mode marks the current step with a blue edge, and the two must not read alike */
.notes {
  padding: 8px 12px;
  border-left: 3px solid var(--warn);
  border-radius: 0 4px 4px 0;
  background: var(--bg-subtle);
  font-size: 0.875rem;
}

.notes .eyebrow { margin-bottom: 2px; color: var(--warn); }

/* What the automated test of a semi case leaves to a person: read before the steps, so it sits above them */
.automation-note {
  padding: 8px 12px;
  border-left: 3px solid var(--border-strong);
  border-radius: 0 4px 4px 0;
  background: var(--bg-subtle);
  font-size: 0.875rem;
}

.automation-note .eyebrow { margin-bottom: 2px; }

/* What a refactored case no longer checks, and where that went: same weight as the note above the steps, since it explains the steps' absence */
.handoff {
  padding: 8px 12px;
  border-left: 3px solid var(--border-strong);
  border-radius: 0 4px 4px 0;
  background: var(--bg-subtle);
  font-size: 0.875rem;
}
.handoff .eyebrow { margin-bottom: 2px; }
.handoff ul { margin: 0; padding-left: 1.25em; list-style: disc; }
.handoff li { padding: 2px 0; overflow-wrap: anywhere; }
.handoff li::marker { color: var(--fg-muted); }
.handoff-after::before { content: "— "; margin-left: 4px; color: var(--fg-muted); }
.handoff-kind { margin: 0 8px; padding: 0 6px; border-radius: 3px; background: var(--bg-chip); color: var(--fg-muted); font-size: 0.75rem; white-space: nowrap; }
.handoff-missing { color: var(--fg-muted); font-style: italic; }

.plan-gaps { margin: 8px 0; padding: 8px 12px; border: 1px solid var(--border-strong); border-radius: 4px; font-size: 0.875rem; }
.plan-gaps summary { cursor: pointer; font-weight: 600; }
.plan-gaps-help { margin: 6px 0; color: var(--fg-muted); }
.plan-gaps ul { margin: 0; padding-left: 20px; }

.notes-body { min-width: 0; }
.notes-body > :first-child { margin-top: 0; }
.notes-body > :last-child { margin-bottom: 0; }
.notes-body p { margin: 0 0 8px; }
.notes-body ul, .notes-body ol { margin: 0 0 8px; padding-left: 1.3em; }
.notes-body code { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--bg-chip); padding: 1px 5px; border-radius: 4px; }
.notes-body pre { overflow-x: auto; margin: 8px 0; padding: 8px; background: var(--bg-chip); border-radius: 4px; font-size: 0.85em; }
.notes-body pre code { background: none; padding: 0; }
.notes-body table { display: block; overflow-x: auto; border-collapse: collapse; margin: 8px 0; font-size: 0.85rem; }
.notes-body th, .notes-body td { border: 1px solid var(--border); padding: 4px 10px; text-align: left; }
.notes-body th { background: var(--bg-chip); }
.notes-body blockquote { margin: 8px 0; padding: 0 12px; border-left: 3px solid var(--border); color: var(--fg-muted); }

/* A filled band rather than a faded card, so an inactive case's steps stay as legible as an active one's */
.test-case-inactive .test-case-head { background: var(--inactive-fill); }
.test-case-inactive .test-case-name { color: var(--fg-muted); text-decoration: line-through; }

.badge {
  display: inline-block;
  padding: 1px 8px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-chip);
  color: var(--fg-muted);
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.badge-skip {
  background: var(--warn-bg);
  color: var(--warn);
  border-color: var(--warn);
}

.badge-automation {
  background: var(--accent-bg);
  color: var(--accent);
  border-color: transparent;
}

/* Flex with a gap, not a margin on the next chip: when the chips wrap onto a second line a margin would leave no space between the lines */
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
}

.tag-chip {
  padding: 1px 8px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-chip);
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.7rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.tag-chip:hover {
  color: var(--accent);
  border-color: var(--accent);
}

.legacy-marker {
  font-size: 0.8rem;
  color: var(--fg-muted);
  font-family: monospace;
}

/* Command palette (Cmd+K / Ctrl+K) */

.palette-overlay {
  position: fixed;
  inset: 0;
  background: var(--overlay);
  z-index: 1100;
  display: flex;
  justify-content: center;
  padding-top: 12vh;
}

.palette {
  width: min(56rem, 94vw);
  max-height: 70vh;
  background: var(--bg);
  border-radius: 10px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.palette-input {
  border: none;
  border-bottom: 1px solid var(--border);
  padding: 14px 16px;
  font-size: 1rem;
  outline: none;
  background: var(--bg);
  color: var(--fg);
}

.palette-results {
  list-style: none;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
}

.palette-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  text-align: left;
  border: none;
  background: none;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 0.9rem;
  cursor: pointer;
  color: var(--fg);
}

.palette-item.palette-sel {
  background: var(--accent-bg);
  color: var(--accent);
}

.palette-item .count {
  color: var(--fg-muted);
  font-weight: normal;
}

/* The same tint as a jump target's flash: both say "this is what you were looking for" */
.hit {
  padding: 0 1px;
  border-radius: 2px;
  background: var(--flash);
  color: inherit;
}

.palette-kind-badge {
  flex: 0 0 auto;
  font-size: 0.7rem;
  padding: 1px 8px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-subtle);
  color: var(--fg-muted);
  white-space: nowrap;
}

/* The row's own highlight is a pale tint, so the badge needs its outline (and the page background) to stay a distinct shape */
.palette-item.palette-sel .palette-kind-badge {
  background: var(--bg);
  color: var(--fg);
}

.palette-item-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.palette-breadcrumb {
  font-size: 0.72rem;
  color: var(--fg-muted);
}

.palette-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Temporary highlight when landing on a jump target */
@keyframes jump-flash {
  0% { background: var(--flash); }
  100% { background: transparent; }
}

.jump-flash {
  animation: jump-flash 1.2s ease-out;
}

/* A sticky header is painted with --bg, so it must fade back to that rather than to nothing */
@keyframes jump-flash-header {
  0% { background: var(--flash); }
  100% { background: var(--bg); }
}

.sticky-header.jump-flash {
  animation-name: jump-flash-header;
}

/*
 * A table's section row and case row paint their own cells, which would hide a flash on the row, so
 * the cells flash instead and fade back to whatever fill they rest on.
 */
@keyframes jump-flash-cell {
  0% { background: var(--flash); }
  100% { background: var(--flash-to, transparent); }
}
.scope-group.jump-flash,
.overview-row.jump-flash { animation: none; }
.scope-group.jump-flash > th { --flash-to: var(--bg-subtle); animation: jump-flash-cell 1.2s ease-out; }
.overview-row.jump-flash > td { animation: jump-flash-cell 1.2s ease-out; }
.case-open > .overview-row.jump-flash > td { --flash-to: var(--accent-bg); }
.row-inactive.jump-flash > td { --flash-to: var(--bg); }
`;
