import { gsap } from 'gsap';
import { createPicketBlueprint, type BlueprintPiece } from './picketBlueprint';

type CursorName = 'align' | 'type' | 'layout';
type Point = { x: number; y: number };
type PageRect = { x: number; y: number; width: number; height: number };

const minimumJerk = (value: number) => value * value * value * (10 - 15 * value + 6 * value * value);
const pageRect = (element: Element): PageRect => {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left + window.scrollX,
    y: rect.top + window.scrollY,
    width: rect.width,
    height: rect.height,
  };
};

const rootCandidate = document.querySelector<HTMLElement>('[data-assembly-root]');

if (rootCandidate) {
  const root = rootCandidate;
  const media = gsap.matchMedia();

  media.add('(prefers-reduced-motion: no-preference)', () => {
    let timeline: gsap.core.Timeline | undefined;
    let fallbackTimer = 0;
    let disposed = false;
    let finished = false;
    const dynamicElements: HTMLElement[] = [];
    const originalLines = new Map<HTMLElement, string>();
    const cursorPositions = new Map<CursorName, Point>();

    const content = root.querySelector<HTMLElement>('[data-assembly-content]')!;
    const layer = root.querySelector<HTMLElement>('.assembly-layer')!;
    const skip = root.querySelector<HTMLButtonElement>('[data-assembly-skip]')!;
    const targets = [...root.querySelectorAll<HTMLElement>('[data-assemble]')];
    const cursors = new Map<CursorName, HTMLElement>(
      [...root.querySelectorAll<HTMLElement>('[data-assembly-cursor]')]
        .map((element) => [element.dataset.assemblyCursor as CursorName, element]),
    );

    function finish() {
      if (finished) return;
      finished = true;
      window.clearTimeout(fallbackTimer);
      content.inert = false;
      root.classList.remove('is-assembling');
      root.classList.add('is-assembly-complete');
      gsap.set(targets, { clearProps: 'all' });
      for (const [line, text] of originalLines) line.textContent = text;
      for (const element of dynamicElements) element.remove();
      for (const cursor of cursors.values()) cursor.classList.remove('is-pressed');
      gsap.set([
        ...root.querySelectorAll('[data-assembly-ruler]'),
        ...cursors.values(),
        skip,
      ], { clearProps: 'all' });
    }

    function makeGuide(axis: 'vertical' | 'horizontal', position: number): HTMLElement {
      const guide = document.createElement('div');
      guide.className = `assembly-guide is-${axis}`;
      if (axis === 'vertical') guide.style.left = `${Math.round(position)}px`;
      else guide.style.top = `${Math.round(position)}px`;
      layer.append(guide);
      dynamicElements.push(guide);
      gsap.set(guide, {
        autoAlpha: 0,
        scaleX: axis === 'horizontal' ? 0 : 1,
        scaleY: axis === 'vertical' ? 0 : 1,
        transformOrigin: '0 0',
      });
      return guide;
    }

    function makeFrame(rect: PageRect, fill = false): HTMLElement {
      const frame = document.createElement('div');
      frame.className = `assembly-selection${fill ? ' is-fill' : ''}`;
      Object.assign(frame.style, {
        left: `${rect.x - 7}px`,
        top: `${rect.y - 7}px`,
        width: `${rect.width + 14}px`,
        height: `${rect.height + 14}px`,
      });
      frame.innerHTML = '<i></i><i></i><i></i><i></i>';
      layer.append(frame);
      dynamicElements.push(frame);
      gsap.set(frame, { autoAlpha: 0 });
      return frame;
    }

    function press(name: CursorName, at: number, pressed: boolean) {
      if (!timeline) return;
      const cursor = cursors.get(name)!;
      timeline.call(() => cursor.classList.toggle('is-pressed', pressed), undefined, at);
      timeline.to(cursor, { scale: pressed ? 0.82 : 1, duration: 0.14 }, at);
    }

    function moveCursor(name: CursorName, to: Point, at: number, duration: number, bendScale = 1) {
      if (!timeline) return;
      const cursor = cursors.get(name)!;
      const from = cursorPositions.get(name)!;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy) || 1;
      const bend = Math.min(46, length * 0.075) * bendScale * (at % 2 > 1 ? -1 : 1);
      const control = {
        x: (from.x + to.x) / 2 - (dy / length) * bend,
        y: (from.y + to.y) / 2 + (dx / length) * bend,
      };
      const progress = { value: 0 };
      timeline.to(progress, {
        value: 1,
        duration,
        ease: 'none',
        onUpdate: () => {
          const t = minimumJerk(progress.value);
          const inverse = 1 - t;
          gsap.set(cursor, {
            x: inverse * inverse * from.x + 2 * inverse * t * control.x + t * t * to.x,
            y: inverse * inverse * from.y + 2 * inverse * t * control.y + t * t * to.y,
          });
        },
      }, at);
      cursorPositions.set(name, to);
    }

    function moveToElement(
      name: CursorName,
      element: Element,
      at: number,
      duration: number,
      xRatio = 0.5,
      yRatio = 0.5,
    ) {
      const rect = pageRect(element);
      moveCursor(name, { x: rect.x + rect.width * xRatio, y: rect.y + rect.height * yRatio }, at, duration);
    }

    function clickReveal(name: CursorName, target: Element, at: number) {
      if (!timeline) return;
      const frame = makeFrame(pageRect(target));
      moveToElement(name, target, at, 0.65, 0.18, 0.55);
      timeline.set(frame, { autoAlpha: 1 }, at + 0.58);
      press(name, at + 0.62, true);
      timeline.to(target, { autoAlpha: 1, y: 0, duration: 0.32 }, at + 0.78);
      press(name, at + 0.92, false);
      timeline.to(frame, { autoAlpha: 0, duration: 0.35 }, at + 1.02);
    }

    function dragGuide(
      guide: HTMLElement,
      name: CursorName,
      from: Point,
      to: Point,
      axis: 'vertical' | 'horizontal',
      at: number,
      duration: number,
    ) {
      if (!timeline) return;
      moveCursor(name, from, at, 0.6);
      press(name, at + 0.58, true);
      timeline.set(guide, { autoAlpha: 1 }, at + 0.62);
      timeline.to(guide, {
        scaleX: axis === 'horizontal' ? 1 : undefined,
        scaleY: axis === 'vertical' ? 1 : undefined,
        duration,
        ease: 'power1.inOut',
      }, at + 0.62);
      moveCursor(name, to, at + 0.62, duration, 0.25);
      press(name, at + 0.62 + duration, false);
    }

    function dragFrame(name: CursorName, target: Element, at: number, duration: number, reveal = true) {
      if (!timeline) return;
      const rect = pageRect(target);
      const frame = makeFrame(rect, true);
      const start = { x: rect.x - 7, y: rect.y - 7 };
      const end = { x: rect.x + rect.width + 7, y: rect.y + rect.height + 7 };
      const cursor = cursors.get(name)!;
      moveCursor(name, start, at - 0.7, 0.7);
      press(name, at - 0.12, true);
      timeline.set(frame, { autoAlpha: 1, width: 0, height: 0 }, at);
      const progress = { value: 0 };
      timeline.to(progress, {
        value: 1,
        duration,
        ease: 'none',
        onUpdate: () => {
          const t = minimumJerk(progress.value);
          const x = start.x + (end.x - start.x) * t;
          const y = start.y + (end.y - start.y) * t;
          gsap.set(cursor, { x, y });
          gsap.set(frame, {
            width: Math.max(0, x - start.x),
            height: Math.max(0, y - start.y),
          });
        },
      }, at);
      cursorPositions.set(name, end);
      press(name, at + duration, false);
      if (reveal) timeline.to(target, { autoAlpha: 1, y: 0, duration: 0.38 }, at + duration + 0.08);
      timeline.to(frame, { autoAlpha: 0, duration: 0.5 }, at + duration + 0.22);
    }

    function typeLine(line: HTMLElement, startAt: number, lineIndex: number): number {
      if (!timeline) return startAt;
      const activeTimeline = timeline;
      const characters = [...line.querySelectorAll<HTMLElement>('.assembly-char')];
      const cursor = cursors.get('type')!;
      const caret = document.createElement('div');
      caret.className = 'assembly-caret';
      layer.append(caret);
      dynamicElements.push(caret);
      gsap.set(caret, { autoAlpha: 0 });
      let time = startAt;
      let lastPoint = cursorPositions.get('type')!;

      characters.forEach((character, index) => {
        const previous = line.textContent?.[index - 1] ?? '';
        const noise = (Math.sin((index + 1) * 12.9898 + lineIndex * 31.7) + 1) / 2;
        let gap = index === 0 ? 0 : 0.045 + noise * 0.065;
        if (previous === ' ') gap += 0.08;
        if (/[，。！？,.!?]/.test(previous)) gap += 0.16;
        time += gap;
        const rect = pageRect(character);
        const point = { x: rect.x + rect.width + 7, y: rect.y + rect.height * 0.7 };
        activeTimeline.set(cursor, point, time);
        activeTimeline.set(caret, {
          autoAlpha: 1,
          x: rect.x + rect.width + 1,
          y: rect.y + 5,
          height: Math.max(18, rect.height - 10),
        }, time);
        activeTimeline.to(character, { autoAlpha: 1, y: 0, duration: 0.035 }, time);
        lastPoint = point;
      });
      cursorPositions.set('type', lastPoint);
      timeline.to(caret, { autoAlpha: 0, duration: 0.25 }, time + 0.25);
      return time + 0.25;
    }

    function start() {
      if (disposed || finished || timeline) return;
      root.classList.add('is-assembling');
      content.inert = true;

      const brand = root.querySelector<HTMLElement>('[data-assemble="brand"]')!;
      const nav = root.querySelector<HTMLElement>('.site-nav')!;
      const title = root.querySelector<HTMLElement>('[data-assemble="title"]')!;
      const description = root.querySelector<HTMLElement>('[data-assemble="description"]')!;
      const actions = root.querySelector<HTMLElement>('[data-assemble="actions"]')!;
      const details = [...root.querySelectorAll<HTMLElement>('[data-assemble="detail"]')];
      const toolbar = root.querySelector<HTMLElement>('[data-assemble="demo-toolbar"]')!;
      const demoCard = root.querySelector<HTMLElement>('.picket-demo')!;
      const workbench = root.querySelector<HTMLElement>('[data-assemble="workbench"]')!;
      const lines = [...root.querySelectorAll<HTMLElement>('[data-type-line]')];

      for (const line of lines) {
        const text = line.textContent ?? '';
        originalLines.set(line, text);
        line.replaceChildren(...Array.from(text).map((character) => {
          const span = document.createElement('span');
          span.className = 'assembly-char';
          span.textContent = character;
          return span;
        }));
      }

      const characters = [...root.querySelectorAll<HTMLElement>('.assembly-char')];
      gsap.set([brand, nav], { autoAlpha: 0, y: -6 });
      gsap.set(characters, { autoAlpha: 0, y: 3 });
      gsap.set([description, actions, toolbar, ...details], { autoAlpha: 0, y: 10 });
      gsap.set(workbench, { autoAlpha: 0, y: 8 });
      gsap.set(skip, { autoAlpha: 0, y: -5 });
      gsap.set([...root.querySelectorAll('[data-assembly-ruler]')], { autoAlpha: 0 });

      const titleRect = pageRect(title);
      const toolbarRect = pageRect(toolbar);
      const initialPositions: Record<CursorName, Point> = {
        align: { x: window.innerWidth * 0.55 + window.scrollX, y: 92 + window.scrollY },
        type: { x: titleRect.x + titleRect.width + 80, y: titleRect.y + 30 },
        layout: { x: Math.max(24, toolbarRect.x - 70), y: toolbarRect.y - 50 },
      };
      for (const [name, point] of Object.entries(initialPositions) as [CursorName, Point][]) {
        cursorPositions.set(name, point);
        gsap.set(cursors.get(name)!, { ...point, autoAlpha: 0, scale: 0.85 });
      }

      timeline = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish });
      timeline.to([...root.querySelectorAll('[data-assembly-ruler]')], { autoAlpha: 0.85, duration: 0.45 }, 0);
      timeline.to([...cursors.values()], { autoAlpha: 1, scale: 1, duration: 0.35, stagger: 0.1 }, 0.25);
      timeline.to(skip, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.45);

      const verticalGuide = makeGuide('vertical', pageRect(brand).x);
      dragGuide(
        verticalGuide,
        'align',
        { x: pageRect(brand).x, y: 100 + window.scrollY },
        { x: pageRect(brand).x, y: 285 + window.scrollY },
        'vertical',
        0.55,
        0.85,
      );
      const horizontalGuide = makeGuide('horizontal', titleRect.y + titleRect.height + 12);
      dragGuide(
        horizontalGuide,
        'layout',
        { x: Math.max(40, titleRect.x - 30), y: titleRect.y + titleRect.height + 12 },
        { x: titleRect.x + titleRect.width * 0.45, y: titleRect.y + titleRect.height + 12 },
        'horizontal',
        0.7,
        0.85,
      );

      clickReveal('align', brand, 1.7);
      clickReveal('align', nav, 2.85);
      dragFrame('layout', demoCard, 2.9, 1.2, false);
      timeline.to(toolbar, { autoAlpha: 1, y: 0, duration: 0.3 }, 4.1);

      const blueprint = createPicketBlueprint(layer, workbench);
      dynamicElements.push(blueprint.root);
      const blueprintPieces = [
        blueprint.chrome,
        blueprint.branch,
        blueprint.summary,
        ...blueprint.rows,
        blueprint.local,
        blueprint.prompt,
        blueprint.footer,
      ];
      gsap.set(blueprint.root, { autoAlpha: 0 });
      gsap.set(blueprintPieces.map((piece) => piece.element), {
        autoAlpha: 0,
        clipPath: 'inset(0 100% 0 0)',
      });
      timeline.set(blueprint.root, { autoAlpha: 1 }, 4.1);

      const assemblePiece = (piece: BlueprintPiece, at: number, duration: number) => {
        timeline!.to(piece.element, {
          autoAlpha: 1,
          clipPath: 'inset(0 0% 0 0)',
          duration,
          ease: 'power1.inOut',
        }, at);
        moveCursor('layout', piece.to, at, duration, 0.2);
      };
      moveCursor('layout', blueprint.chrome.from, 4.3, 0.35);
      press('layout', 4.6, true);
      assemblePiece(blueprint.chrome, 4.65, 0.3);
      assemblePiece(blueprint.branch, 4.95, 0.3);
      assemblePiece(blueprint.summary, 5.25, 0.25);
      blueprint.rows.forEach((piece, index) => {
        timeline!.to(piece.element, {
          autoAlpha: 1,
          clipPath: 'inset(0 0% 0 0)',
          duration: 0.28,
          ease: 'power1.inOut',
        }, 5.5 + index * 0.09);
      });
      moveCursor('layout', blueprint.rows.at(-1)!.to, 5.5, 0.75, 0.35);
      timeline.to(blueprint.local.element, { autoAlpha: 1, clipPath: 'inset(0 0% 0 0)', duration: 0.2 }, 6.12);
      assemblePiece(blueprint.prompt, 6.25, 0.3);
      assemblePiece(blueprint.footer, 6.55, 0.3);
      press('layout', 6.85, false);
      timeline.set(blueprint.root, { autoAlpha: 0 }, 6.85);
      timeline.to(workbench, { autoAlpha: 1, y: 0, duration: 0.3 }, 6.92);

      lines.forEach((line, index) => {
        const firstCharacter = line.querySelector<HTMLElement>('.assembly-char')!;
        if (index === 0) {
          const rect = pageRect(firstCharacter);
          moveCursor('type', { x: rect.x + 7, y: rect.y + rect.height * 0.7 }, 1.95, 0.7);
        }
      });
      let typeTime = typeLine(lines[0]!, 2.65, 0);
      for (const [index, line] of [...lines.entries()].slice(1)) {
        const firstCharacter = line.querySelector<HTMLElement>('.assembly-char')!;
        const rect = pageRect(firstCharacter);
        moveCursor('type', { x: rect.x + 7, y: rect.y + rect.height * 0.7 }, typeTime, 0.38);
        typeTime = typeLine(line, typeTime + 0.38, index + 1);
      }
      clickReveal('type', description, typeTime + 0.15);
      const actionsAt = Math.max(5.75, typeTime + 1.0);
      timeline.to(actions, { autoAlpha: 1, y: 0, duration: 0.55 }, actionsAt);
      timeline.to(details, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.2 }, actionsAt + 0.35);

      timeline.to([...cursors.values()], { autoAlpha: 0, y: '-=12', duration: 0.55, stagger: 0.08 }, 7.8);
      timeline.to([verticalGuide, horizontalGuide, ...root.querySelectorAll('[data-assembly-ruler]')], { autoAlpha: 0, duration: 0.6 }, 7.9);
      timeline.to(skip, { autoAlpha: 0, duration: 0.3 }, 8.05);
      timeline.to({}, { duration: 0.35 }, 8.2);
    }

    const skipHandler = () => timeline?.progress(1);
    skip.addEventListener('click', skipHandler);
    const readyHandler = () => start();
    window.addEventListener('picket:demo-ready', readyHandler, { once: true });
    if (document.documentElement.dataset.picketDemoReady === 'true') start();
    else fallbackTimer = window.setTimeout(start, 4000);

    return () => {
      disposed = true;
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('picket:demo-ready', readyHandler);
      skip.removeEventListener('click', skipHandler);
      timeline?.kill();
      finish();
      root.classList.remove('is-assembly-complete');
    };
  });

  media.add('(prefers-reduced-motion: reduce)', () => {
    root.classList.add('is-assembly-complete');
    return () => root.classList.remove('is-assembly-complete');
  });
}
