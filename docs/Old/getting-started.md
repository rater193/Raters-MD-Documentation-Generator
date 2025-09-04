---
title: Getting Started
weight: 3
---

# Getting Started

This guide shows how to generate and ship your docs.

## Install

```bash
npm install
```

## Build

```bash
npm run build
```

Generated files go to `site/`. Open `site/index.html` directly in your browser (no server needed).

## Authoring Pages

Create Markdown files under `docs/`. You can make folders like `docs/api` and add pages inside. Links like `[API Overview](./api/overview.md)` are rewritten to `.html`.

## Lua Script Blocks

Add fenced code blocks with `lua` for highlighting:

```lua
-- example: hello
function hello(name)
  return "Hello, "..name.."!"
end
print(hello("world"))
```

You can also include JSON configuration and JavaScript snippets:

```json
{ "name": "my-lib", "version": "1.0.0" }
```

```js
console.log("This is just a snippet to explain usage");
```
