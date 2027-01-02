# Train Simulator Bangladesh 🚆

3D train-driving game across Bangladesh — Dhaka→Chattogram/Sylhet/Khulna/Rajshahi,
Chattogram→Cox's Bazar and Dhaka Metro. Throttle/brake/horn, signals, platform
stops with boarding, cameras (cab/chase/orbit/passenger), day/night/weather,
earn taka, unlock trains and upgrades, missions and a career dashboard.

## v13 — exact Space build

Chase camera fixed (behind the tail, looking forward, drag pans naturally),
realistic diesel/horn/track/brake/door/guard-whistle audio with Bengali
station announcements and desi ambience (birds, rickshaw bells, crowd),
plus bazaar stalls, tea-stall sign, lungi/gamcha/hijab/tupi people,
mosque + temple silhouettes and paddy scarecrows.

This site is **not** a separate rebuild. It ships the exact client bundle of
the Train Simulator Bangladesh Space (`assets/index-*.js` / `.css` /
`logo-*.png`, byte for byte), so the train, city, track, HUD, ☰ MENU button
and pause menu (Resume / Main Menu / Routes / Trains / Restart) are identical
to the Space. The menu shows **v13** (sharper graphics: detailed paddy fields, river
water, lighting/shadows, and rebuilt bridges with proper truss, piers,
abutments and approach embankments), and a "v13 · exact Space build" marker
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
  pill. Hidden admin (long-press menu logo 2s, or tap **v13** 7 times) and
  the player heartbeat are already inside the Space bundle.

Installable PWA: open once online, then plays fully offline including 3D.

Deploy: `python3 ~/workspace/train-deploy/deploy.py` (Vercel), then push text
files to GitHub with the `~/workspace/train-deploy/paths.bin` manifest.

The 454,429-byte bundle (`index-v4ta7s9j.js`, sha256
`715a479184f56a306b25eeb1b84186cfaf85106e1d8118875c7ea9537d060f3f`) exceeds
the ~90 KB upload-argument limit, so it ships split as
`assets/bundle.1.txt` … `bundle.6.txt` (each <85 KB); `space-shim.js`
fetches them in order, joins the raw bytes and runs the exact bundle from
a Blob URL. `deploy.py` verifies the reconstruction hash before uploading.
The original bundle is kept at
`~/workspace/train-deploy/space-bundle-index-v4ta7s9j.js.original`
(outside the deploy tree). PNG logo/icons are Vercel-only (the GitHub push
route is text-only); on GitHub Pages the logo falls back to
`assets/logo.svg` and the service worker treats PNGs as optional, so the
game still installs and plays offline there.
