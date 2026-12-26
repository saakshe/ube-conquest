# Ube conquest
`docs/` is the whole website. The home page is a map of every Cafe Coffee Day; conquered ones and the land nearest to them are purple. A conquered pin opens a pop-up with its details and film.

`index.html` (layout and form), `main.js` (pins, pages, saving), `map.js` (the map), `store.js` (reads and saves conquests), `data/cafes.json` (outlets: id, latitude, longitude, city, address), `film.js`, `world.js`, `people.js` (your avatars), `cast.js`, `score.js` (the film).

- The game-style map draws highways, rivers and lakes from Natural Earth (`data/land.json`). Zoomed in, it uses CARTO's dark OpenStreetMap streets, which are free for non-commercial sites.
- Outlets come from Overture Maps (December 2026 release), keeping only the most certain matches. Some may have closed and some may be missing: edit `docs/data/cafes.json`.
- Change the avatars: `LOOKS` at the top of `docs/people.js`.
- Run it: `python3 -m http.server 8123 --directory docs`, then open http://localhost:8123
- Export an MP4: `tools/export.cjs` writes the frames and soundtrack, ffmpeg joins them.

## GitHub Pages
In the repo: Settings, Pages, Deploy from a branch, `main`, `/docs`.

Stops are saved in `docs/data/conquests.json` and `docs/photos/`. To add one, open the site, press Add a conquest, and paste a fine-grained token with Contents read and write on this repo only. Everything in the repo, old photos in its history included, is as public as the repo.
