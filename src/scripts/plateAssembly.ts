import { gsap } from 'gsap';

const plate = document.querySelector<HTMLElement>('[data-hero-assembly]');
const mount = plate?.querySelector<HTMLElement>('[data-workbench-window]');
const image = mount?.querySelector<HTMLImageElement>('img');
const ink = plate?.querySelector<SVGPathElement>('[data-assembly-ink]');

if (plate && mount && image && ink) {
  const start = () => void image.decode().then(() => registerWorkbench(plate, mount, image, ink)).catch(() => {});
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

function registerWorkbench(plate: HTMLElement, mount: HTMLElement, image: HTMLImageElement, ink: SVGPathElement) {
  const motion = gsap.matchMedia();
  let played = false;
  motion.add('(prefers-reduced-motion: no-preference)', () => {
    if (played) return;
    played = true;

    const slices = [
      { clip: 'inset(0 0 79% 0)', x: -16, y: -16 },
      { clip: 'inset(21% 0 13% 0)', x: 18, y: -2 },
      { clip: 'inset(87% 0 0 0)', x: -6, y: 13 },
    ].map(({ clip, x, y }) => {
      const part = document.createElement('span');
      part.className = 'window-slice';
      part.setAttribute('aria-hidden', 'true');
      part.style.clipPath = clip;
      part.style.backgroundImage = `url(${JSON.stringify(image.currentSrc)})`;
      mount.append(part);
      gsap.set(part, { x, y });
      return part;
    });

    const finish = () => {
      image.style.removeProperty('opacity');
      slices.forEach((part) => part.remove());
      ink.style.removeProperty('stroke-dasharray');
      ink.style.removeProperty('stroke-dashoffset');
      plate.dataset.assemblyState = 'finished';
      document.removeEventListener('picket-appearance-change', settle);
    };
    const timeline = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: finish });
    function settle() { timeline.progress(1); }
    document.addEventListener('picket-appearance-change', settle, { once: true });
    plate.dataset.assemblyState = 'playing';
    gsap.set(image, { opacity: 0 });
    const length = ink.getTotalLength();
    timeline.fromTo(ink, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: .92, ease: 'power2.inOut' }, 0);
    slices.forEach((part, index) => timeline.to(part, { x: 0, y: 0, duration: .66 }, index * .12));
    return finish;
  }, plate);
  if (import.meta.hot) import.meta.hot.dispose(() => motion.revert());
}
