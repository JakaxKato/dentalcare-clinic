export const ease = [0.16, 1, 0.3, 1];
export const timing = { feedback: 0.14, change: 0.24, layout: 0.36, gallery: 0.46, portrait: 0.76 };

export function transition(reduced, duration = timing.change, delay = 0) {
  return { type: 'tween', ease, duration: reduced ? 0 : duration, delay: reduced ? 0 : delay };
}

export const reveal = {
  start: { opacity: 0.35, y: 12 },
  end: { opacity: 1, y: 0 },
};

export const change = {
  start: { opacity: 0.6, y: 5 },
  end: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -3, transition: { duration: timing.feedback } },
};

export const slides = {
  start: (direction) => ({ opacity: 0, x: direction * 42 }),
  end: { opacity: 1, x: 0 },
  exit: (direction) => ({ opacity: 0, x: -direction * 42, transition: { duration: timing.feedback } }),
};

export function wrap(index, length) {
  return length > 0 ? ((index % length) + length) % length : 0;
}

export function swipeStep({ offset, velocity }) {
  if (Math.abs(offset.x) <= Math.abs(offset.y) || Math.abs(offset.x) < 12) return 0;
  return Math.abs(offset.x) >= 44 || Math.abs(velocity.x) >= 450 ? -Math.sign(offset.x) : 0;
}
