# Ube conquest
`docs/` is the whole website: `index.html` (layout and form), `main.js` (player, stops, saving), `map.js` / `states.js` / `places.js` (India map and towns), `film.js` (timeline and cameras), `world.js` (scenery and café), `people.js` (your avatars), `cast.js` (vehicles), `score.js` (soundtrack).

- Change the avatars: `LOOKS` at the top of `docs/people.js`.
- Run it: `python3 -m http.server 8123 --directory docs`, then open http://localhost:8123
- Export an MP4: `tools/export.cjs` writes the frames and soundtrack, ffmpeg joins them.

## GitHub Pages
In the repo: Settings, Pages, Deploy from a branch, `main`, `/docs`.

Stops are saved in `docs/data/conquests.json` and `docs/photos/`. To add one, open the site, press Owner at the bottom, and paste a fine-grained token with Contents read and write on this repo only. Everything in the repo, old photos in its history included, is as public as the repo.
