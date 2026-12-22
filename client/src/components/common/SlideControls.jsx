import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { transition } from '../../utils/motion';

export default function SlideControls({ slider, label }) {
  const { index, length, move, reduce } = slider;
  if (length < 2) return null;
  return (
    <div className="home-controls flex items-center gap-2">
      <button type="button" aria-label={label + ' sebelumnya'} onClick={() => move(-1)}>
        <ArrowLeft aria-hidden="true" size={19} />
      </button>
      <button type="button" aria-label={label + ' berikutnya'} onClick={() => move(1)}>
        <ArrowRight aria-hidden="true" size={19} />
      </button>
      <span className="ml-3 flex items-center gap-3 text-sm font-semibold tabular-nums" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
        <span className="home-track h-0.5 w-16">
          <motion.span className="block h-full origin-left bg-brand-600" initial={false}
            animate={{ scaleX: (index + 1) / length }} transition={transition(reduce)} />
        </span>
        {String(length).padStart(2, '0')}
      </span>
    </div>
  );
}
