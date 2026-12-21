# Stand Signal Lab

A JoJo-inspired collection of 13 interactive experiments for CSE 219 Signals
and Linear Systems. Explore convolution, Fourier series, Fourier transforms,
audio filtering, image denoising, edge emphasis, and frequency-based image
compression.

## Experiments

- **Convolution:** overlap visualizer and audio system / impulse-response lab
- **Fourier series:** vibrating string, heat diffusion, coefficient builder,
  1D epicycles, and 2D epicycle drawing
- **Fourier transform:** series-to-transform bridge, frequency scissors, noise
  cancellation, image denoising, edge finder, and image compression

The audio labs include generated sounds, local audio upload, and microphone
recording. Image experiments include built-in generated scenes and local image
upload. Processing runs in the browser; uploaded media is not sent to a server.

## GitHub Pages and Jekyll

This site uses GitHub Pages' supported **Midnight** Jekyll theme, configured
in [`_config.yml`](./_config.yml). The interactive pages keep their custom
HTML and styling so the theme configuration does not alter the lab
visualizations.

For branch-based publishing, configure GitHub Pages to publish from the
repository's `main` branch. To preview the static page locally without
installing Jekyll:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Project files

- `index.html` — searchable, filterable experiment gallery
- `computing-convolution.html` — interactive convolution visualization
- `labs.html` and `labs.js` — the other 12 interactive labs
- `styles.css` — responsive JoJo-inspired theme and layout
- `script.js` — convolution calculations, plots, and controls
- `gallery.js` — gallery search and category filters
- `assets/` — the image references used on the page
- `_config.yml` — Jekyll site metadata and GitHub Pages theme
