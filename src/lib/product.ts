import build from '../../public/picket-demo/build-info.json';

export const version = build.version;
export const releases = 'https://github.com/dpbs-715/Picket/releases/latest';
export const publicUrl = (file: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${file}`;

export const workbenchPreviews = Object.fromEntries((['light', 'dark'] as const).flatMap((tone) =>
  (['solid', 'glass'] as const).map((material) => {
    const { desktop, mobile } = build.previews[tone][material];
    const asset = (image: typeof desktop) => ({ ...image, src: publicUrl(`picket-demo/${image.file}`) });
    return [`${tone}-${material}`, { desktop: asset(desktop), mobile: asset(mobile) }] as const;
  }),
));