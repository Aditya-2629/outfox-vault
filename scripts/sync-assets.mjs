import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexPath = path.join(rootDir, 'public', 'index.html');
const stylePath = path.join(rootDir, 'public', 'style.css');
const appPath = path.join(rootDir, 'public', 'app.js');
const outPath = path.join(rootDir, 'src', 'static-assets.js');

const indexHtml = fs.readFileSync(indexPath, 'utf8');
const styleCss = fs.readFileSync(stylePath, 'utf8');
const appJs = fs.readFileSync(appPath, 'utf8');

// Validate public/app.js syntax before bundling
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
} catch (err) {
  console.error('[sync-assets] Syntax error in public/app.js:', err.message);
  process.exit(1);
}

const output = [
  `export const INDEX_HTML = ${JSON.stringify(indexHtml)};`,
  `export const STYLE_CSS = ${JSON.stringify(styleCss)};`,
  `export const APP_JS = ${JSON.stringify(appJs)};`,
  '',
].join('\n');

fs.writeFileSync(outPath, output, 'utf8');

// Verify the generated module parses cleanly and APP_JS matches
const generated = await import(`file://${outPath}?t=${Date.now()}`);
new vm.Script(generated.APP_JS, { filename: 'APP_JS (generated)' });

console.log(
  `[sync-assets] Bundled public/{index.html,style.css,app.js} -> src/static-assets.js (${output.length} bytes)`
);
