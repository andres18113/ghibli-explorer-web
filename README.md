# Ghibli Explorer

Browse Studio Ghibli films and explore how sorting and search algorithms work in interactive labs. [Open the live site on AWS Amplify](https://main.d5fihcmszwx1s.amplifyapp.com/).

## Build and verify

Use Node.js 24. Run these commands from the repository root to produce the static build and test its routes.

```sh
npm ci
npm run typecheck
npm test
npm run build -- --sourcemap false
npm run check:routes
```

The production build is in `dist/` and uses the root path `/`.

## Deploy to AWS Amplify Hosting

The live site uses a manual deployment on the `main` branch of the `ghibli-explorer` app in `us-east-2`. After the checks pass, package the build with [customHttp.yml](customHttp.yml).

```sh
cp customHttp.yml dist/
release_dir="$(mktemp -d)"
(cd dist && zip -qr "$release_dir/ghibli-explorer.zip" .)
printf '%s\n' "$release_dir/ghibli-explorer.zip"
```

Upload the ZIP to the existing branch in the Amplify console. The archive must have `index.html` and `customHttp.yml` at its root. The headers file configures the content security policy and caching for the entry document and versioned assets.

For a new Git-connected Amplify app, select the repository root. [amplify.yml](amplify.yml) selects Node 24, runs the tests, checks the built routes, and publishes `dist/`.

### SPA rewrite

The existing Amplify app already has this rule. For a new app, add it under **Hosting → Rewrites and redirects** so direct links load the React app and missing assets still return HTTP 404.

```json
[
  {
    "source": "</^[^.]+$|\\\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/>",
    "target": "/index.html",
    "status": "200",
    "condition": null
  }
]
```

### Verify a release

- Open and refresh the [film explorer](https://main.d5fihcmszwx1s.amplifyapp.com/), a [film detail page](https://main.d5fihcmszwx1s.amplifyapp.com/films/2baf70d1-42bb-4437-b551-e5fed5a87abe), the [sorting lab](https://main.d5fihcmszwx1s.amplifyapp.com/sorting-lab), and the [search lab](https://main.d5fihcmszwx1s.amplifyapp.com/sorting-lab/search).
- Step through a sort, then search for a film and open its result.
- Check that `/assets/missing.js` returns HTTP 404 and that `/index.html` sends the configured security and cache headers.

Feature reference [Ghibli Explorer](https://github.com/andres18113/ghibli-web/tree/ece335464062259905109dcb6192d3440d2c1e44).
