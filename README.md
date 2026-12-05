# OpenGlobus extension template

A hello world [OpenGlobus](https://github.com/openglobus/openglobus) extension: it adds a label to the globe. Start your extension from it with **Use this template**.

## Make your extension

1. In `package.json` set `name`, `description` and `license`. Keep the `openglobus-extension` keyword and `@openglobus/og` in `peerDependencies`.
2. In `src/extension.ts` set `id`, e.g. `"author.ruler"`, and write `activate` and `deactivate`.
3. Run it:

```sh
npm install
npm run dev
```

`npm run dev` opens a page with the globe and your extension.

## Publish

```sh
npm run build
npm publish
```

One `dist/index.js` works for both ways of use:

```js
import hello from "openglobus-ext-hello";

globe.extensions.add(hello);
```

```js
await globe.extensions.load("https://cdn.jsdelivr.net/npm/openglobus-ext-hello@1.0.0/dist/index.js");
```

Then add your extension to [openglobus/extensions-catalog](https://github.com/openglobus/extensions-catalog), and it appears on the extensions page.

## Notes

- Import OpenGlobus only from `"@openglobus/og"`, it stays external: the app gives its own og.
- `version` and `og` of the extension come from `package.json`.
- Build to one file: `globe.extensions.load` can't import chunks.
