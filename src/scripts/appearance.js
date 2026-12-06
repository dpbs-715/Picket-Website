(() => {
  const key = 'picket-website.appearance.v1';
  const root = document.documentElement;
  const themes = new Set(['system', 'light', 'dark']);
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const solidPreferences = ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].map((query) => matchMedia(query));
  const supportsGlass = CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
  let preference = { theme: 'system', glass: false };
  let controls;

  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (themes.has(stored?.theme) && typeof stored.glass === 'boolean') preference = stored;
  } catch { /* The current page still works without storage. */ }

  function apply() {
    const tone = preference.theme === 'system' ? (dark.matches ? 'dark' : 'light') : preference.theme;
    const glass = preference.glass && supportsGlass && !solidPreferences.some((query) => query.matches);
    const material = glass ? 'glass' : 'solid';
    const changed = tone !== root.dataset.tone || material !== root.dataset.material;
    Object.assign(root.dataset, { tone, material, themeMode: preference.theme });
    if (changed) document.dispatchEvent(new Event('picket-appearance-change'));
    if (!controls) return;
    const { radios, toggle, hint, meta } = controls;
    for (const radio of radios) radio.checked = radio.value === preference.theme;
    toggle.checked = preference.glass;
    hint.hidden = glass || !preference.glass;
    hint.textContent = hint.hidden ? '' : (supportsGlass ? hint.dataset.preferSolid : hint.dataset.noGlass);
    meta?.setAttribute('content', getComputedStyle(root).getPropertyValue('--p-bg').trim());
  }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(preference)); } catch { /* Apply the choice for this page. */ }
    apply();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const details = document.querySelector('[data-appearance]');
    if (!details) return;
    const radios = [...details.querySelectorAll('input[type="radio"]')];
    const toggle = details.querySelector('[data-glass-toggle]');
    controls = {
      radios, toggle, hint: details.querySelector('[data-glass-hint]'), meta: document.querySelector('meta[name="theme-color"]'),
    };
    for (const radio of radios) radio.addEventListener('change', () => {
      if (radio.checked && themes.has(radio.value)) { preference.theme = radio.value; save(); }
    });
    toggle.addEventListener('change', () => { preference.glass = toggle.checked; save(); });
    details.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && details.open) { details.open = false; details.querySelector('summary').focus(); }
    });
    document.addEventListener('pointerdown', (event) => {
      if (details.open && !details.contains(event.target)) details.open = false;
    });
    details.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !details.contains(event.relatedTarget)) details.open = false;
    });
    apply();
    details.hidden = false;
  }, { once: true });

  apply();
  for (const query of [dark, ...solidPreferences]) query.addEventListener('change', apply);
})();
