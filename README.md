# Train Simulator Bangladesh 🚆

3D train-driving game across Bangladesh — Dhaka→Chattogram/Sylhet/Khulna/Rajshahi,
Chattogram→Cox's Bazar and Dhaka Metro. Throttle/brake/horn, signals, platform
stops with boarding, cameras (cab/chase/orbit/passenger), day/night/weather,
earn taka, unlock trains and upgrades, missions and a career dashboard.
Every route looks different and changes along the journey (city, industrial
belt, hills, port cranes, haor wetlands, tea gardens, Padma/Jamuna bridges,
mango orchards, Sundarbans mangrove, sea coast, elevated metro viaduct),
with detailed trackwork: profiled rails, fasteners, fishplates, cess,
drainage, cable troughs, fencing, mileposts, signal gantries, crossovers
and level crossings.

Plain HTML/CSS/JS + Three.js (CDN). Installable PWA: open once online, then
plays fully offline including 3D. Save in localStorage with backup recovery.

Deploy: `python3 ~/workspace/train-deploy/deploy.py` (Vercel), then push text
files to GitHub with `~/workspace/train-deploy/paths.bin` manifest.
