import test from 'node:test';
import assert from 'node:assert/strict';
import { slides, swipeStep, timing, transition, wrap } from '../src/utils/motion.js';

test('carousel wraps in both directions and tolerates empty or single-item data', () => {
  assert.equal(wrap(-1, 5), 4);
  assert.equal(wrap(11, 5), 1);
  assert.equal(wrap(-8, 1), 0);
  assert.equal(wrap(-8, 0), 0);
});

test('tap, jitter and vertical scroll do not change slides', () => {
  const gesture = (x, y) => swipeStep({ offset: { x, y }, velocity: { x: 900 } });
  assert.equal(gesture(0, 0), 0);
  assert.equal(gesture(10, 4), 0);
  assert.equal(gesture(60, 72), 0);
});

test('deliberate swipes follow the drag direction and allow a short flick', () => {
  const swipe = (x, speed) => swipeStep({ offset: { x, y: 2 }, velocity: { x: speed } });
  assert.equal(swipe(-48, 10), 1);
  assert.equal(swipe(48, 20), -1);
  assert.equal(swipe(18, 50), 0);
  assert.equal(swipe(18, 490), -1);
  assert.equal(slides.start(1).x, -slides.exit(1).x);
  assert.equal(slides.start(-1).x, slides.exit(1).x);
});

test('reduced motion removes staggering and animation time for every preset', () => {
  for (const duration of Object.values(timing)) {
    const reduced = transition(true, duration, 0.14);
    assert.equal(reduced.duration, 0);
    assert.equal(reduced.delay, 0);
    assert.equal(transition(false, duration).duration, duration);
  }
});
