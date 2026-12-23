import { build } from 'esbuild'; import { createRequire } from 'module'; import { readFileSync as r, writeFileSync } from 'fs';
const d = new URL('.', import.meta.url).pathname, q = createRequire(import.meta.url), f = p => r(q.resolve('@fontsource/' + p)).toString('base64');
const o = await build({ entryPoints: [d + 'src/main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' }, target: 'es2022' });
const face = (n, w, p) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${f(p)}) format("woff2")}`;
const css = face('Figtree', 500, 'figtree/files/figtree-latin-500-normal.woff2') + face('Figtree', 600, 'figtree/files/figtree-latin-600-normal.woff2') + face('Gloock', 400, 'gloock/files/gloock-latin-400-normal.woff2');
const h = r(d + 'src/page.html', 'utf8').replace('/*FONTS*/', () => css).replace('/*JS*/', () => o.outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync(d + 'index.html', h); console.log((h.length / 1e6).toFixed(2) + ' MB');
