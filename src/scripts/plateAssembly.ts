import { gsap } from 'gsap';

const plate = document.querySelector<HTMLElement>('[data-hero-assembly]');
const card = plate?.querySelector<HTMLElement>('[data-workbench-window]');
if (plate && card) liftWorkbench(plate, card);

function liftWorkbench(plate: HTMLElement, card: HTMLElement) {
  const motion = gsap.matchMedia();
  const finish = () => {
    plate.dataset.assemblyState = 'finished';
    card.inert = false;
  };

  motion.add('(prefers-reduced-motion: no-preference)', () => {
    // If scripts arrive late, leave the already visible preview in place.
    if (plate.dataset.assemblyState || !document.documentElement.matches('.m-enter:not(.m-enter-done, [data-motion="off"])')) {
      finish();
      return;
    }
    plate.dataset.assemblyState = 'playing';
    card.inert = true;
    gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish })
      .fromTo(card,
        { autoAlpha: 0, yPercent: 12, rotationX: 48, rotation: -3, scale: .96 },
        { autoAlpha: 1, yPercent: -1, rotationX: -2, rotation: .3, scale: 1.005, duration: .8 })
      .to(card, { yPercent: 0, rotationX: 0, rotation: 0, scale: 1, duration: .3, clearProps: 'transform,opacity,visibility' });
    return finish;
  }, plate);
  if (import.meta.hot) import.meta.hot.dispose(() => motion.revert());
}
