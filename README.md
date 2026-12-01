# alc-layouts

[繁體中文](README.zh-TW.md)

Ten layouts for the [alc](https://github.com/treeleaves30760/all-code) remote
page. A **layout** sets up the whole page: the theme, where each widget goes,
the background and the terminal's font. The **mods** it names draw what goes
inside: a skin that restyles the page, plus the widgets, windows and games
that come with the look. Each layout is a different take on the same page,
and Studio → Layouts → **Default** always brings back the plain one.

## The layouts

**[Open the offline layout field guide](gallery/index.html).** Download or clone the
whole repository, then double-click `gallery/index.html` locally (GitHub shows
the source). Switch between desktop, session list and mobile stills, or compare
two layouts at the same scale. Each card links to its full-size preview, layout
manifest, bundled mod guides and local setup instructions. No server, install,
network access or live sessions are needed to browse; the guide never runs mods.

| | |
|---|---|
| ![Retro 98](previews/retro98.jpg) **Retro 98** - a late-90s desktop: teal wallpaper, bevelled windows, a taskbar with a launcher, and Bug sweeper, a hidden-cell puzzle in a window. | ![Mainframe](previews/mainframe.jpg) **Mainframe** - a green phosphor console in capitals and double-ruled frames, with a power-on self-test, a system monitor and the Game of Life ticking behind it. |
| ![Broadsheet](previews/broadsheet.jpg) **Broadsheet** - a morning newspaper whose masthead writes the day's headline from your sessions, with a usage ticker tape. | ![Synthwave](previews/synthwave.jpg) **Synthwave** - neon outlines over a sunset and a rolling grid, and a cassette deck whose reels turn while the agent works. |
| ![Blueprint](previews/blueprint.jpg) **Blueprint** - an engineering drawing: cyan linework on a measuring grid, dimension lines over the panels and a title block under the terminal. | ![Pixel Quest](previews/pixel-quest.jpg) **Pixel Quest** - an 8-bit adventure: each session a party member with a pixel portrait and a level, and to-dos as quests that earn XP. |
| ![Sumi](previews/sumi.jpg) **Sumi** - ink on warm paper: wide margins, one vermilion seal, a slowly spreading ink wash and an ensō that breathes beside today's focus count. | ![Starbridge](previews/starbridge.jpg) **Starbridge** - a starship console: chamfered panels, amber alerts, a radar with every session as a blip and a telemetry strip over the terminal. |
| ![Brutal](previews/brutal.jpg) **Brutal** - neo-brutalist: huge black type, hard shadows, one loud yellow, and a split-flap board of every session. | ![Fishtank](previews/fishtank.jpg) **Fishtank** - a pastel aquarium where every session is a fish you can feed, with your quota shown as the tide. |

Each layout also has a picture of the session list (`previews/<id>-list.jpg`)
and one on a phone (`previews/<id>-phone.jpg`).

## Install

You need alc 2.9.0 or newer: layouts and `--enable-mods` first shipped in it.

```sh
alc remote web install treeleaves30760/alc-layouts   # every mod arrives off
alc remote web layout list                           # what came in
alc remote web layout apply retro98 --enable-mods    # after reading its mods
```

If you already have this repository on disk, run `alc remote web install .`
from its root instead of installing from GitHub. The field guide's “Use locally”
section on each card gives the apply command for that layout.

Or, on the page: Studio → Layouts → **New layout** → **GitHub**, enter
`treeleaves30760/alc-layouts`, then press **Apply** on a layout's card.

To go back, use Studio → Layouts → **Default**, `Layout: Default` in the
command palette, or `alc remote web layout reset`. This turns off the mods
the layout turned on and restores your own theme, accent, density and
terminal font.

## Safety

A mod is a script that runs inside the page with the page's access. On an
operator link that access includes typing into your sessions, so read a mod
before you turn it on. Installing from here turns nothing on. Applying a layout lists the mods
that would be turned on and where each came from, and applies nothing until
you agree (`--enable-mods` on the command line).

What every mod here keeps to:

- **Network:** no requests except `alc.api(...)` reads of the page's own
  JSON. No `fetch`, `eval`, `new Function` or WebSocket; `scripts/check.mjs`
  looks for them.
- **Data:** nothing leaves the page. A mod's state stays on the hub
  (`mod.save`) or in the browser (`mod.local`).
- **Motion:** a single still frame under *reduce motion*, and timers pause
  while the tab is hidden.
- **Art:** all original, drawn with CSS, inline SVG and canvas. No fonts or
  images come from anywhere else; type uses the fonts already on your system.

## Write your own

Run `alc remote web path` to find your page folder. Its `AGENTS.md` describes
the mod API, the style hooks a skin can rely on, and the `layouts/<id>.json`
format. You can hand that file to your agent. Use `layouts/retro98.json` and
`mods/retro98-skin/` here as a worked example:

- every rule of a skin sits under `body[data-layout="<id>"]`;
- keyframe names start with the layout id;
- broad rules use `:where(...)`, so they don't outweigh the page's own
  states.

Before sending a layout here, run:

```sh
node scripts/gallery.mjs          # regenerate the field guide's cards from layouts/ and themes/
node scripts/check.mjs            # ids, scoping, file sizes, banned calls, previews, stale cards
node scripts/shots.mjs --url '<page link with #k=>' --alc alc --layouts <id>
```

To test **only the field guide** with an existing Playwright + Chromium install,
run `node scripts/gallery-smoke.mjs`. It opens the local file in a fresh offline
browser context and does not start alc or regenerate screenshots.

`shots.mjs` needs Playwright (`npx -y -p playwright node scripts/shots.mjs ...`)
and a hub with this folder installed. It applies the layout, takes the three
previews and refuses to save a picture whose text names your machine. The
usage API gets made-up numbers, so your real usage never appears in a picture.

## License

MIT. See [LICENSE](LICENSE).
