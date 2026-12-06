import build from '../../public/picket-demo/build-info.json';
import type { SiteLocale } from './siteCopy';

export const version = build.version;
export const repository = 'https://github.com/dpbs-715/Picket';
export const releases = `${repository}/releases/latest`;
export const publicUrl = (file: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${file}`;
export const demoEntry = publicUrl(`picket-demo/${build.entry}`);

export function workbenchPreviews(locale: SiteLocale) {
  return Object.fromEntries((['light', 'dark'] as const).flatMap((tone) =>
    (['solid', 'glass'] as const).map((material) => {
      const { desktop, mobile } = build.previews[locale][tone][material];
      const asset = (image: typeof desktop) => ({ ...image, src: publicUrl(`picket-demo/${image.file}`) });
      return [`${tone}-${material}`, { desktop: asset(desktop), mobile: asset(mobile) }] as const;
    }),
  ));
}
