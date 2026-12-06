import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workbench } from '../picket/src/features/workbench/Workbench';
import { createBrowserBackend, createWorkbench, logs } from './scenario';
import './demo.css';

const query = new URLSearchParams(location.search);
const requestedTheme = query.get('theme');
const theme = requestedTheme === 'light' || requestedTheme === 'dark' ? requestedTheme : 'system';
const capture = query.has('capture');

function Demo() {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [initialState] = useState(() => createWorkbench(theme, query.get('glass') === '1'));
  const [backend] = useState(() => createBrowserBackend((process) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLines(process ? [...logs, ...(process.status === 'exited' ? ['[exit] 0'] : [])] : []);
    if (!dialog.current?.open) dialog.current?.showModal();
  }));
  useEffect(() => { document.documentElement.dataset.demoReady = '1'; }, []);
  return (
    <>
      {!capture && <header className="demo-identification"><span>Picket · 网页演示（仅使用示例数据）</span><a href="./">重置演示</a></header>}
      <Workbench initialState={initialState} backend={backend} />
      <dialog ref={dialog} className="simulation-log" aria-labelledby="log-title" onClose={() => returnFocus.current?.focus()}>
        <header><h1 id="log-title">模拟日志</h1><button type="button" autoFocus onClick={() => dialog.current?.close()}>关闭</button></header>
        <pre>{lines.join('\n') || '先启动示例服务。'}</pre>
      </dialog>
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing demo root');
createRoot(root).render(<Demo />);
