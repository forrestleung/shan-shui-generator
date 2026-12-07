# Procedural Shan Shui Landscape Generator

Infinite, procedurally generated [shan shui](https://en.wikipedia.org/wiki/Shan_shui) ink landscapes in the browser, drawn as SVG. Mountains are Perlin noise layered over cosine curves and inked with jittered brush strokes; trees, buildings, boats and other details are placed by probability.

This is a fork of [{Shan, Shui}\*](https://github.com/LingDong-/shan-shui-inf) by Lingdong Huang. It adds new sprites, retunes where things are placed, and exports seamless looping strips made for a scrolling website footer.

![Generated landscape on rice paper](/screenshots/preview.webp?raw=true "")

## What's New

- Seamless loop export: Downloads a strip exactly 6× as wide as it is tall whose left and right edges join with no seam, at full resolution, so it can tile as a scrolling background. It always includes what's in view and never cuts off a summit.
- New sprites: Waterfalls, stone steps, gates, caves, mist, a horizon line, moons, birds, ducks, reeds, lotus, and islands with willows, plum blossom, bamboo and pines.
- Placement rules: Mountains form ranges again, with a mountain every 60px of depth, whereas islands appear on open water where no mountain stands at their depth.
- Color Selection: Three backgrounds colors (Rice paper, Mist, White) and three line colors (Ink, Umber, Indigo) to choose from.
- Shareable scenes: The seed and colors live in the URL, e.g. `?seed=42&bg=mist&ink=indigo`.

## Use It

![The generator page: controls, the landscape panel and the sprite gallery](/screenshots/generator.webp?raw=true "")

Serve the folder and open the page:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000.

- **New scene**/**Restart** to generate a new seed or replay the current one
- **← →** to pan; **Drift** scrolls on its own
- **PNG** downloads the current view; **Seamless loop** downloads the tiling strip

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
- `shan-shui.js`: the generator, which controls the random numbers, noise, sprites, mountain planner, and chunk renderer.

## Credits

Original generator © 2018 [Lingdong Huang](https://github.com/LingDong-), MIT License.
Changes in this fork are released under the same license; see [LICENSE](LICENSE).
