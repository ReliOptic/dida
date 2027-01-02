# Dida prototype

Try Dida in a browser: drop files on the Mac squirrel, then follow them to the iPhone. The iPhone side holds all 22 screens, settings included, in five states.

```sh
npm install          # here, after npm install in the repository root
npm run dev          # http://localhost:5173
npm run build        # static files in dist/
npm run check        # drops every sample, drags, widths, no WebGL
npm run shots        # pictures for the screen map
npm run spec         # rewrites docs/SPEC-SEED.md
```

The scripts use Playwright from the repository root. Set `CHROMIUM` to use a browser you already have.

- **Real.** The squirrel, its signs and reactions, filing by date, the SHA-256 check for duplicates and `daily-brief.json` are the product's own modules from `../app`, imported, not copied.
- **Stands in.** Google Drive, sign-in and agents. Nothing leaves the page and it asks for no account.
- **Glass.** `src/components/liquid-glass` is a copy of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) at `64e8148`, MIT, unchanged. Style it from outside. Set `KIT` to a checkout's folder and `npm run check` compares the two.
- **Pictures, film and sound** are drawn by `scripts/art.mjs`.
