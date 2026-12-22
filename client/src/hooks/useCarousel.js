import { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { swipeStep, wrap } from '../utils/motion';

export default function useCarousel(length) {
  const reduce = useReducedMotion();
  const [{ page, direction }, setSlide] = useState({ page: 0, direction: 1 });
  const index = wrap(page, length);
  const move = (by) => {
    if (!by || length < 2) return;
    setSlide((s) => ({ page: s.page + by, direction: Math.sign(by) }));
  };
  const keys = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || length < 2) return;
    const steps = { ArrowRight: 1, ArrowLeft: -1, Home: -index, End: length - 1 - index };
    if (!Object.hasOwn(steps, event.key)) return;
    event.preventDefault();
    move(steps[event.key]);
  };
  return {
    page, index, direction, length, move, reduce, keys,
    drag: {
      drag: length > 1 ? 'x' : false,
      dragConstraints: { left: 0, right: 0 },
      dragElastic: reduce ? 0 : 0.22,
      dragMomentum: false,
      dragTransition: { bounceStiffness: 550, bounceDamping: 50 },
      onDragEnd: (_, gesture) => move(swipeStep(gesture)),
      style: { touchAction: 'pan-y pinch-zoom' },
    },
  };
}
