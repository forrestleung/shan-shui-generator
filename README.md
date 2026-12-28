# Shan Shui Website Background Generator

Infinite, procedurally generated [shan shui](https://en.wikipedia.org/wiki/Shan_shui) ink landscapes in the browser, drawn as SVG. Mountains are Perlin noise layered over cosine curves and inked with jittered brush strokes; trees, buildings, boats and other details are placed by probability. A drifting sky drawn the same way goes above them, and the two download together as a background for a website.

This is a fork of [{Shan, Shui}\*](https://github.com/LingDong-/shan-shui-inf) by Lingdong Huang. It adds new sprites and a sky, retunes where things are placed, and exports website backgrounds and seamless looping strips.

![Generated landscape on rice paper](/screenshots/preview.webp?raw=true "")

## What's New

- Website background: The landscape along the bottom, a sky along the top, and room for your page between them. Downloads as one file of code to paste into a site, or as a 2560 × 1440 picture.
- Sky: Clouds, rain, snow, a sun, a moon with phases, stars, meteors, planes, geese and hot air balloons. Their sizes follow the landscape's height, and mountains cover the clouds behind them.
- Seamless loop export: Downloads a strip exactly 6× as wide as it is tall whose left and right edges join with no seam, at full resolution, so it can tile as a scrolling background. It always includes what's in view and never cuts off a summit.
- New sprites: Waterfalls, stone steps, gates, caves, mist, a horizon line, moons, birds, ducks, reeds, lotus, and islands with willows, plum blossom, bamboo and pines.
- Placement rules: Mountains form ranges again, with a mountain every 60px of depth, whereas islands appear on open water where no mountain stands at their depth.
- Color Selection: Three backgrounds colors (Rice paper, Mist, White) and three line colors (Ink, Umber, Indigo) to choose from.
- Shareable scenes: The seed and colors live in the URL, e.g. `?seed=42&bg=mist&ink=indigo` or `?seed=42&view=background&sky=rain`.

## Use It

![The generator page: controls, the landscape panel and the sprite gallery](/screenshots/generator.webp?raw=true "")

Serve the folder and open the page:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000.

- **New scene**/**Restart** to generate a new seed or replay the current one
- **Website background**/**Landscape strip** switches between the two things you can make
- **Sky** picks the weather, **Height** sets how much of the window the landscape fills, and **Strength** fades it all so that text stays readable
- **← →** to pan the strip; **Drift** scrolls on its own
- **PNG** downloads a picture; **Website code** downloads the background; **Seamless loop** downloads the tiling strip, without the moon, birds or mist if you switch them off

## Using a Website Background

Open the downloaded file to see it, then copy the marked part into the `<body>` of your page. The pictures and code are inside it, so there is nothing else to upload. It stays fixed behind the page, so the page's own sections need see-through backgrounds. It stands still for visitors who have asked for reduced motion.

**Live weather** makes the sky follow the weather where each visitor is. Every visitor's browser then contacts [GeoJS](https://www.geojs.io/), for a rough location from their IP address, and [Open-Meteo](https://open-meteo.com/), for the weather there. It is off unless you choose it. Open-Meteo is free for non-commercial use and asks for credit (CC BY 4.0).

The sky also works without the landscape: see the top of `sky.js`.

## Using a Scene as a Website Footer

The looping scene has a ratio of 6:1, creating a seamless cycle. To see an example of how this can be used, visit my [personal website](https://forrestleung.com/).

```css
footer {
  --h: 200px;
  height: var(--h);
  background: url("shan-shui-loop.png") 0 100% / auto var(--h) repeat-x;
  animation: drift 160s linear infinite;
}
@keyframes drift { to { background-position: calc(var(--h) * -6) 100%; } }
@media (prefers-reduced-motion: reduce) { footer { animation: none; } }
```

## Files

- `index.html`: the page, which includes controls, colors, exports, and sprite gallery.
- `sky.js`: the sky, which works alone and is copied into the website code.
- `shan-shui.js`: the generator, which controls the random numbers, noise, sprites, mountain planner, and chunk renderer.

## Credits

Original generator © 2018 [Lingdong Huang](https://github.com/LingDong-), MIT License.
Changes in this fork are released under the same license; see [LICENSE](LICENSE).
