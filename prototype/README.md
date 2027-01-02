# Dida prototype

Try Dida in a browser: drop files on the Mac squirrel, then follow them to the iPhone. The iPhone side holds all 22 screens, settings included, in five states.

```sh
npm install          # here, after npm install in the repository root
npm run dev          # http://localhost:5173
npm run build        # static files in dist/
npm run check        # drops, drags, the conversation, every rating line, widths, no WebGL
npm run shots        # pictures for the screen map
npm run spec         # rewrites docs/SPEC-SEED.md
```

The scripts use Playwright from the repository root. Set `CHROMIUM` to use a browser you already have.

- **Real.** The squirrel, its signs and reactions, filing by date, the SHA-256 check for duplicates and `daily-brief.json` are the product's own modules from `../app`, imported, not copied.
- **Stands in.** Google Drive and sign-in. The page asks for no account.
- **Conversation.** Claude answers where the page may ask it, with the app's own instructions from `../app/talk.js`. Elsewhere the page shows prepared answers and says so.
- **Scores and locks.** `src/parts.js` lists every component with its file, a suggested lock and the reason. The Mac side runs the app's own page in a frame (`scripts/app.mjs`, `src/stand-in.js`). The iPhone side uses captures of the real app in `public/real`, and the live prototype for what moves. Proposals cannot be locked as they are not in the app. Ratings start empty and stay with the page.
- **Glass.** `src/components/liquid-glass` is a copy of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) at `64e8148`, MIT, unchanged. Style it from outside. Set `KIT` to a checkout's folder and `npm run check` compares the two.
- **Pictures, film and sound** are drawn by `scripts/art.mjs`.
