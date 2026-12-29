# Changelog

All notable changes to this package are recorded here. Versions follow
[semver](https://semver.org/); each one is released from a `v`-prefixed tag such as `v0.1.0`.

## [0.7.1] - 2026-12-29

### Fixed

- **A project's design system no longer restyles the viewer**: its header, panels, menus and canvas
  keep their look beside the project's stylesheet. A token such as `--popover` kept as bare HSL
  numbers left menus and a phone's sheets with no background; the viewer now falls back to its own
  colour. A project's utilities of the same name (`bg-card`, `rounded-md`) and its rules for bare tags
  (`h2`, `a`) no longer reach the viewer either. Whole colours in the shadcn/ui tokens still do. The
  prototype screens and custom panel tabs are styled as before.
- The header and the panel of a shared page have a background in those projects too.

### Changed

- The viewer's utility classes no longer apply inside a screen or a custom panel tab. One that used a
  class only the viewer's stylesheet had needs it from the project's.

## [0.7.0] - 2026-12-27

### Changed

- **A shorter header**: Canvas, Comments, Hotspots and Full-screen (the old Present button) are in a
  **View** menu, which is tinted while any of them is on. The size controls are Mobile, Tablet and
  Desktop, with the device list, width and height, rotate and zoom under **Custom size**, tinted while
  one of them is set. Every key works as before.
- **Hotspots explain themselves**: an info button beside Hotspots says what they are, and why a
  screen without any looks the same with them on.
- **Turning Comments on opens the Comments tab** in the right-hand panel, from the View menu or with
  `c`. Turning them off leaves the panel as it is.

### Added

- **The viewer works on a phone.** In a window narrower than 768 px the header is two rows of icons
  that fit a 320 px screen: the logo in the middle, between the two panel buttons, then Back
  and Restart on the left and Custom size, View, Inspect, Tours and Share on the right. The
  prototype and version pickers sit over the stage as links. A wide window is unchanged.
- **A screen opens at the phone size on a phone**, whatever viewport it declares, in the frame and
  on the canvas, and the Mobile, Tablet and Desktop switcher is left out there. Custom size still
  sets any other size.
- **Side panels cover the viewer on a phone**, one at a time, under a bar with a title and a close
  button. Both start shut, so the screen is what shows first, and picking a screen in the list shuts
  the panel. Turning on Comments or Inspect turns the right-hand panel to its tab without opening it
  over the screen. A phone's panels are kept apart from the ones a wide window remembers.
- **The header's menus are bottom sheets on a phone**: View, Custom size, Share and the prototype
  and version pickers. Rows and fields are sized for a finger, View says what hotspots are under the
  switch, and a sheet sits on top of the on-screen keyboard rather than under it.
- **Embed mode**: `?embed` in the address hides the viewer's logo and name, so an app that shows the
  viewer in an iframe can make it look like part of itself. It goes with `?theme=` and the others.
  The tour player hides its logo under it too, and the **Tours** link passes `?embed` and `?theme=` on.
- **Comment from the picked element**: the label under it has a comment icon beside the link one. It
  opens the comment form in the right-hand panel with the cursor in Title.
- **Unsaved comments are listed in the Comments tab**, whichever screen or prototype they were
  written on, with a button to go back to each and one to discard it. A dot on the tab says there
  are some.
- **The browser asks before you leave with unsaved comments.** A reload by the dev server does not ask.

### Fixed

- **A project's design system no longer hides the canvas arrows**: rules such as `path { stroke: none }`
  or `svg { overflow: hidden }` do not reach them, and a `--primary` or `--border` that is not a
  whole CSS colour (`222 47% 11%`) falls back to the viewer's own instead of leaving no line.
- **An unsaved comment is kept when you look elsewhere**: changing the panel's tab, closing the
  panel, picking another component or opening another screen no longer loses what was typed. Each
  component and each comment being edited keeps its own draft until it is saved or cancelled. Drafts
  also survive a reload, the dev server's or the browser's, until the browser tab is closed.
- A screen with a chart no longer renders on every frame. The component tree now keeps its last
  read when the rows and their elements stay the same, so a chart's redraw does not render the
  screen again. Before, the tab used a full CPU core, and its memory grew by about 20 MB a second.
- **An open comment floats above the canvas**: a note's card is drawn in the viewer's own layer
  instead of inside the frame, so a frame's edge no longer cuts off a note pinned near its bottom.
  The card follows its pin as the canvas pans and zooms, keeps one size at any zoom, flips above the
  pin when there is no room below, and hides while the pin is out of view. Escape closes it.
- **A comment is always readable over a screen**: the card sets its own opaque colours inline,
  light or dark with the viewer, so a project that redefines or clears `--popover`, `--border` or
  other tokens no longer changes its background or text.

## [0.6.3] - 2026-12-08

### Changed

- **The dark viewer is Maestro's blue-slate**: under `?theme=dark` the chrome and the tour player
  take the dark palette of vinta-ai-workflows' design system, slate neutrals and Vinta blue at hue
  264, instead of the grey neutrals and indigo of `theme.css`. The palette holds when a project
  stylesheet imports `theme.css` again after the viewer's. Screens and a project's own `.dark` are
  unchanged.

## [0.6.2] - 2026-12-04

### Added

- **A theme for the viewer**: `?theme=light`, `?theme=dark` or `?theme=system` in the page address
  draws the viewer's chrome light, dark, or as the operating system has it, following the system as
  it changes. An app that opens the viewer from its own pages passes its theme this way. The
  parameter stays in the address through navigation and presenting, and the tour player takes it
  too. `mountViewer` and `mountPlayer` take a `theme` option as the default when the address names
  none; without either, the viewer is light, as before.
- The prototype screens are never themed by it. The dark chrome hangs on a `data-lab-theme`
  attribute of the viewer's root, not on a `dark` class, so a project's `dark:` styles stay off, and
  each screen's frame sets the theme's tokens back to the project's own values.

### Changed

- `theme.css` declares its dark tokens under `[data-lab-theme="dark"]` as well as `.dark`. A project
  importing it gets the same `.dark` as before.
- The viewer's toast is a dark surface under the dark theme, rather than the inverse of the page.

## [0.6.1] - 2026-12-01

### Added

- **The side panels survive a reload**: the browser remembers whether the screens rail and the
  right-hand panel are open, and the panel's tab, so the reload that follows a changed file, or the
  browser's own, opens them the same way.
- **Watching installed packages**: `watchPackages: ['@acme/ui']` (or `--watch-package @acme/ui`)
  reloads the page when a package in `node_modules` changes, such as a component library rebuilt
  beside the prototypes. Vite neither watches `node_modules` nor rereads a package it bundled, so
  the dev server bundles the dependencies again and the page reloads.

## [0.6.0] - 2026-11-30

### Added

- **Custom panel tabs**: a project adds its own tabs to the right-hand panel with the plugin's
  `tabs` option, naming a module whose default export is `definePanelTabs([...])`. Each tab's
  component gets the whole viewer API (`PrototypeLabApi`): what is on show, and the same handlers
  the viewer's own buttons and keys call, to navigate, switch views and tabs, inspect and measure,
  present, comment, name components, arrange the canvas, download a PNG, and download or upload a
  share. Writes and uploads are refused where the viewer's own buttons are absent.

## [0.5.0] - 2026-11-24

### Added

- **Share**: a header button that turns the screen on the stage, or the whole canvas, into one static
  HTML page with the comment pins, the comment list, the documentation and the picked component.
  **Download HTML** saves it; **Upload and get a link** sends it through the dev server to an
  S3-compatible bucket (AWS, R2, MinIO…) and answers with a public link whose Open Graph tags and
  1200 × 630 preview image unfurl in Slack, ClickUp and Asana. Set the bucket with the `share` option
  or `PROTOTYPE_LAB_S3_*` variables; the keys come only from the environment. The shared page's
  header toggles the comments (pins and list) and the sidebar, and links back to the view on the
  dev server it was shared from.

## [0.4.0] - 2026-11-17

### Added

- **Guided tours**: `prototype-lab player` builds the prototypes' tours into one HTML file that opens
  offline with a double-click. A tour is a `tours/<id>.json` file of steps; each step opens a
  screen state, rings an anchor, and has a caption and an optional `fixes` line, and the cursor
  clicks the step's `click` anchor to move on. The home page lists the tours as cards in Vinta's
  look, with its words set in `prototypeLab({ player })`. While a tour plays, a panel beside the
  screen lists every step, with Play, Back, Next, speed and Tours home; `#/tour/<id>/<step>` opens
  one step. `#/check` checks every step and every click and lists the problems.
- **Tours button**: once `prototype-lab player` has written its file, the viewer's header links to
  it. `dev` serves the file beside the viewer and `build` copies it into the static copy. Set the
  folder with `player.outDir` (default `prototype-lab-player`).
- **build-guided-tour skill**: writes a project's tours from its prototypes, checks them and builds
  the file to send.
- A canvas (`v`) that shows every screen state as a frame you can pan and zoom, laid out in the
  flow's columns. Picking a frame opens that state, and double-clicking opens it on the stage.
- Sections on the canvas can be dragged, and Reset layout puts them back. The layout is saved to
  `canvas.json` in the prototype's folder.
- Live frames (`L`) that click through inside the canvas, full-page frames, and two viewports side
  by side.
- Ready for dev marks on screen states, saved to `canvas.json`, and PNG export of the picked frame,
  also from **Download PNG** in the Dev tab for the screen on the stage.
- A Dev tab for the picked element: component, source line with Open in editor, styles read back
  to tokens, size, Measure (`m` or Alt and hover), accessibility, and a JSX snippet.
- Versions: `version-<id>` lines in `prototype.md` add a version picker. Screen states and comments
  take `since` and `until`, screens use `<Since>` and `useVersion()`, and `?v=` keeps the pick.
- Dependencies `dom-accessibility-api` (MIT) and `html-to-image` (MIT, loaded only for PNG export).

### Changed

- The flow map is the canvas's arrow layer (`a`), and `f` opens the canvas with the arrows on. The
  header's Flow button is now Canvas.
- Where each control leads is read one screen state at a time, so a large prototype no longer
  freezes the page.
- The header stays on one row on a 13-inch laptop.
- The side panels slide in and out, and the prototype picker opens scrolled to the open prototype.
- Turning Inspect on opens the Dev tab.
- The landing page shows the canvas, the Dev tab, versions and guided tours, and its hero demo
  opens the Dev tab.

### Fixed

- The inspect outline under the pointer no longer disappears.
- A viewer linked to a local checkout no longer goes blank while the package rebuilds.

### Removed

- The `FlowMap` export. `CanvasView` replaces it.

## [0.3.2] - 2026-11-05

### Added

- A device toolbar beside the viewport switcher: device presets, width and height fields, rotate,
  and zoom. The browser remembers the choice.
- The frame resizes by dragging its edges or with the arrow keys, and a double click resets it.
- Present mode (`p`, the header button or `?present`) shows only the screen, at the size chosen in
  the viewer and scaled down to fit the window. `?present=fill` fills the window instead, for a
  phone or tablet. `Esc` exits.

### Fixed

- On a tablet, the page no longer scrolls behind the viewer.
- The landing page's folder tree and code blocks keep their colours in light mode.

## [0.3.1] - 2026-11-04

### Added

- The viewer header carries the Vinta wordmark before the title.
- A landing page at [vintasoftware.github.io/vinta-prototype-lab](https://vintasoftware.github.io/vinta-prototype-lab/),
  deployed from `docs/` by GitHub Pages.

### Fixed

- The header's Flow / Inspect / Hotspots / Comments row wraps in a narrow window instead of widening
  the page.

## [0.3.0] - 2026-10-02

### Added

- A `viewportSwitcher` option (and a `--no-viewport-switcher` flag) hides the Mobile / Tablet /
  Desktop switcher, for a project that targets one form factor. Every screen then draws in the
  `viewport` its file sets, desktop by default.

## [0.2.0] - 2026-10-01

### Changed

- A copy from `prototype-lab build` no longer looks for Storybook on `localhost`, so a deployed copy
  shows no "Nothing is serving Storybook" note and makes no request to the visitor's machine. It
  links to Storybook only when `storybook.url` names a deployed one. `prototype-lab dev` is
  unchanged.

## [0.1.2] - 2026-09-23

### Fixed

- A comment on a component with no name of its own saves when the name field is cleared, as the
  README says it should: it is pinned to the component by position and the screen file is left
  alone. It used to fail with "That request is not one this endpoint takes." and save nothing. A
  name of only spaces counts as cleared too, and the composer's heading shows what the comment will
  point at.
- Saving or deleting a comment changes only that note in `annotations.json`. Every other note is
  written back as the file had it, so one new comment no longer shows in review as a change to
  every note: notes that left `status` or `kind` out no longer gain them, and their fields keep
  their order.

## [0.1.1] - 2026-09-23

### Added

- Group folders under `prototypes/`: a prototype can sit in `prototypes/billing/refunds/`, and its
  slug and links take the whole path. The header's prototype picker is now a searchable list with
  a heading for each group.

### Fixed

- Saving a comment in the viewer no longer reloads the page, so the open comment, the picked
  component and the scroll position stay put. This holds for a prototype's first comment and for
  prototypes inside group folders. Editing an `annotations.json` by hand still reloads the page and
  shows the edit. A project config needs no `server.watch.ignored` entry for these files, and one
  copied from this repo's config should be removed: it keeps hand edits from showing until the dev
  server restarts.

## [0.1.0] - 2026-09-23

First release as a standalone package, moved out of Vinta's Building Blocks monorepo with its
history.

### Added

- `prototype-lab` CLI: `dev`, `build`, `preview`, and `install-skill`.
- `vinta-prototype-lab/vite`: the `prototypeLab()` Vite plugin, for a `prototype-lab.config.ts` or
  any Vite config. Options: `dir`, `css`, `storybook`, `title`, `root`, `react`, `tailwind`.
- `mountViewer()`, which starts the viewer over a set of prototype files.
- The `build-prototype` agent skill, installable with `prototype-lab install-skill` or
  `npx skills add vintasoftware/vinta-prototype-lab`.
- `vinta-prototype-lab/theme.css` and `vinta-prototype-lab/default.css`: the shadcn/ui theme, and the
  Tailwind stylesheet screens get when the project names none.

### Changed

- The viewer's chrome ships as compiled CSS and uses vendored shadcn/ui components, so it depends on
  no Vinta design-system package.
- Storybook linking is configurable: its URL, an optional marker section to recognise the project's
  Storybook by, or `false` to turn it off.
