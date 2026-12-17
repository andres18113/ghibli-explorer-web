# Ghibli Explorer

Ghibli Explorer is a React app for browsing Studio Ghibli films and visualizing sorting and searching.

## Getting started

Use Node 24. The repository includes an `.nvmrc` file.

```sh
npm ci
npm run dev
```

The explorer is at `/`, film details use `/films/:filmId`, and the labs use `/sorting-lab` and `/sorting-lab/search`.

## Architecture

- `src/domain/` holds pure film, dataset and algorithm logic.
- `src/data/` connects the catalog API, validation, cache and bundled snapshot.
- `src/lab/player/` defines headless playback.
- `src/lab/`, `src/routes/` and `src/ui/` present the explorer and labs.

Keep dependencies pointed toward the lower layers. The domain stays independent of React and network access. Use the project’s sorting algorithms in domain and data code.

The team uses [the published Ghibli Explorer revision](https://github.com/andres18113/ghibli-web/tree/ece335464062259905109dcb6192d3440d2c1e44) as the feature reference. Start from a fork and use a branch for each issue. Open a pull request against `main` with `Closes #<issue-number>`, the checks you ran, and any differences from the reference.

## Verification

```sh
npm run typecheck
npm test
npm run build
npm run check:routes
```

CI runs these checks on pushes to `main` and on pull requests. For a GitHub Pages build, run `npm run build:pages`. The output uses the `/ghibli-explorer-web/` base and includes HTML entry points for direct links to bundled films and the labs.

## Amplify Hosting

For a Git-connected app, select the repository root and use `amplify.yml` to build on Node 24, run the tests, and publish `dist/`. Configure a SPA rewrite to `/index.html` for page routes so direct links to film details and labs work. Keep missing static assets as HTTP 404s.

For a manual deployment, run `npm run build -- --sourcemap false`. Add `customHttp.yml` beside `index.html` in `dist/` and zip the contents of `dist/` for upload. The app serves the public site at the domain root.
