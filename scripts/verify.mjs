import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { inChrome, serve } from './browser.mjs';

const output = resolve('.taste-skill/verification');
const info = JSON.parse(await readFile('public/picket-demo/build-info.json', 'utf8'));
await mkdir(output, { recursive: true });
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
    const plate = "document.querySelector('[data-hero-assembly]')";
    const glass = "document.querySelector('[data-glass-toggle]')";
    const shot = async (name) => {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(resolve(output, `${name}.png`), Buffer.from(data, 'base64'));
    };

    for (const [width, height] of [[1440, 900], [1024, 768], [820, 1180], [768, 1024], [390, 844], [320, 740]]) {
      await view(width, height);
      await preferences(['prefers-color-scheme', 'light']);
      await go(`/?viewport=${width}`);
      await until(imageReady);
      await until(`${plate}.dataset.assemblyState === 'finished'`);
      assert(await evaluate(`(() => {
        const box = s => document.querySelector(s).getBoundingClientRect();
        const preview = box('.workbench-window'), plate = box('.workbench-plate');
        return document.documentElement.scrollWidth === innerWidth && box('.btn--primary').bottom < innerHeight
          && box('h1').height <= 2.1 * parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)
          && Math.abs(box('.appearance-trigger').right - box('.nav__bar').right) <= 1
          && preview.top >= plate.top && preview.bottom <= plate.bottom + 1 && preview.width >= 170
          && !document.querySelector('iframe, #demo, #workflow') && !document.body.innerText.includes('网页试玩');
      })()`), `Home viewport ${width}×${height} must fit without removed content`);
      if (width === 1440 || width === 390) await shot(`light-${width}`);
    }
    console.log('✓ Six viewport sizes, one real preview, no retired sections, GSAP settles');

    await view(1440, 900);
    await go('/?appearance');
    await evaluate(`${appearance}.querySelector('summary').click()`);
    await until(`${appearance}.open`);
    await preferences(['prefers-color-scheme', 'dark']);
    await until("document.documentElement.dataset.tone === 'dark' && document.querySelector('[data-workbench-preview] img').currentSrc.includes('dark-solid')");
    await choose('light');
    await until("document.documentElement.dataset.themeMode === 'light' && document.documentElement.dataset.tone === 'light'");
    await evaluate(`${glass}.click()`);
    await until("document.documentElement.dataset.material === 'glass' && document.querySelector('[data-workbench-preview] img').currentSrc.includes('light-glass')");
    assert(await evaluate("getComputedStyle(document.querySelector('.workbench-window')).backdropFilter.includes('blur')"), 'Glass should render over the artwork');
    await shot('light-glass-settings');
    await preferences(['prefers-color-scheme', 'dark'], ['prefers-reduced-transparency', 'reduce']);
    await until(`${glass}.checked && document.documentElement.dataset.material === 'solid' && !document.querySelector('[data-glass-hint]').hidden`);
    await preferences(['prefers-color-scheme', 'light']);
    await choose('dark');
    await go('/?remembered');
    await until("document.documentElement.dataset.themeMode === 'dark' && document.documentElement.dataset.material === 'glass'");
    await until(`${plate}.dataset.assemblyState === 'finished'`);
    await shot('dark-glass-1440');
    await evaluate(`${appearance}.querySelector('summary').click(); ${glass}.click()`);
    await until("document.documentElement.dataset.material === 'solid'");
    await evaluate(`${glass}.focus()`);
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    assert(await evaluate(`!${appearance}.open && document.activeElement.matches('summary')`), 'Escape should return focus to Appearance');
    await shot('dark-1440');
    console.log('✓ System, light and dark; glass, accessibility fallback, keyboard dismissal and persistence');

    await preferences(['prefers-reduced-motion', 'reduce']);
    await go('/?reduced');
    assert(await evaluate(`${imageReady} && !document.querySelector('.window-slice') && !${plate}.hasAttribute('data-assembly-state')`), 'Reduced motion must start with the whole window');
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await go('/?static');
    assert(await evaluate(`${imageReady} && !!document.querySelector('.btn--primary[href]')`), 'Preview and download must stand without JavaScript');
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    console.log('✓ Static and reduced-motion fallbacks');

    await view(870, 580);
    await go(`/picket-demo/${info.entry}`);
    await until("document.documentElement.dataset.demoReady === '1' && !!document.querySelector('.action-split-main')");
    await evaluate("document.querySelector('.action-split-main').click()");
    await until("document.querySelector('.message-expanded')?.textContent.includes('未执行 Git 提交或推送')");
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