# lua-docgen

A tiny *offline* static site generator for documenting your Lua library.

## Features

- Markdown → HTML (frontmatter: `title`, `weight`)
- Clean, modern dark UI
- Offline client-side search (no servers/libraries required at runtime)
- Build-time syntax highlighting (highlight.js) for code blocks (e.g. `lua`, `js`, `json`, `bash`)
- Sidebar from your folder structure
- Rewrites markdown links ending with `.md` to `.html`

## Quick start

```bash
npm install
npm run build
# Open site/index.html
```

Put your content under `docs/`. Add subfolders for sections. Use `.md` links between pages.

## Ship with your app

Copy the `site/` folder next to your production binaries. Everything is local.
