# House walkthrough (3D)

A first-person, free-roam 3D model of a three-storey house and its fenced plot,
built by hand from the permit drawings (floor plans, sections and elevations).

- `index.html` – page, HUD and controls (Hebrew UI)
- `js/house.js` – the building: slabs, walls, openings, stairs, roof
- `js/site.js` – plot, fences, pergolas, carport, garden, surroundings
- `js/furniture.js`, `js/kit.js` – furniture and props
- `js/materials.js` – procedural textures (no image files)
- `js/player.js` – walking, collisions, stairs
- `js/main.js` – renderer, lighting, time of day, doors, minimap, input

Run it with any static file server, for example `python3 -m http.server` inside
this folder, and open the page. three.js is loaded from a CDN.
