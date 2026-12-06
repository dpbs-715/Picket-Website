import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workbench } from '../picket/src/features/workbench/Workbench';
import { createBrowserBackend, createWorkbench, logs } from './scenario';
import { demoCopy } from './copy';
import './demo.css';

const query = new URLSearchParams(location.search);
const requestedTheme = query.get('theme');
const theme = requestedTheme === 'light' || requestedTheme === 'dark' ? requestedTheme : 'system';
const locale = query.get('locale') === 'zh' ? 'zh' : 'en';
const text = demoCopy[locale];
const standalone = !query.has('capture') && !query.has('embed');
document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
document.title = text.title;

function Demo() {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [initialState] = useState(() => createWorkbench({ theme, liquidGlass: query.get('glass') === '1', locale }));
  const [backend] = useState(() => createBrowserBackend(locale, (process) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLines(process ? [...logs, ...(process.status === 'exited' ? ['[exit] 0'] : [])] : []);
    if (!dialog.current?.open) dialog.current?.showModal();
  }));
  useEffect(() => { document.documentElement.dataset.demoReady = '1'; }, []);
  return (
    <>
      {standalone && <header className="demo-identification"><span>{text.banner}</span><a href={location.pathname + location.search}>{text.reset}</a></header>}
      <Workbench initialState={initialState} backend={backend} />
      <dialog ref={dialog} className="simulation-log" aria-labelledby="log-title" onClose={() => returnFocus.current?.focus()}>
        <header><h1 id="log-title">{text.logs}</h1><button type="button" autoFocus onClick={() => dialog.current?.close()}>{text.close}</button></header>
        <pre>{lines.join('\n') || text.startFirst}</pre>
      </dialog>
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing demo root');
createRoot(root).render(<Demo />);
