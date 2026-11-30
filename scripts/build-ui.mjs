// Builds the React + Astryx pages (ui/*.jsx) into public/app/.
// The output is committed, so the server needs no build step and the event
// does not depend on any CDN. Usage: npm run build:ui  (add --watch to rebuild)
import * as esbuild from 'esbuild';
import { rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');
// start clean so old hashed chunks do not pile up
rmSync('public/app', { recursive: true, force: true });
const options = {
  entryPoints: { phone: 'ui/phone.jsx', host: 'ui/host.jsx' },
  outdir: 'public/app',
  bundle: true,
  splitting: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  jsx: 'automatic',
  // three.js is served from node_modules through the page's import map
  external: ['three', 'three/addons/*'],
  loader: { '.woff2': 'file', '.woff': 'file' },
  assetNames: 'assets/[name]-[hash]',
  chunkNames: 'chunks/[name]-[hash]',
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  legalComments: 'linked',
  logLevel: 'info',
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
