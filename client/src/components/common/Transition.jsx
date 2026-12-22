import { motion, useReducedMotion } from 'motion/react';
import { change, transition } from '../../utils/motion';

// Key the feedback, never the input or the element that owns focus.
export default function Transition({ children, as = 'div', initial = 'start', ...props }) {
  const reduce = useReducedMotion();
  const Element = motion[as];
  return (
    <Element variants={change} initial={reduce ? false : initial} animate="end"
      transition={transition(reduce)} {...props}>
      {children}
    </Element>
  );
}
