# Train Simulator Bangladesh 🚆

3D train-driving game across Bangladesh — Dhaka→Chattogram/Sylhet/Khulna/Rajshahi,
Chattogram→Cox's Bazar and Dhaka Metro. Throttle/brake/horn, signals, platform
stops with boarding, cameras (cab/chase/orbit/passenger), day/night/weather,
earn taka, unlock trains and upgrades, missions and a career dashboard.

## v14 — exact Space build

Rickshaws/CNGs wait on the road beside stations (never on the platform),
all traffic stays on the asphalt lanes, the ground under the Dhaka Metro
viaduct is fully filled (paved median, footpaths, cross streets, roads,
buildings, pier shadows), and the sound system is rebuilt glitch-free:
seamless noise loops, smooth diesel/electric hum, soft rail-joint
clickety-clack, warm horn, brake/door air, Bengali announcements, no
stacking or droning loops (pause silences audio).

This site is **not** a separate rebuild. It ships the exact client bundle of
the Train Simulator Bangladesh Space (`assets/index-*.js` / `.css` /
`logo-*.png`, byte for byte), so the train, city, track, HUD, ☰ MENU button
and pause menu (Resume / Main Menu / Routes / Trains / Restart) are identical
to the Space. The menu shows **v14**, and a "v14 · exact Space build" marker
appears briefly on load.

The only website-specific file is `js/space-shim.js`:

- It intercepts the Space server-action calls (`POST ./actions`:
  `getState`, `saveProfile`, `recordTrip`, `resetSave`) and answers them
  from `localStorage` — no backend needed, works offline.
- It migrates the old website save (`train-simulator-bd-save-v1`) into the
  Space profile (`tsb-profile`): taka, owned/selected train, route,
  upgrades, missions, stats and driver name carry over. The old keys are
  kept and kept in sync on every save, so progress is preserved either way.
- It registers the service worker and shows the install prompt / offline
  pill. Hidden admin (long-press menu logo 2s, or tap **v14** 7 times) and
  the player heartbeat are already inside the Space bundle.

Installable PWA: open once online, then plays fully offline including 3D.

Deploy: `python3 ~/workspace/train-deploy/deploy.py` (Vercel), then push text
files to GitHub with the `~/workspace/train-deploy/paths.bin` manifest.

The 456,537-byte bundle (`index-nr9af794.js`, sha256
`eceaf9077672935625bf131a33ba8a4f5bc6e4334649986aeb46cbdfa4d3067e`) exceeds
the ~90 KB upload-argument limit, so it ships split as
`assets/bundle.1.txt` … `bundle.6.txt` (each <85 KB); `space-shim.js`
fetches them in order, joins the raw bytes and runs the exact bundle from
a Blob URL. `deploy.py` verifies the reconstruction hash before uploading.
The original bundle is kept at
`~/workspace/train-deploy/space-bundle-index-nr9af794.js.original`
(outside the deploy tree). PNG logo/icons are Vercel-only (the GitHub push
route is text-only); on GitHub Pages the logo falls back to
`assets/logo.svg` and the service worker treats PNGs as optional, so the
game still installs and plays offline there.
