const frame = document.querySelector<HTMLIFrameElement>('[data-picket-demo-frame]');
const reset = document.querySelector<HTMLButtonElement>('[data-demo-reset]');
const loading = document.querySelector<HTMLElement>('[data-demo-loading]');

if (frame && reset) {
  let ready = false;
  let resetWhenReady = false;

  const sendReset = () => {
    frame.contentWindow?.postMessage({ source: 'picket-website', type: 'reset' }, window.location.origin);
  };

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const data = event.data as { source?: string; type?: string } | null;
    if (data?.source !== 'picket-web-demo' || data.type !== 'ready') return;
    ready = true;
    if (loading) loading.hidden = true;
    document.documentElement.dataset.picketDemoReady = 'true';
    window.dispatchEvent(new Event('picket:demo-ready'));
    if (resetWhenReady) {
      resetWhenReady = false;
      sendReset();
    }
  });

  reset.addEventListener('click', () => {
    if (ready) sendReset();
    else resetWhenReady = true;
  });

  window.setTimeout(() => {
    if (!ready && loading) loading.textContent = '示例尚未载入，请检查网络后刷新重试。';
  }, 8000);
}
