const files = import.meta.glob('../assets/**/*.webp', { eager: true, import: 'default' });
const variants = new Map(Object.entries(files).filter(([path]) => path.endsWith('-sm.webp'))
  .map(([path, small]) => [files[path.replace('-sm.webp', '.webp')], small]));

// Resolve only the original demo assets. Keep clinic uploads authoritative.
const examples = {
  '1606811971618-4486d14f3f99': 'home/konsultasi',
  '1588776814546-1ffcf47267a5': 'mirror',
  '1609840114035-3c981b782dfe': 'exam',
  '1606265752439-1f18756aa5fc': 'home/senyum',
  '1598256989800-fe5f95da9787': 'aligner',
  '1629909613654-28e377c37b09': 'alat',
  '1612277795421-9bc7706a4a34': 'dokter',
};

export function photoSource(src) {
  const id = src?.match(/^https:\/\/images\.unsplash\.com\/photo-([\da-f-]+)(?:\?|$)/)?.[1];
  return files[`../assets/${examples[id]}.webp`] || src;
}

export function photoSet(src) {
  const small = variants.get(src);
  return small ? `${small} 660w, ${src} ${src === files['../assets/home/senyum.webp'] ? 1580 : 1320}w` : undefined;
}

export function profilePhoto(avatar) {
  return avatar && !/(?:^|[./])(?:pravatar\.cc|randomuser\.me|unsplash\.com|pexels\.com)(?:[/:]|$)/i.test(avatar) ? avatar : '';
}
