type Point = { x: number; y: number };

export interface BlueprintPiece {
  element: HTMLElement;
  from: Point;
  to: Point;
}

export function createPicketBlueprint(layer: HTMLElement, target: Element) {
  const bounds = target.getBoundingClientRect();
  const rect = {
    x: bounds.left + window.scrollX,
    y: bounds.top + window.scrollY,
    width: bounds.width,
    height: bounds.height,
  };
  const root = document.createElement('div');
  root.className = 'picket-blueprint';
  root.setAttribute('aria-hidden', 'true');
  Object.assign(root.style, {
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  layer.append(root);

  function add(
    className: string,
    x: number,
    y: number,
    width: number,
    height: number,
    content: string,
  ): BlueprintPiece {
    const element = document.createElement('div');
    element.className = `blueprint-piece ${className}`;
    Object.assign(element.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    element.innerHTML = content;
    root.append(element);
    return {
      element,
      from: { x: rect.x + x, y: rect.y + y + height / 2 },
      to: { x: rect.x + x + width, y: rect.y + y + height / 2 },
    };
  }

  const chrome = add(
    'blueprint-chrome', 0, 0, rect.width, 38,
    '<span class="bp-dots"><i></i><i></i><i></i></span><span class="bp-repo">orders⌄</span>',
  );
  const branch = add(
    'blueprint-branch', 0, 38, rect.width, 34,
    '<span class="bp-branch">⑂ feat/pay</span><span class="bp-tabs"><b>Git</b><b>运行 · 2</b></span>',
  );
  const summary = add(
    'blueprint-summary', 0, 72, rect.width, 32,
    '<span class="bp-summary">☑&nbsp; 已选 6/7 项 · 含部分暂存</span>',
  );

  const files = [
    ['Order.ts', 'src/service', '+28  −4'],
    ['Webhook.ts', 'src/service', '+42  −7'],
    ['pay.ts', 'src/api', '+15  −2'],
    ['retry.ts', 'src/utils', '+68  −0'],
    ['Order.test.ts', 'src/service', '+94  −0'],
    ['RELEASE_NOTES.md', '', '+18  −2'],
    ['pnpm-lock.yaml', '', '+420  −12'],
  ];
  const rowHeight = Math.max(34, Math.min(42, (rect.height - 250) / 7));
  const rows = files.map(([name, directory, stats], index) => add(
    'blueprint-row', 12, 108 + index * rowHeight, rect.width - 24, rowHeight - 3,
    `<i class="bp-checkbox"></i><span class="bp-file">${name}${directory ? `<small>${directory}</small>` : ''}</span><span class="bp-stats">${stats}</span>`,
  ));
  const localY = 112 + files.length * rowHeight;
  const local = add('blueprint-local', 12, localY, rect.width - 24, 26, '<span>⌄&nbsp; 本地保留</span>');
  const prompt = add(
    'blueprint-prompt', 12, rect.height - 105, rect.width - 24, 43,
    '<span>将 RELEASE_NOTES.md 单独拆成一次提交</span>',
  );
  const footer = add(
    'blueprint-footer', 0, rect.height - 48, rect.width, 48,
    '<span class="bp-model">⚙ Claude Sonnet 4⌄</span><span class="bp-cpush">⇧ C-Push</span>',
  );

  return { root, chrome, branch, summary, rows, local, prompt, footer };
}
