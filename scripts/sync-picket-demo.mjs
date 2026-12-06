import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inChrome, serve } from './browser.mjs';

const website = resolve(import.meta.dirname, '..');
const picket = resolve(process.env.PICKET_REPO ?? join(website, '../Picket'));
const picketPackage = join(picket, 'package.json');
const { name, version } = JSON.parse(await readFile(picketPackage, 'utf8'));
if (name !== 'picket') throw new Error(`Not a Picket checkout: ${picket}`);
const git = (...args) => execFileSync('git', args, { cwd: picket, encoding: 'utf8' }).trim();
const sourceCommit = git('rev-parse', 'HEAD');
const sourceDirty = Boolean(git('status', '--porcelain'));
const requirePicket = createRequire(picketPackage);
const stage = await mkdtemp(join(website, '.picket-demo-stage-'));
const output = join(website, 'public/picket-demo');
const bundle = join(stage, 'bundle');
const previous = join(stage, 'previous');

try {
  const app = join(stage, 'app');
  await Promise.all([
    cp(join(import.meta.dirname, 'picket-demo/app'), app, { recursive: true }),
    symlink(picket, join(stage, 'picket'), 'dir'),
    symlink(join(picket, 'node_modules'), join(stage, 'node_modules'), 'dir'),
  ]);
  await writeFile(join(stage, 'tsconfig.json'), JSON.stringify({
    extends: './picket/tsconfig.json', include: ['app/**/*.ts', 'app/**/*.tsx', 'picket/src/**/*.d.ts'],
  }));
  execFileSync(process.execPath, [requirePicket.resolve('typescript/bin/tsc'), '-p', join(stage, 'tsconfig.json')], { cwd: stage, stdio: 'inherit' });

  const { build } = await import(pathToFileURL(requirePicket.resolve('vite')).href);
  await build({
    configFile: join(picket, 'vite.config.ts'), root: app, base: './', envDir: false, publicDir: false,
    build: { outDir: bundle, emptyOutDir: true, rollupOptions: { input: join(app, 'index.html') } },
  });
  const entries = await readdir(bundle);
  if (!entries.includes('index.html') || entries.some((entry) => !['assets', 'index.html'].includes(entry))) {
    throw new Error(`Expected only the browser entry and its assets, got: ${entries.join(', ')}`);
  }
  const previews = await capturePreviews(bundle);
  await cp(join(picket, 'LICENSE'), join(bundle, 'LICENSE.txt'));
  await writeFile(join(bundle, 'build-info.json'), `${JSON.stringify({ version, sourceCommit, sourceDirty, entry: 'index.html', previews }, null, 2)}\n`);
  let replaced = false;
  try { await rename(output, previous); replaced = true; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  try { await rename(bundle, output); }
  catch (error) { if (replaced) await rename(previous, output); throw error; }
  console.log(`Picket ${version} (${sourceCommit.slice(0, 7)}) → public/picket-demo/`);
} finally { await rm(stage, { recursive: true, force: true }); }

async function capturePreviews(root) {
  const server = await serve(root);
  try {
    await mkdir(join(root, 'preview'));
    return await inChrome(async ({ send, until, evaluate, errors }) => {
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const screenshots = { en: {}, zh: {} };
      for (const [locale, variants] of Object.entries(screenshots)) {
        for (const tone of ['light', 'dark']) variants[tone] = {};
        await captureLocale(locale, variants);
      }
      if (errors.length) throw new Error(errors.join('\n'));
      return screenshots;

      async function captureLocale(locale, variants) {
        for (const tone of Object.keys(variants)) {
          for (const material of ['solid', 'glass']) {
            const glass = material === 'glass';
            await send('Emulation.setDefaultBackgroundColorOverride', glass ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
            variants[tone][material] = {};
            for (const [device, width, height] of [['desktop', 760, 342], ['mobile', 356, 342]]) {
              await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
              const url = `${server.origin}/index.html?capture=${device}&theme=${tone}&glass=${Number(glass)}&locale=${locale}`;
              await send('Page.navigate', { url });
              await until(`location.href === ${JSON.stringify(url)} && document.documentElement.dataset.demoReady === '1' && !!document.querySelector('.changes-list')`);
              await evaluate('document.fonts.ready.then(() => true)');
              const file = `preview/${locale}-${tone}-${material}-${device}.webp`;
              const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 90, clip: { x: 0, y: 0, width, height, scale: 1 } });
              await writeFile(join(root, file), Buffer.from(data, 'base64'));
              variants[tone][material][device] = { file, width, height };
            }
          }
        }
      }
    });
  } finally { await server.close(); }
}
