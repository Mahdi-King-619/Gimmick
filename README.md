# Stand Convolution Lab

A JoJo-inspired interactive visualization of convolution for CSE 219 Signals
and Linear Systems. Choose two signals, adjust their parameters, then animate
the reflection, shift, product, and integral that build the convolution.

## GitHub Pages and Jekyll

This site uses GitHub Pages' supported **Midnight** Jekyll theme, configured
in [`_config.yml`](./_config.yml). The interactive landing page keeps its
custom HTML and styling so the theme configuration does not alter the
visualization.

For branch-based publishing, configure GitHub Pages to publish from the
repository's `main` branch. To preview the static page locally without
installing Jekyll:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Project files

- `index.html` — page structure and interface copy
- `styles.css` — responsive JoJo-inspired theme and layout
- `script.js` — signal functions, convolution calculation, plots, and controls
- `assets/` — the image references used on the page
- `_config.yml` — Jekyll site metadata and GitHub Pages theme
