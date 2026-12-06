type Posters = Record<string, { desktop: { src: string }; mobile: { src: string } }>;

const card = document.querySelector<HTMLElement>('[data-workbench-window]');
if (card) mountPreview(card);

function mountPreview(card: HTMLElement) {
  const poster = card.querySelector<HTMLPictureElement>('[data-workbench-preview]')!;
  const posters: Posters = JSON.parse(poster.dataset.workbenchPreview!);
  const image = poster.querySelector('img')!;
  const mobile = poster.querySelector('source')!;
  const template = card.querySelector('template')!;
  const frameTemplate = template.content.querySelector('iframe')!;
  const entry = new URL(card.dataset.entry!, document.baseURI);
  entry.searchParams.set('locale', card.dataset.locale!);
  entry.searchParams.set('embed', '1');
  let frame: HTMLIFrameElement | undefined;
  let readiness: MutationObserver | undefined;

  function showWhenReady() {
    readiness?.disconnect();
    const doc = frame?.contentDocument;
    if (!doc || doc.URL !== frame?.src) return;
    const reveal = () => {
      if (doc.documentElement.dataset.demoReady !== '1') return;
      card.dataset.live = '';
      readiness?.disconnect();
    };
    // The React mount can finish on either side of the iframe's load event.
    readiness = new MutationObserver(reveal);
    readiness.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-demo-ready'] });
    reveal();
  }

  function syncAppearance() {
    const { tone = 'light', material = 'solid' } = document.documentElement.dataset;
    const variant = posters[`${tone}-${material}`];
    if (mobile.getAttribute('srcset') !== variant.mobile.src) mobile.srcset = variant.mobile.src;
    if (image.getAttribute('src') !== variant.desktop.src) image.src = variant.desktop.src;

    const url = new URL(entry);
    url.searchParams.set('glass', material === 'glass' ? '1' : '0');
    // The embedded document inherits this page's color-scheme. Tone changes need no reload.
    if (frame?.src === url.href) return;
    readiness?.disconnect();
    delete card.dataset.live;
    // Material is a build-entry parameter. Replace the frame without adding a Back history stop.
    frame?.remove();
    frame = frameTemplate.cloneNode(false) as HTMLIFrameElement;
    frame.src = url.href;
    frame.addEventListener('load', showWhenReady, { once: true });
    template.after(frame);
  }

  document.addEventListener('picket-appearance-change', syncAppearance);
  syncAppearance();
  if (import.meta.hot) import.meta.hot.dispose(() => {
    readiness?.disconnect();
    frame?.remove();
    delete card.dataset.live;
    document.removeEventListener('picket-appearance-change', syncAppearance);
  });
}
