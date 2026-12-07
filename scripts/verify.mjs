import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { inChrome, serve } from './browser.mjs';

const output = resolve('.taste-skill/verification');
const info = JSON.parse(await readFile('public/picket-demo/build-info.json', 'utf8'));
await mkdir(output, { recursive: true });
const plate = "document.querySelector('[data-hero-assembly]')";
const card = "document.querySelector('[data-workbench-window]')";
const artwork = "document.querySelector('.plate-art')";
const frame = "document.querySelector('iframe.workbench-live')";
const app = `${frame}?.contentDocument`;
const live = `${card}?.hasAttribute('data-live') && ${app}?.documentElement.dataset.demoReady === '1'`;
const server = await serve(resolve('dist'));
try {
  await inChrome(async ({ send, until, evaluate, errors, requests }) => {
    const go = async (path) => {
      const url = `${server.origin}${path}`;
      await send('Page.navigate', { url });
      await until(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`);
    };
    const view = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const preferences = (...features) => send('Emulation.setEmulatedMedia', { features: features.map(([name, value]) => ({ name, value })) });
    const choose = (mode) => evaluate(`document.querySelector('input[value=${mode}]').click()`);
    const imageReady = "document.querySelector('[data-workbench-preview] img')?.naturalWidth > 0";
    const appearance = "document.querySelector('[data-appearance]')";
    const glass = "document.querySelector('[data-glass-toggle]')";
    const shot = async (name) => {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(resolve(output, `${name}.png`), Buffer.from(data, 'base64'));
    };

    await view(1440, 900);
    await preferences(['prefers-color-scheme', 'light']);
    await verifyReveal({ send, until, preferences, shot });

    for (const [width, height] of [[1440, 900], [1024, 768], [820, 1180], [768, 1024], [844, 390], [390, 844], [320, 740]]) {
      await view(width, height);
      await preferences(['prefers-color-scheme', 'light']);
      await go(`/?viewport=${width}`);
      await until(live);
      await until(`${plate}.dataset.assemblyState === 'finished'`);
      assert(await evaluate(`(() => {
        const box = s => document.querySelector(s).getBoundingClientRect();
        const preview = box('.workbench-window'), plate = box('.workbench-plate');
        return document.documentElement.scrollWidth === innerWidth && box('.btn--primary').bottom < innerHeight
          && box('h1').height <= 2.1 * parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)
          && Math.abs(box('.site-tools > a:last-child').right - box('.nav__bar').right) <= 1
          && preview.top >= plate.top && preview.bottom <= plate.bottom + 1 && preview.width >= 170
          && !${card}.inert && getComputedStyle(${artwork}).transform === 'none'
          && document.querySelectorAll('iframe').length === 1 && new URL(${frame}.src).pathname === '/picket-demo/${info.entry}'
          && !document.querySelector('#demo, #workflow, [data-open-demo], .workbench-caption :is(a, button)');
      })()`), `The download and live preview should fit at ${width}×${height}`);
      if (width === 1440 || width === 390) await shot(`light-${width}`);
    }
    await clickInPreview('[data-main-view=run]', { evaluate, send });
    await until(`!!${app}.querySelector('.run-start-icon')`);
    await verifyLanguages({ until, evaluate, shot });
    console.log('✓ Seven viewport sizes; live demo, icon navigation, DeepSeek and both languages');

    await view(1440, 900);
    await go('/?appearance');
    await until(`${live} && !${card}.inert && ${glass}.checked && !!${app}.querySelector('.workbench[data-liquid-glass]')`);
    await clickInPreview('[data-main-view=run]', { evaluate, send });
    const historyLength = await evaluate('history.length');
    await evaluate(`${appearance}.querySelector('summary').click()`);
    await until(`${appearance}.open`);
    await preferences(['prefers-color-scheme', 'dark']);
    await until("document.documentElement.dataset.tone === 'dark' && document.querySelector('[data-workbench-preview] img').currentSrc.includes('dark-glass')");
    await until(`${app}.documentElement.dataset.theme === 'dark'`);
    // CDP media overrides apply to every frame. Release the override to test real CSS color-scheme inheritance.
    await preferences();
    await choose('light');
    await until(`document.documentElement.dataset.themeMode === 'light' && ${app}.documentElement.dataset.theme === 'light'`);
    assert(await evaluate(`!!${app}.querySelector('.run-start-icon')`), 'Changing tone should preserve preview state');
    await evaluate(`${glass}.click()`);
    await until("document.documentElement.dataset.material === 'solid' && document.querySelector('[data-workbench-preview] img').currentSrc.includes('light-solid')");
    await until(`${live} && !${app}.querySelector('.workbench[data-liquid-glass]')`);
    await evaluate(`${glass}.click()`);
    await until("document.documentElement.dataset.material === 'glass' && document.querySelector('[data-workbench-preview] img').currentSrc.includes('light-glass')");
    await until(`${live} && !!${app}.querySelector('.workbench[data-liquid-glass]')`);
    assert.equal(await evaluate('history.length'), historyLength, 'Selecting a material should not add frame navigations to Back history');
    assert(await evaluate("getComputedStyle(document.querySelector('.workbench-window')).backdropFilter.includes('blur')"), 'Glass should render over the artwork');
    await shot('light-glass-settings');
    await preferences(['prefers-color-scheme', 'dark'], ['prefers-reduced-transparency', 'reduce']);
    await until(`${glass}.checked && document.documentElement.dataset.material === 'solid' && !document.querySelector('[data-glass-hint]').hidden`);
    await until(`${live} && !${app}.querySelector('.workbench[data-liquid-glass]')`);
    await preferences();
    await choose('dark');
    await go('/?remembered');
    await until(`${live} && document.documentElement.dataset.themeMode === 'dark' && document.documentElement.dataset.material === 'glass' && ${app}.documentElement.dataset.theme === 'dark'`);
    await until(`${plate}.dataset.assemblyState === 'finished'`);
    await shot('dark-glass-1440');
    await evaluate(`${appearance}.querySelector('summary').click(); ${glass}.click()`);
    await until("document.documentElement.dataset.material === 'solid'");
    await evaluate(`${glass}.focus()`);
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    assert(await evaluate(`!${appearance}.open && document.activeElement.matches('summary')`), 'Escape should return focus to Appearance');
    await until(live);
    await shot('dark-1440');
    console.log('✓ System, light and dark; glass, accessibility fallback, keyboard dismissal and persistence');

    await preferences(['prefers-reduced-motion', 'reduce']);
    await go('/?reduced');
    await until(live);
    assert(await evaluate(`!${card}.inert && getComputedStyle(${card}).transform === 'none' && !${plate}.hasAttribute('data-assembly-state')`), 'Reduced motion must start with the whole interactive window');
    const posterVisible = `${imageReady} && getComputedStyle(document.querySelector('[data-workbench-preview]')).visibility === 'visible'`;
    await preferences();
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await go('/?static');
    assert(await evaluate(`${posterVisible} && !${frame} && !!document.querySelector('.btn--primary[href]')`), 'Poster and download must stand without JavaScript');
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    await send('Network.setBlockedURLs', { urls: ['*/picket-demo/assets/*.js'] });
    await go('/?unavailable');
    await until(`${plate}.dataset.assemblyState === 'finished'`);
    assert(await evaluate(`${posterVisible} && !${card}.hasAttribute('data-live') && !!document.querySelector('.btn--primary[href]')`), 'A failed bundle must leave the poster and download visible');
    await send('Network.setBlockedURLs', { urls: [] });
    console.log('✓ Static, reduced-motion and unavailable-bundle fallbacks');

    await view(870, 580);
    await go(`/picket-demo/${info.entry}`);
    await until("document.documentElement.dataset.demoReady === '1' && !!document.querySelector('.action-split-main')");
    await evaluate("document.querySelector('.action-split-main').click()");
    await until("document.querySelector('.message-expanded')?.textContent.includes('No Git commit or push was performed')");
    await evaluate("document.querySelector('[data-main-view=run]').click()");
    await until("!!document.querySelector('.run-start-icon')");
    await evaluate("document.querySelector('.run-start-icon').click()");
    await until("!!document.querySelector('.run-log-pill')");
    await evaluate("document.querySelector('.run-log-pill').click()");
    await until("document.querySelector('dialog[open]')?.textContent.includes('Dev server ready')");
    console.log(`✓ Standalone Picket ${info.version}: simulated commit, service and logs`);
    assert.deepEqual(errors, [], 'Browser runtime errors');
    assert(requests.every((url) => !/^https?:/.test(url) || new URL(url).origin === server.origin), 'Unexpected external network request');
  });
} finally { await server.close(); }

async function verifyLanguages({ until, evaluate, shot }) {
  const switcher = "document.querySelector('[data-language-switch]')";
  const ready = `${live} && !${card}.inert`;
  assert(await evaluate(`document.documentElement.lang === 'en' && ${app}.documentElement.lang === 'en'
    && document.querySelector('h1').textContent.includes('Git workbench') && ${app}.body.innerText.includes('DeepSeek')
    && ${app}.querySelector('[data-main-view=run]').textContent.trim() === 'Run'
    && [...document.querySelector('.site-tools').children].every(el => el.querySelector('svg') && el.getBoundingClientRect().width >= 44)
    && document.querySelector('.site-tools').lastElementChild.href === 'https://github.com/dpbs-715/Picket'`), 'English should be the default, with three usable icon controls and the product repository last');
  await evaluate(`${switcher}.click()`);
  await until(`location.pathname === '/zh/' && ${ready} && ${app}.documentElement.lang === 'zh-CN'`);
  assert(await evaluate(`document.documentElement.lang === 'zh-CN' && document.querySelector('h1').textContent.includes('Git 工作台')
    && ${app}.querySelector('[data-main-view=run]').textContent.trim() === '运行' && ${app}.body.innerText.includes('DeepSeek')
    && document.querySelector('[data-workbench-preview] img').currentSrc.includes('/zh-light-glass-mobile.webp')`), 'The site, embedded build and poster must switch together');
  await evaluate(`${app}.querySelector('.action-split-main').click()`);
  await until(`${app}.querySelector('.message-expanded')?.textContent.includes('未执行 Git 提交或推送')`);
  await shot('zh-demo-mobile');
  await evaluate(`${switcher}.click()`);
  await until(`location.pathname === '/' && ${ready} && ${app}.documentElement.lang === 'en'`);
}

async function verifyReveal({ send, until, preferences, shot }) {
  await send('Page.navigate', { url: `${server.origin}/?lift` });
  await until(`${plate}?.dataset.assemblyState === 'playing' && ${card}.inert && getComputedStyle(${card}).transform.startsWith('matrix3d') && getComputedStyle(${artwork}).transform === 'none'`);
  await shot('card-lift');
  await preferences(['prefers-reduced-motion', 'reduce']);
  await until(`${live} && !${card}.inert && getComputedStyle(${card}).transform === 'none'`);
  console.log('✓ Only the card lifts; interrupting motion releases the preview');
}

async function clickInPreview(selector, { evaluate, send }) {
  const point = await evaluate(`(() => {
    const outer = ${frame}.getBoundingClientRect();
    const button = ${app}.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: outer.x + button.x + button.width / 2, y: outer.y + button.y + button.height / 2 };
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  }
}