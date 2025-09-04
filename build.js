// build.js — Flat-output static doc generator with VS Code-like highlighting via Shiki.
// Requires: gray-matter, markdown-it, @shikijs/markdown-it, @shikijs/transformers, shiki
// Usage: npm run build

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');

const DOCS_DIR = path.join(__dirname, 'docs');
const SITE_DIR = path.join(__dirname, 'site');
const ASSETS_DIR = path.join(__dirname, 'assets');
const FLAT_SEPARATOR = '.';

function ensureClean(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}
function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { yield* walk(full); }
    else { yield full; }
  }
}
function slugify(str) {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

let REL_TO_FLAT = Object.create(null);

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function makeFlattenedNames(relList) {
  const used = new Set();
  const map = Object.create(null);
  for (const rel of relList) {
    const relPosix = rel.replace(/\\/g, '/');
    const parts = relPosix.split('/');
    const file = parts.pop();
    const base = file.replace(/\.md$/i, '');
    const prefix = parts.length ? (parts.join(FLAT_SEPARATOR)) + FLAT_SEPARATOR : '';
    let name = (prefix + base)
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(new RegExp(`\\${FLAT_SEPARATOR}+`, 'g'), FLAT_SEPARATOR)
      .replace(new RegExp(`^(\\${FLAT_SEPARATOR})|(\\${FLAT_SEPARATOR})$`, 'g'), '');
    let out = name + '.html';
    let n = 2;
    while (used.has(out)) { out = `${name}-${n}.html`; n++; }
    used.add(out);
    map[relPosix] = out;
  }
  return map;
}
function readLayout() {
  return fs.readFileSync(path.join(__dirname, 'templates', 'layout.html'), 'utf-8');
}
function writeFileEnsureDir(absPath, content) {
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, content, 'utf-8');
}
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// Create a MarkdownIt instance with Shiki (VS Code themes) plugged in
async function createMarkdownRenderer() {
  const { default: ShikiMd } = await import('@shikijs/markdown-it');
  const {
    transformerNotationFocus,
    transformerNotationHighlight,
    transformerNotationDiff,
  } = await import('@shikijs/transformers');

  const md = new MarkdownIt({ html: true, linkify: true });

  // VS Code "Dark+" (you can also set both { light, dark } for dual themes)
  const shikiPlugin = await ShikiMd({
    themes: { dark: 'dark-plus' },
    defaultColor: 'dark',
    transformers: [
      transformerNotationFocus(),
      transformerNotationHighlight(),
      transformerNotationDiff(),
      // You can add more transformers later (word highlight, style-to-class, etc.)
    ],
  });
  md.use(shikiPlugin);

  // Add heading IDs
  const origHeadingOpen = md.renderer.rules.heading_open || ((t, i, o, e, s) => s.renderToken(t, i, o));
  md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
    const title = tokens[idx + 1] && tokens[idx + 1].content ? tokens[idx + 1].content : '';
    tokens[idx].attrPush(['id', slugify(title)]);
    return origHeadingOpen(tokens, idx, options, env, self);
  };

  // Rewrite local `.md` links to flattened `.html`
  const defaultLinkOpen = md.renderer.rules.link_open || ((t, i, o, e, s) => s.renderToken(t, i, o));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const hrefIdx = tokens[idx].attrIndex('href');
    if (hrefIdx >= 0) {
      let orig = tokens[idx].attrs[hrefIdx][1];
      if (orig && /\.md(#.*)?$/i.test(orig) && !/^https?:\/\//i.test(orig)) {
        const hash = orig.includes('#') ? orig.slice(orig.indexOf('#')) : '';
        let mdPath = orig.replace(/#.*$/, '');

        let relTarget;
        if (mdPath.startsWith('/')) relTarget = mdPath.replace(/^\//, '').replace(/\\/g, '/');
        else {
          const abs = path.resolve(DOCS_DIR, env.currentDir || '', mdPath);
          relTarget = path.relative(DOCS_DIR, abs).replace(/\\/g, '/');
        }
        relTarget = path.posix.normalize(relTarget);

        const flat = REL_TO_FLAT[relTarget];
        tokens[idx].attrs[hrefIdx][1] = (flat ? flat : mdPath.replace(/\.md$/i, '.html')) + hash;
      }
    }
    return defaultLinkOpen(tokens, idx, options, env, self);
  };

  return md;
}

async function build() {
  ensureClean(SITE_DIR);

  // 1) Collect markdown files
  const allMd = [];
  for (const p of walk(DOCS_DIR)) if (p.toLowerCase().endsWith('.md')) {
    allMd.push(path.relative(DOCS_DIR, p).replace(/\\/g, '/'));
  }

  // 2) Precompute flattened output names
  REL_TO_FLAT = makeFlattenedNames(allMd);

  // 3) Markdown renderer with Shiki
  const md = await createMarkdownRenderer();

  // 4) Render pages
  const pages = [];
  for (const rel of allMd) {
    const raw = fs.readFileSync(path.join(DOCS_DIR, rel), 'utf-8');
    const { data, content } = matter(raw);
    const title = (data.title || path.basename(rel, '.md')).replace(/[-_]/g, ' ');
    const currentDir = path.posix.dirname(rel);
    const html = md.render(content, { currentDir });
    const text = stripHtml(html);
    const outRel = REL_TO_FLAT[rel];
    pages.push({ relFromDocs: rel, outRel, outAbs: path.join(SITE_DIR, outRel), title, html, text, weight: typeof data.weight === 'number' ? data.weight : 1000 });
  }

  // 5) Sidebar (folder tree, links to flat files)
  function buildTree(pages) {
    const root = { name: '', children: {}, pages: [] };
    for (const p of pages) {
      const parts = p.relFromDocs.split('/'); parts.pop();
      let node = root;
      for (const part of parts) {
        node.children[part] = node.children[part] || { name: part, children: {}, pages: [] };
        node = node.children[part];
      }
      node.pages.push(p);
    }
    return root;
  }
  // Depth-aware sidebar renderer
  function renderTree(node, depth = 0) {
    let html = '<ul>';

    // Pages at this node
    const sortedPages = node.pages.sort(
      (a, b) => (a.weight - b.weight) || a.title.localeCompare(b.title)
    );
    for (const p of sortedPages) {
      // style="--d:X" lets CSS compute indent from the depth
      html += `<li class="page"><a href="${p.outRel}" style="--d:${depth}">${p.title}</a></li>`;
    }

    // Children directories
    for (const key of Object.keys(node.children).sort()) {
      const child = node.children[key];
      const pretty = key.replace(/[-_]/g, ' ');
      // Summary uses current depth; children will render with depth+1
      html += `<li class="folder">
      <details>
        <summary style="--d:${depth}">${pretty}</summary>
        ${renderTree(child, depth + 1)}
      </details>
    </li>`;
    }

    html += '</ul>';
    return html;
  }


  const navHtml = renderTree(buildTree(pages));
  const layout = readLayout();

  // 6) Write pages
  for (const page of pages) {
    const html = layout
      .replace(/{{TITLE}}/g, page.title)
      .replace(/{{SIDEBAR}}/g, navHtml)
      .replace(/{{ASSET_PATH}}/g, 'assets')
      .replace(/{{CONTENT}}/g, page.html);
    writeFileEnsureDir(page.outAbs, html);
  }

  // 7) Assets + search index
  copyDir(ASSETS_DIR, path.join(SITE_DIR, 'assets'));
  // Build search index (as a JS file so it works on file://)
  const index = pages.map(p => ({ title: p.title, href: p.outRel, text: p.text }));

  const indexJsPath = path.join(SITE_DIR, 'assets', 'search-index.js');
  fs.writeFileSync(
    indexJsPath,
    'window.__SEARCH_INDEX__ = ' + JSON.stringify(index) + ';',
    'utf-8'
  );

  // 8) Fallback index
  if (!pages.some(p => p.relFromDocs.toLowerCase() === 'index.md')) {
    const html = layout
      .replace(/{{TITLE}}/g, 'Documentation')
      .replace(/{{SIDEBAR}}/g, navHtml)
      .replace(/{{ASSET_PATH}}/g, 'assets')
      .replace(/{{CONTENT}}/g, '<h1>Documentation</h1><p>Select a page from the sidebar.</p>');
    writeFileEnsureDir(path.join(SITE_DIR, 'index.html'), html);
  }

  console.log(`Built ${pages.length} page(s) to ./site with VS Code-like highlighting`);
}

build().catch(err => { console.error(err); process.exit(1); });
