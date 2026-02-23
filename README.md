# Musculoskeletal Simulation of Drosophila Limb Biomechanics

Source code for the project website at [flymimic.github.io](https://flymimic.github.io).

This site presents research on musculoskeletal simulation of limb movement biomechanics in *Drosophila melanogaster*, including the first 3D, data-driven musculoskeletal model of Drosophila legs built with OpenSim and MuJoCo.

## Structure

```
index.html          # Main page
static/
  css/              # Stylesheets (Bulma, FontAwesome, Academicons, custom)
  js/               # JavaScript (jQuery, FontAwesome)
  fonts/            # Web fonts
  images/           # Figures and favicon
  videos/           # Demo videos
  demo/             # Interactive demos
  interpolation/    # Pose interpolation assets
```

## Deployment

The site is automatically deployed to GitHub Pages on every push to `main` via GitHub Actions (see [.github/workflows/deploy.yml](.github/workflows/deploy.yml)).

## License

Website template adapted from [Nerfies](https://nerfies.github.io) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
