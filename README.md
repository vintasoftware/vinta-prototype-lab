# vinta-prototype-lab

[![npm](https://img.shields.io/npm/v/vinta-prototype-lab)](https://www.npmjs.com/package/vinta-prototype-lab)
[![CI](https://github.com/vintasoftware/vinta-prototype-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/vintasoftware/vinta-prototype-lab/actions/workflows/ci.yml)

**[vintasoftware.github.io/vinta-prototype-lab](https://vintasoftware.github.io/vinta-prototype-lab/)**

Clickable prototypes designers hand to engineers: real screens built from your project's own
components, the flow between them, the states each screen can be in, the document that explains the
intent, and the designer's comments pinned to the elements they are about.

Storybook shows a component. A prototype here shows a **decision**: what the user clicks, what they
see next, and what the engineer has to get right.

## Install

In a React 19 project:

```bash
npm install --save-dev vinta-prototype-lab
```

Then add a `prototypes/` folder (see [A prototype is a folder](#a-prototype-is-a-folder)) and run the
viewer:

```bash
npx prototype-lab dev   # http://localhost:6007
```

The viewer runs on Vite, which comes with the package; your project does not need to use Vite. The
page is served from memory, so an `index.html` the project already has is left alone.

## Commands

| Command                       | What it does                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `prototype-lab dev`           | Runs the viewer. Comments and element names are written back to the files.    |
| `prototype-lab build`         | Writes a static, read-only copy to `prototype-lab-dist/` to hand to someone.   |
| `prototype-lab preview`       | Serves that copy.                                                              |
| `prototype-lab player`        | Writes the [guided tour player](#guided-tours-the-player): one HTML file that opens offline. |
| `prototype-lab install-skill` | Copies the [build-prototype](#the-build-prototype-agent-skill) skill in.       |

`dev`, `build` and `preview` take `--dir`, `--css` (repeat it for several files), `--storybook <url>`,
`--no-storybook`, `--no-viewport-switcher`, `--port`, `--host`, `--open` and `--out-dir`; `dev` also takes
`--watch-package <name>` (see [Reloading on changes](#reloading-on-changes)). `prototype-lab --help` lists them all.
Add `prototype-lab-dist/` and `prototype-lab-player/` to `.gitignore`.

The copy from `build` can be deployed to any static host as it is. It keeps what only makes sense
on your own machine out: it shows comments without offering to write them, offers no element names,
and links to Storybook only when the config names a deployed one (see
[Storybook links](#storybook-links)).

## Configuration

Flags cover a project whose screens work with the defaults. When they need more — the project's
stylesheet, its path aliases, a Vite plugin its components rely on — add a
`prototype-lab.config.ts`. It is a Vite config, and the CLI uses it in place of the flags:

```ts
// prototype-lab.config.ts
import path from 'node:path'
import { defineConfig } from 'vite'
import { prototypeLab } from 'vinta-prototype-lab/vite'

export default defineConfig({
  plugins: [
    prototypeLab({
      css: './src/styles.css',
      storybook: { url: 'http://localhost:6006', marker: 'Design System' },
    }),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
})
```

| Option      | Default          | Meaning                                                                                  |
| ----------- | ---------------- | ---------------------------------------------------------------------------------------- |
| `dir`       | `prototypes`     | Where the prototype folders live, from the root. The folder must be named `prototypes`.   |
| `css`       | package default  | The project's stylesheets, loaded after the viewer's. See [Styles](#styles).              |
| `storybook` | `{}`             | `url` of the project's Storybook and an optional `marker` section; `false` turns links off. |
| `viewportSwitcher` | `true`    | Shows the Mobile / Tablet / Desktop switcher. `false` hides it for a single form factor, and every screen draws in its own `viewport`. |
| `title`     | `Prototype Lab`  | The page title.                                                                           |
| `root`      | current folder   | The project root the paths are relative to. Set it when the config sets Vite's `root`.   |
| `react`     | `true`           | Adds `@vitejs/plugin-react`. Pass `false` when the config already adds it.                |
| `tailwind`  | `true`           | Adds `@tailwindcss/vite`. Pass `false` when the config already adds it.                   |
| `player`    | `{}`             | The [tour player](#guided-tours-the-player)'s home page text and file name.               |
| `share`     | `{}`             | The bucket the [Share button](#sharing-a-static-copy) uploads to. `false` keeps uploads out of the viewer. |
| `tabs`      | none             | A module that adds [custom tabs](#custom-panel-tabs) to the right-hand panel.             |
| `watchPackages` | `[]`         | Installed packages, such as a component library, whose changes [reload the page](#reloading-on-changes). |

The plugin works in any Vite config, not only this file — `prototype-lab.config.ts` exists so the
viewer stays out of the project's own app config.

### Reloading on changes

`prototype-lab dev` reloads the page whenever a prototype's files change: its screens,
`prototype.md`, `annotations.json`, and whatever the screens import from the project. So does a
component library linked in from outside `node_modules` (a workspace package, `npm link`), which
Vite watches like the project's own files. The viewer keeps the panels as they were across the
reload.

Vite does not watch `node_modules`, though, and serves the packages there from a copy it bundled
once. Name the component library with `watchPackages: ['@acme/ui']` (or
`--watch-package @acme/ui`), and a change to its files — the library being rebuilt into
`node_modules` — bundles the dependencies again and reloads the page. That restarts the dev server,
so it takes a second or two.

## Styles

The viewer's chrome ships compiled, so it needs nothing from the project. Screens are styled by the
project:

- **With `css`**, the viewer loads those stylesheets after its own. A Tailwind v4 stylesheet finds
  the classes the screens use by scanning the project, the same as for the app. If it defines the
  shadcn/ui colour tokens (`--primary`, `--card`, `--border`, …), the chrome takes them on too. A
  token has to be a whole CSS colour for that: one kept as bare HSL numbers, for `hsl(var(--card))`,
  leaves the chrome on its own colour. The project's utilities and its rules for bare tags do not
  restyle the chrome. It does inherit the font of the page's `body`, and an `!important` rule for
  every element, such as a focus ring, still reaches it.
- **Without it**, screens get Tailwind with the package's shadcn/ui theme. The same theme is
  importable on its own: `@import 'tailwindcss'; @import 'vinta-prototype-lab/theme.css';`.

### The viewer's theme

The viewer's own chrome has a light and a dark look. The page address picks one:

```
http://localhost:6007/?theme=dark#/p/patient-booking/home
```

| `?theme=` | The chrome                                                          |
| --------- | ------------------------------------------------------------------- |
| `light`   | Light. Also what any other value, or no parameter, gives.           |
| `dark`    | Dark.                                                               |
| `system`  | Follows the operating system, and changes with it while it is open. |

It is there for an app that opens the viewer from its own pages and has a theme of its own: the
viewer is on another origin, so the query string is how the preference reaches it. The parameter
stays in the address as the viewer moves between screens and in and out of presenting, and it goes
with `?present` and the others: `?theme=dark&present`. The tour player takes the same parameter.

**The prototype screens are never themed by it.** The theme covers the header, the side panels and
their tabs, custom tabs included, the canvas behind the frames, the toolbars, popovers and toasts.
A screen is the design under review, so it looks the same whichever theme is around it:

- The dark chrome is switched on by a `data-lab-theme="dark"` attribute on the viewer's root, never
  by a `dark` class. A project's `dark:` utilities and its `.dark { … }` tokens stay off.
- Each screen's frame sets the theme's tokens back to the values the project's stylesheet gives
  them, overrides included, so `bg-background` or `text-primary` in a screen is the project's light
  value while the same class in the chrome is dark.

A screen that should be reviewed in dark opts in itself, by wrapping its content in an element with
the project's own `dark` class.

A viewer mounted by hand takes the default as an option, used when the address names no theme:
`mountViewer(sources, { theme: 'system' })`. `mountPlayer` takes the same option.

## A prototype is a folder

```
prototypes/patient-booking/
  prototype.md            the story: the flow, the rules, the open questions
  annotations.json        comments, each pinned to an element by its semantic id
  canvas.json             how the canvas is arranged (written by the viewer; optional)
  screens/
    10-home.tsx           one screen, one file, default-exported
    20-choose-time.tsx
    20-choose-time.no-slots.tsx    another state of the same screen
    30-review.tsx
    40-confirmed.tsx
```

Add the folder and the viewer picks it up — there is no registry to edit.

### Grouping prototypes in folders

Put prototypes in folders to group them. A folder with no `prototype.md`, `annotations.json` or
`screens/` of its own is a group, and groups can hold other groups:

```
prototypes/
  patient-booking/            a prototype, at #/p/patient-booking
  billing/                    a group
    invoice-list/             a prototype, at #/p/billing/invoice-list
    refunds/                  a group inside a group
      partial-refund/         a prototype, at #/p/billing/refunds/partial-refund
```

The prototype picker in the header shows each group under its own heading ("Billing / Refunds"),
and its search matches titles, summaries and folder names. A prototype's folder path is its slug,
so it appears in the prototype's links. Moving a prototype into a group changes its links, and
links already shared stop reaching it. Keep one prototype out of another prototype's folder: the
viewer lists both, and reports the inner one as a problem. A screen that imports by relative path
needs one more `../` for each group folder it moves into.
[example/prototypes/billing](example/prototypes/billing) shows a group with a group inside it.

Copy
[example/prototypes/patient-booking](example/prototypes/patient-booking) to start from a worked
example, or ask your coding agent with the [build-prototype](#the-build-prototype-agent-skill) skill.

## The build-prototype agent skill

[skills/build-prototype](skills/build-prototype/SKILL.md) walks a coding agent through building a
prototype in the right order: ask the designer what it cannot infer, write the doc first, build one
file per screen state, link them, pin the comments, check the arrows on the canvas. Install it either way:

```bash
npx prototype-lab install-skill                         # into .claude/skills
npx prototype-lab install-skill --target .agents/skills # for other agents
npx skills add vintasoftware/vinta-prototype-lab        # with the skills CLI
```

The package ships a second skill, [build-guided-tour](skills/build-guided-tour/SKILL.md), which
writes the [guided tours](#guided-tours-the-player) for a project's prototypes, checks them and
builds the file to send. `install-skill` installs both.

`install-skill` leaves a copy that is already there alone; `--force` replaces it, and `--global`
installs into `~/.claude/skills`. The skill runs only when a person asks for it
(`/build-prototype`); it is not picked up on its own.

## prototype.md

Front matter, then markdown. The viewer shows it in the Doc panel next to the screen.

| Field     | Meaning                                                       |
| --------- | ------------------------------------------------------------- |
| `title`   | Name in the prototype picker. Defaults to the folder name.    |
| `summary` | One line under the title.                                     |
| `entry`   | Screen id the prototype opens on. Defaults to the first one.  |
| `status`  | Free text, e.g. `In review`. Shown as a chip.                 |
| `owner`   | Who to ask. Shown as a chip.                                  |
| `updated` | Free text date. Shown as a chip.                              |
| `version-<id>` | One line per version, in order, e.g. `version-v1: 'V1: Send claims'`. See [Versions](#versions). |

Write the body for the engineer who will build it: the flow step by step, the rules the screens
cannot show (what happens on a second booking, which timezone the times are in), the open questions,
and what is out of scope.

## Screens

One file per screen, default-exporting a React component. The filename carries the rest:

| Filename                     | Screen id     | State      | Sorts at |
| ---------------------------- | ------------- | ---------- | -------- |
| `home.tsx`                   | `home`        | `default`  | last     |
| `10-home.tsx`                | `home`        | `default`  | 10       |
| `20-choose-time.no-slots.tsx`| `choose-time` | `no-slots` | 20       |

States of one screen are grouped under it in the sidebar, so a designer flips between "filled",
"empty" and "error" without leaving the screen. Override anything the filename cannot say:

```tsx
import type { ScreenMeta } from 'vinta-prototype-lab'

export const screen: Partial<ScreenMeta> = { title: 'Choose time', variantLabel: 'No availability', viewport: 'mobile' }
```

`viewport` is `mobile`, `tablet` or `desktop`; it sets the frame the screen opens in, and the viewer's
switcher or device toolbar overrides it while you look.

Build screens out of the project's own components — the prototype should be wrong in the ways the
design is wrong, not in the ways a mock is wrong. A screen may import a real feature module too;
import its stylesheet in the screen file when it has one. Screens are ordinary TSX in the project, so
its own type check and linter cover them.

## Linking screens

```tsx
import { anchor, Hotspot, ScreenLink, useScreenNavigation } from 'vinta-prototype-lab'

// A Button, an input, a link — give it the navigation directly.
const { goToScreen, back } = useScreenNavigation()
<Button onClick={() => goToScreen('choose-time', { variant: 'no-slots' })}>Next week</Button>

// Text or a static row — wrap it. ScreenLink is a button, so its children must not be one.
<ScreenLink to='home'>Back to home</ScreenLink>

// Or cover something that is not a control at all: wrap it, and the hotspot fills the wrapper.
<div className='relative'>
  <ChevronRight />
  <Hotspot to='choose-time' variant='no-slots' label='Next week' />
</div>
```

A hotspot is invisible until **View > Hotspots** reveals it, so a static mock reads as a
static mock and still clicks through.

**A hotspot covers its parent**, which is what keeps it on its target at every viewport — wrap the
thing you are making clickable in a `relative` element and put the hotspot inside it. The `area` prop
(`{ top, left, width, height }` as percentages) is for one case only: a region of something that
scales as a single piece, such as a mock image. Percentages of a flex container drift away from the
content as the frame grows.

## Versions

A prototype can show what ships when. Declare the versions in `prototype.md`, one line each, in
order:

```yaml
version-v1: 'V1: Send claims'
version-v2: 'V2: Resolve denials'
version-later: 'Later: Money in'
```

The header then shows a version picker (default **All**), and the pick goes in the URL (`?v=v1`).
Versions are cumulative: V2 shows V1 plus what V2 adds. Tag what changes between them:

```tsx
export const screen: Partial<ScreenMeta> = { title: 'Claim detail', since: 'v2' } // or until: 'v1'

<Since version='v2'><MoneyFlowCard /></Since>
<Since until='v1'><RecordLetterButton /></Since>

const version = useVersion() // { id, label, isAll, atLeast(id), atMost(id), includes(since, until) }
```

Comments in `annotations.json` take `since` and `until` too. With a version picked, the screen list,
the canvas and the comments show only that version; **All** shows everything, with a chip on what is
not in every version. An unknown id is listed in Problems. Outside the viewer, `useVersion()` acts
as **All**. A prototype with no `version-` lines works as before.

## Comments pinned to the UI

**Write them in the viewer.** Pick a component — click its row, or turn on Inspect and click it on
the screen — then the comment icon on its label, or **Comment on …** in the Comments panel. Editing, resolving and deleting are on
each comment. Everything is written straight to `annotations.json`, in the same shape a person
hand-writes, so comments are reviewed in the pull request with the rest of the change.

**A comment can go on anything, named or not.** If the element carries no `anchor()` id, the
composer offers one — taken from what the element is and what it says — and saving writes
`{...anchor('view-medication')}` into the screen file for you. The comment then points at a name the
screen keeps, rather than at where the element happens to sit. Clear the name field to pin the
comment by position instead.

**Name this element** in the Components panel does the same on its own, for when you want the name
without a comment: to link to the element, or to give the engineer a handle before a review. The
picked component gets the id, the URL moves to it, and nothing is written to `annotations.json`.

This needs the dev server, so it works under `prototype-lab dev`. A copy from `prototype-lab build`
has no server behind it and shows comments without offering to change them. The dev server only
takes writes from the viewer it serves: a request must carry JSON and come from one of the server's
own addresses.

Three things worth knowing:

- **Naming an element edits its screen file**, which reloads the page. The URL carries the screen
  and the picked component, so you land back where you were. Saving a comment doesn't reload:
  the viewer already shows it. Editing `annotations.json` by hand does, and shows the edit.
- **An unsaved comment is kept** while you look elsewhere, and through a reload. The Comments tab
  lists them all, and the browser asks before you leave while there are any. They are kept in the
  browser tab's session storage, so closing the tab drops them.
- **Deleting a comment leaves the `anchor()` in place.** The element keeps its name; only the
  comment goes. Remove the `anchor()` by hand if you want the name gone too.

Hand-writing still works, and is still how you read what is there:

```tsx
<Button {...anchor('book-follow-up')}>Book a visit</Button>
```

```json
{
  "notes": [
    {
      "id": "home-primary-action",
      "screen": "home",
      "target": "book-follow-up",
      "kind": "spec",
      "title": "One filled button per screen",
      "body": "Every other card action is `ghost`, so the next step is unambiguous.",
      "author": "Ana"
    }
  ]
}
```

| Field    | Required | Meaning                                                                          |
| -------- | -------- | -------------------------------------------------------------------------------- |
| `id`     | yes      | Unique in the file. Referring to it in review beats "the pink one".               |
| `target` | yes      | The `anchor()` name. The viewer rings that element and pins a number to it.       |
| `screen` | no       | Screen id. Leave it out for a note that applies wherever the target is rendered.  |
| `kind`   | no       | `spec`, `flow`, `question` or `todo`. Defaults to `spec`; it sets the pin colour. |
| `title`  | yes      | The one line an engineer reads first.                                             |
| `body`   | no       | Markdown. The detail behind it.                                                   |
| `author` | no       | Who wrote it.                                                                     |
| `status` | no       | `open` or `resolved`. Defaults to `open`.                                         |

Ids are the contract. `anchor('book-follow-up')` survives the markup around it changing, which is
what keeps a comment attached to the thing it is about. A comment written in the viewer targets one
of these, because the viewer writes the id for you when the element has none. A note whose target is not on the screen
right now is listed as **Target missing** rather than dropped — that flag is how you find out a
screen moved out from under a comment.

`anchor()` spreads onto any component that forwards DOM props, which every shadcn/ui component
does. For plain text or a component that does not, wrap it: `<Anchor id='task-count'>…</Anchor>`.

## The component tree and inspect mode

The left rail lists the components of the screen on stage, read from the live DOM: every
shadcn/ui component stamps a `data-slot`, so the tree shows the names an engineer will type —
`Card > CardHeader > CardTitle` — with any semantic id beside it as `#book-follow-up`. Nothing has
to be declared for a screen to have a tree. Layout wrappers earn no row; their components move up to
the row above, so the tree stays about components rather than divs.

It works both ways:

- **Click a row** — the component is outlined on the screen and named under it.
- **Turn on Inspect (`i`) and click the screen** — the tree selects what you clicked, scrolling to
  it and opening anything collapsed above it. Clicking the label inside a button picks the button,
  which is the row you meant.

### Linking to one component

Pick a component and its link is in the URL. The copy icon sits in two places — beside the name on
the outline drawn around the component, and on its row in the tree — so you can grab the link from
wherever you are looking. That link is the unit of feedback on a ticket: it reopens the prototype on
the right screen with the right component picked, outlined on the screen and highlighted in the
tree, so "this button" means one button rather than a paragraph of directions.

**Every component can be linked to, whether or not the designer gave it an id.** A link names the
component the most durable way the screen allows:

```
?component=book-follow-up                       a component with a semantic id
?component=follow-up-card/CardContent/Button    the path down from the nearest id above it
?component=/Card~1/CardHeader/CardTitle         the path down from the screen, when no id is above
```

Reading the middle one: *the Button in the CardContent of the component named `follow-up-card`*. The
id pins the top of the path, so everything outside that card can change and the link still lands. A
step carries a number only when its siblings share its name — `Card~1` is the second `Card` — so
inserting a paragraph, a badge, a wrapper, or a whole card above changes nothing. Only inserting a
same-named sibling ahead of a step moves it.

The leading `/` on the third one means "start at the screen", and it is what keeps a name from being
read as an id: a screen may hold both a `<header>` element and a card the designer named `header`.

That is why **naming elements with `anchor()` still pays**: an id ends the path, and a path that
starts at an id is immune to everything outside it. Without one, the path runs to the screen root
and more of the screen can move it.

A link whose component the screen does not have is reported in the Components panel rather than
opening on nothing — the same way a comment whose target is gone reads as **Target missing**. That
is how you find out a screen moved out from under a ticket.

### Storybook links

With the project's Storybook running (the `storybook.url` option, `http://localhost:6006` by
default), each component row carries a book icon that opens the page documenting it. The viewer
reads Storybook's own index, so the links follow the stories as they change. A project without
Storybook sets `storybook: false` (or passes `--no-storybook`), and the rows carry no links.

**A built copy links only to a deployed Storybook.** The people opening it have no Storybook on
their `localhost`, so a copy from `prototype-lab build` looks for one only when `storybook.url` (or
`--storybook`) names an address everyone can reach, such as `https://storybook.example.com`. With the
default, or any `localhost` URL, the rows carry no links and the panel says nothing about it.

**Another project's Storybook may hold the port.** A stranger's index answers a fetch as happily as
yours, so set `storybook.marker` to a root section your Storybook always has — `Design System`, say.
The viewer then checks the index for it, and says so in the Components panel when it is missing.
Point the viewer elsewhere without editing anything:

```
http://localhost:6007/?storybook=http://localhost:6010
```

The URL is remembered for later visits. The panel also names where it looked when nothing answers
at all.

A component with no page of its own falls back to its family — `CardHeader` opens the `Card` story,
which is the page a person wants when they ask about one. Rows for plain elements (`header`, `h1`)
carry no link: a tag is not a component, and a story that happens to share the word is not about it.
The row's tooltip names the page it opens, so a fallback is never silent.

While inspecting, a click picks instead of navigating: inspecting the button that starts a flow must
not start the flow. Comment pins stay clickable. Turn Inspect off and the prototype clicks through
as before.

## The canvas

**Canvas** (`v`) shows every screen state as a frame on one canvas you can pan and zoom. Each screen
is a section with its states side by side, laid out in the flow's columns. Frames are the real
screens at full-page height, sized by the device toolbar, with their comment pins. Picking a frame
opens that state in the viewer.

| Action               | Pointer                                | Keyboard           |
| -------------------- | -------------------------------------- | ------------------ |
| Pan                  | Drag, Space + drag, two-finger scroll  | Arrow keys         |
| Zoom                 | Ctrl/Cmd + wheel, pinch                | `+` / `-`          |
| Fit everything       | Toolbar                                | `Shift+1`          |
| Zoom to picked frame | Toolbar                                | `Shift+2`          |
| Open on the stage    | Double-click, or **Open**              | `Enter`            |
| Make it live         | Double-click with **Live** on          | `L`, `Esc` to stop |

The canvas toolbar also has:

- **Live**: a live frame clicks through on its own, without moving the viewer. One at a time.
- **Viewports**: every state in two sizes side by side, desktop and tablet for example.
- **Ready for dev**: marks the picked state as ready to build.
- **PNG**: saves the picked frame as an image at twice its size.
- **Reset layout**: puts the sections back in the flow's columns.

Under `prototype-lab dev`, drag a section by its name to move it. The layout, the viewports and the
Ready for dev marks are saved to `canvas.json` beside `annotations.json`; a built copy shows them
read-only.

Only the frames in view are drawn, so a prototype with 60 states stays smooth. Media queries read the
browser window, not the frame: use container queries (`@container`, `@md:`) for anything that must
follow the frame's size.

### The arrows

**Arrows** (`a`) draw where each control leads; `f` opens the canvas with them on. They are found at
run time: the viewer renders each screen out of sight, clicks every control, and records where
`goToScreen` and `back` go. There is one arrow per destination, dashed when it goes back, and
controls that call `back()` are listed as `Previous screen`. **Entry** and **Unreachable** mark
screens, and a red card stands in for a screen id no file defines (a typo in `goToScreen()`).

The arrows miss navigation that happens later (a timer, after an `await`) and a `div` with an
`onClick`, since only buttons, links and interactive roles are clicked.

## Dev tools

Turn on Inspect (`i`) and click an element: the **Dev** tab shows how it is built, on the stage or
on the canvas.

- **Element**: component, path, semantic id, Storybook page, and source line with **Open in editor**.
- **Styles as tokens**: colours, spacing, type, radius and shadow, each read back to its utility
  class and token. A value no token produces is flagged **not a token**.
- **Size** in the frame's own pixels.
- **Snippet**: the element's JSX from the screen file, with a copy button.
- **Accessibility**: role, accessible name, WCAG AA contrast, and whether the keyboard reaches it.
- **Measure** (`m`, or hold Alt): distances from the picked element to the one under the pointer.
- **Download PNG**: saves the screen on the stage, or the picked frame on the canvas, at twice its
  size.

A built copy has all of it except Open in editor and the snippet, which need the dev server.

## Custom panel tabs

A project can add its own tabs to the right-hand panel, after Doc, Comments, Problems and Dev. Each
tab's component is given the whole viewer API: what is on stage, and every way to change it.

Point the plugin at a module with `tabs: './prototype-lab.tabs.tsx'`. Its default export is the
list of tabs:

```tsx
// prototype-lab.tabs.tsx
import { definePanelTabs, type PanelTabProps } from 'vinta-prototype-lab'

function Checklist({ api }: PanelTabProps) {
  return (
    <div>
      <p>{api.screen?.title} · {api.notes.length} comments</p>
      <button type='button' onClick={() => api.goToScreen('review')}>Go to review</button>
      <button type='button' onClick={() => api.setViewport('mobile')}>Phone</button>
      <button type='button' onClick={() => api.toggle('canvas')}>Canvas</button>
    </div>
  )
}

export default definePanelTabs([
  // `label` may also be a function of the API, e.g. api => `Checklist (${api.notes.length})`.
  { id: 'checklist', label: 'Checklist', component: Checklist },
])
```

`api` holds the viewer's state (`prototypes`, `prototype`, `versionPrototype`, `screen`,
`screenId`, `variant`, `component`, `componentTree`, `version`, `canGoBack`, `toggles`,
`measuring`, `panelTab`, `viewport`, `deviceFrame`, `zoom`, `presenting`, `notes`,
`selectedNoteId`, `canEdit`, `canUploadShare`) and its actions (`openPrototype`, `goToScreen`, `showScreen`,
`selectVariant`, `back`, `restart`, `pickVersion`, `pickComponent`, `toggle`, `setToggle`,
`openFlow`, `toggleMeasure`, `openTab`, `selectNote`, `composeComment`, `setViewport`,
`setDeviceFrame`, `setZoom`, `present`, `stopPresenting`, `showToast`, `saveAnnotation`,
`deleteAnnotation`, `nameComponent`, `saveCanvas`, `downloadPng`, `downloadShare`, `uploadShare`,
`screenElement`). The `PrototypeLabApi` type
documents each one. The actions are the same handlers the viewer's own buttons and keys call, and
they keep their identity for the viewer's life, so they are safe in an effect's dependencies; the
state is a new object on every change. What the viewer offers only under the dev server (writing
comments, names and the canvas) or with a bucket set up (uploading a share) the API refuses in the
same places, with an error that says why.

A tab whose id is taken, by a built-in tab or an earlier custom one, is left out and listed in the
Problems tab. A tab that throws shows a notice in its place and leaves the rest of the viewer
working. The tour player has no side panel, so it leaves custom tabs out. `mountViewer` and
`PrototypeLabApp` take the same list as a `tabs` option, for a viewer mounted by hand. The example
in this repository has one: [`example/prototype-lab.tabs.tsx`](example/prototype-lab.tabs.tsx).

## Guided tours (the player)

A tour plays a fixed path through the screens for someone who will not click around, such as a
client: a cursor clicks through, and a panel beside the screen says what each step is for.
`prototype-lab player` builds the tours into one HTML file that opens offline with a double-click:

```bash
npx prototype-lab player     # writes prototype-lab-player/tours.html
```

Once the file exists, the viewer's header shows a **Tours** button that opens it, under `dev` and in
a `build` copy. To write it elsewhere, set `player.outDir` rather than `--out-dir`, or the viewer will
not find it.

A tour is a JSON file in `tours/` inside the prototype it starts in (or in `prototypes/tours/` when
it crosses prototypes):

```json
{
  "id": "book-a-follow-up",
  "title": "Booking a follow-up",
  "summary": "One line for the card on the home page.",
  "order": 1,
  "steps": [
    {
      "screen": "home",
      "anchor": "follow-up-card",
      "title": "The follow-up is waiting",
      "caption": "One or two sentences for the client, not for an engineer.",
      "fixes": "Patients forgetting to book the follow-up",
      "click": "book-follow-up"
    }
  ]
}
```

A step can also take `prototype` (a slug, for tours that cross prototypes) and `variant` (defaults to
`default`). `click` must open the next step's screen. See
[example/prototypes/patient-booking/tours](example/prototypes/patient-booking/tours).

In the player, Space plays or pauses, the arrow keys move between steps and `Esc` goes home;
`#/tour/<id>/<step>` links to a step. Open the file with `#/check` to check that every step and
click still works.

The home page's words come from the `player` option: `client`, `eyebrow`, `headline`, `accent`,
`intro` and `footer`, plus `fileName` and `outDir` for where the file goes.

```ts
prototypeLab({ player: { client: 'Acme Health', fileName: 'acme-tours.html' } })
```

## Sharing a static copy

**Share** in the header turns what is on show into one static HTML page that anyone can open without
running Prototype Lab: the screen on the stage (or, with the canvas open, every frame of the canvas
with its arrows), the comment pins and the comment list, the prototype's documentation, and the
picked component outlined when one is picked. A canvas page pans and zooms like the canvas. The
page's header has a **Comments** toggle, which hides the pins and the comment list, and a
**Sidebar** toggle, which hides the documentation and comments panel. **Open in Prototype Lab**
links to the view on the dev server it was shared from (a `localhost` address), so a teammate who
runs the project can open it live.

- **Download HTML** saves the page as one file, to send by hand. It works without any setup, in a
  `build` copy too.
- **Upload and get a link** sends the page to the team's S3-compatible bucket and answers with a
  public link. The link unfurls in Slack, ClickUp, Asana and the like with a title, a description and
  a 1200 × 630 preview image, from the page's Open Graph tags.

Anyone with the link can open the page, so share prototypes with made-up data only, never real
patient or customer records. Each share goes to a folder with a random, unguessable name, and the
page asks search engines not to index it.

### Setting up the bucket

The upload goes through the dev server, which signs it with the keys on each person's machine; the
keys never reach the page. Give everyone on the team a key pair limited to `s3:PutObject` on the
shares prefix, and put it in `.env.local` beside the config (check that git ignores it):

```sh
# .env.local
PROTOTYPE_LAB_S3_BUCKET=acme-prototype-shares
PROTOTYPE_LAB_S3_ACCESS_KEY_ID=AKIA…
PROTOTYPE_LAB_S3_SECRET_ACCESS_KEY=…
```

Restart `prototype-lab dev` after changing it. Without these, Share offers the download only and says
what is missing. The standard `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` and
`AWS_REGION` work too.

The bucket's name and the rest can also go in the config, which is committed; the keys cannot. The
environment wins where both are set.

| Option           | Variable                            | Default            | Meaning                                                                |
| ---------------- | ----------------------------------- | ------------------ | ---------------------------------------------------------------------- |
| `bucket`         | `PROTOTYPE_LAB_S3_BUCKET`           | —                  | The bucket.                                                            |
| `region`         | `PROTOTYPE_LAB_S3_REGION`           | `us-east-1`        | Its region. Cloudflare R2 takes `auto`.                                |
| `endpoint`       | `PROTOTYPE_LAB_S3_ENDPOINT`         | AWS                | An S3-compatible service's address, e.g. `https://<account>.r2.cloudflarestorage.com`. |
| `publicUrl`      | `PROTOTYPE_LAB_S3_PUBLIC_URL`       | the bucket's own   | Where the public reads shares: a CDN, or an R2 public domain.          |
| `prefix`         | `PROTOTYPE_LAB_S3_PREFIX`           | `prototype-lab`    | The folder in the bucket shares go in.                                 |
| `forcePathStyle` | `PROTOTYPE_LAB_S3_FORCE_PATH_STYLE` | on with `endpoint` | `https://host/bucket/key` rather than `https://bucket.host/key`.       |
| `acl`            | `PROTOTYPE_LAB_S3_ACL`              | none               | A canned ACL for each object, such as `public-read`.                   |

```ts
prototypeLab({ share: { bucket: 'acme-prototype-shares', region: 'sa-east-1' } })
```

The pages have to be readable by the public. On AWS, either turn off "Block public access" for the
bucket and add a policy that allows `s3:GetObject` on `arn:aws:s3:::<bucket>/prototype-lab/*` only,
or serve the prefix through CloudFront and set `publicUrl`. Keep the bucket for shares alone, so
nothing else in it becomes public. Ask your project lead before making a bucket public on a project
with compliance requirements.

What a static copy cannot carry: anything that needs the dev server (writing comments, naming
elements), live clicks between screens, and images or fonts from another origin that refuses to be
read. Images and fonts served by the dev server are embedded in the page.

## Using the viewer

- **Doc / Comments / Problems** panels on the right. Problems lists everything wrong with the
  folder — a missing default export, a note pointing at a screen that does not exist, an entry
  screen that is not there. The viewer never fails to start over a broken prototype.
- **Either side closes.** The icon beside the title closes the screens rail; the one at the far
  right closes the doc panel. With both shut, the screen or the canvas has the window to
  itself, which is what you want when presenting or reading a wide desktop screen. The browser
  remembers which panels are open and the right-hand panel's tab, so a reload opens them the same way.
- **Deep links.** The URL carries the screen: `#/p/patient-booking/choose-time/no-slots`, and the
  picked component with it. Paste it into a ticket. In-prototype **Back** is the flow's own back, so
  the URL is replaced rather than pushed.
- **View menu.** Canvas, Comments, Hotspots and Full-screen, each with its key. The info button
  beside Hotspots says what they are. Turning Comments on opens the Comments tab too.
- **Device toolbar.** Under **Custom size**, beside Mobile / Tablet / Desktop: device presets, width and
  height, rotate, and zoom. The browser remembers the choice, and the button is tinted while one is set.
- **Resizing the frame.** Drag its edges, or use the arrow keys on a focused handle. A double click
  resets it. `@media` queries still follow the browser window, not the frame.
- **Presenting.** `p`, **View > Full-screen**, or `?present` in the URL shows only the screen, at the
  size chosen in the viewer, scaled down if the window is smaller. `?present=fill` fills the window
  instead: start the server with `--host` and open that on a phone or tablet. `Esc` exits.
- **On a phone.** In a window narrower than 768 px the header is two rows of icons around the logo,
  and the prototype and version pickers are links over the stage. A screen opens at the phone size
  whatever viewport it declares, with Custom size in place of the size switcher. A side panel covers
  the viewer (one at a time, with a close button, and both shut to begin with), and View, Custom
  size, Share and the pickers open as sheets from the bottom edge.
- **Light, dark or system.** `?theme=dark` in the URL draws the viewer dark, `?theme=system` follows
  the operating system as it changes, and `?theme=light`, or no parameter, is the light viewer. See
  [The viewer's theme](#the-viewers-theme).
- **Embedding.** `?embed` in the URL leaves the Vinta logo and the "Prototype Lab" name out of the
  header, so an app can show the viewer in an iframe as part of itself. Everything else works as
  before, and it goes with the other parameters: `?embed&theme=dark`. The tour player takes it too,
  and the header's **Tours** link passes `?embed` and `?theme=` on.
- **Keys.** `c` toggles comments, `h` toggles hotspots, `i` toggles inspect mode, `v` toggles the
  canvas, `a` its arrows, `f` opens it with the arrows on, `m` turns measuring on, `[` and `]` close
  the panels either side, `p` starts presenting, `Esc` clears the open note and the picked
  component, or stops presenting. The canvas has its own keys, listed under
  [The canvas](#the-canvas).

## What this is not

Prototypes are synthetic — no real personal or health data, no network, no API clients, no auth.
Nothing here ships to a product. When a prototype is agreed, the engineer builds the real screen in
the app; the prototype folder stays as the record of what was agreed.

## Developing this package

```bash
pnpm install
pnpm dev          # the viewer over example/prototypes, from source (http://localhost:6007)
pnpm test         # unit tests
pnpm validate     # Biome, TypeScript, tests, build, publint
node scripts/smoke-test.mjs   # installs the packed package into a throwaway project and runs the CLI
```

| Path                  | What lives there                                                              |
| --------------------- | ----------------------------------------------------------------------------- |
| `src/lib`             | Reading a folder: front matter, screen filenames, annotations, markdown. The flow graph and the probe that reads links out of a screen. |
| `src/components`      | What a prototype screen imports: `anchor`, `ScreenLink`, `Hotspot`, the frame; the thumbnail the map draws. |
| `src/hooks`           | Session state, inspect mode, the flow links, and the measuring the overlays need. |
| `src/viewer`          | The viewer's own chrome, the canvas included, and `mountViewer`.                |
| `src/ui`              | The shadcn/ui components the chrome is built from, vendored.                  |
| `src/dev`             | The dev-server plugins: stamping where each element was written, and writing comments and names back. |
| `src/node`            | The Vite plugin, the CLI, and the skill installer.                            |
| `skills/`             | The agent skills the package ships.                                           |
| `example/prototypes/` | The worked example `pnpm dev` shows.                                          |
| `test/consumer/`      | The fixture the smoke test builds from the packed package.                    |

### Releasing

Versions follow [semver](https://semver.org/), and a GitHub release publishes one to npm.

1. Bump `version` in `package.json` on `main` (e.g. `0.2.0`, or `0.2.0-rc.1` for a prerelease) and
   add its entry to [CHANGELOG.md](CHANGELOG.md).
2. Create a GitHub release whose tag is that version with a `v` prefix — `v0.2.0` — targeting `main`.
   Mark it **pre-release** for a prerelease version.
3. The [publish workflow](.github/workflows/publish.yml) runs CI again, checks that the tag is valid
   semver, matches `package.json`, and points at a commit on `main`, then publishes through npm
   trusted publishing (OIDC, no token) from the `npm` environment. A stable version goes out as
   `latest`; a prerelease under its id (`rc`, `beta`, …).

## License

[MIT](LICENSE)
