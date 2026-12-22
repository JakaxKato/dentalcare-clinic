import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Expand, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import useCarousel from '../../hooks/useCarousel';
import SlideControls from '../../components/common/SlideControls';
import { timing, transition, wrap, slides } from '../../utils/motion';
import { Photo } from './ClinicUI';
import room from '../../assets/home/perawatan.webp';
import consultation from '../../assets/home/konsultasi.webp';
import mirror from '../../assets/mirror.webp';
import film from '../../assets/rontgen.webp';
import model from '../../assets/layanan.webp';

const views = [
  [consultation, 'Konsultasi sebelum perawatan', 'Dokter berdiskusi dengan pengunjung di kursi perawatan'],
  [room, 'Ruang perawatan', 'Kursi perawatan gigi dengan lampu periksa di dekat jendela'],
  [mirror, 'Alat pemeriksaan', 'Kaca mulut untuk melihat permukaan gigi'],
  [film, 'Pemeriksaan hasil rontgen', 'Dokter meninjau foto rontgen gigi'],
  [model, 'Penjelasan perawatan', 'Model gigi sebagai alat bantu saat konsultasi'],
];

// Project the centered dialog photo back onto the selected, cropped thumbnail.
function thumbnailBounds(stage) {
  const rect = stage.getBoundingClientRect();
  const img = stage.querySelector('[tabindex="0"] img');
  const ratio = img.naturalWidth / img.naturalHeight || 1.5;
  const height = Math.min(innerHeight * .66, innerWidth * .65);
  const width = Math.min(innerWidth * .92, 1120);
  const scale = Math.max(rect.width / ratio, rect.height) / Math.min(height, width / ratio);
  const dx = Math.max(0, (width - rect.width / scale) / 2);
  const dy = Math.max(0, (height - rect.height / scale) / 2);
  return {
    y: rect.top + rect.height / 2 - innerHeight / 2, scale,
    clipPath: 'inset(' + dy + 'px ' + dx + 'px round ' + 16 / scale + 'px)',
  };
}

function Expanded({ slider, dismiss, origin, stage }) {
  const ref = useRef(null);
  const [src, label, alt] = views[slider.index];
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const fade = {
    initial: slider.reduce ? false : { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: transition(slider.reduce),
  };
  return (
    <dialog ref={ref} aria-label="Galeri diperbesar"
      className="m-auto w-[min(92vw,70rem)] max-w-none overflow-visible bg-transparent text-white backdrop:bg-transparent"
      onCancel={e => { e.preventDefault(); dismiss(); }}
      onClick={e => { if (e.target === ref.current) dismiss(); }}
      onKeyDown={slider.keys}>
      <motion.div {...fade} aria-hidden="true" className="fixed inset-0 -z-10 bg-black/90" onClick={dismiss} />
      <motion.div {...fade} className="mb-3 flex items-center justify-between">
        <p aria-live="polite">{label}</p>
        <button className="grid h-11 w-11 shrink-0 place-items-center" aria-label="Tutup galeri" onClick={dismiss}><X /></button>
      </motion.div>
      <motion.div initial={slider.reduce ? false : origin}
        animate={{ y: 0, scale: 1, clipPath: 'inset(0px 0px round 0px)' }}
        variants={{ collapse: () => stage.current ? thumbnailBounds(stage.current) : origin }}
        exit={slider.reduce ? undefined : 'collapse'} transition={transition(slider.reduce)}>
        <motion.div {...slider.drag} className="relative h-[min(66dvh,65vw)] overflow-hidden">
          <AnimatePresence initial={false} custom={slider.direction}>
            <motion.div key={src} className="absolute inset-0" variants={slides} custom={slider.direction}
              initial={slider.reduce ? false : 'start'} animate="end" exit={slider.reduce ? undefined : 'exit'}
              transition={transition(slider.reduce)}>
              <Photo src={src} alt={alt} loading="eager" sizes="90vw" className="pointer-events-none !object-contain" />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </motion.div>
      <motion.div {...fade} className="mt-3 flex justify-center"><SlideControls label="Gambar" slider={slider} /></motion.div>
    </dialog>
  );
}

export default function Gallery() {
  const slider = useCarousel(views.length);
  const { index, move, reduce } = slider;
  const stage = useRef(null);
  const dragging = useRef(false);
  const focusActive = () => stage.current?.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  useEffect(() => {
    if (stage.current?.contains(document.activeElement)) focusActive();
  }, [index]);
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="clinic-section visit-gallery overflow-clip" aria-labelledby="visit-gallery"
      aria-roledescription="karusel" onKeyDown={expanded ? undefined : slider.keys}>
      <div className="container-app mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id="visit-gallery" className="clinic-heading !m-0">Saat Anda <em>berkunjung</em></h2>
        <SlideControls label="Foto" slider={slider} />
      </div>
      <motion.div {...slider.drag} ref={stage} className="gallery-stage"
        onPointerDownCapture={() => { dragging.current = false; }}
        onDragStart={() => { dragging.current = true; }}>
        {views.map(([src, label, alt], i) => {
          const offset = wrap(i - index + 2, views.length) - 2;
          const active = offset === 0;
          const dist = Math.abs(offset);
          return (
            <motion.button key={src} type="button" tabIndex={active ? 0 : -1}
              aria-label={active ? 'Perbesar foto ' + label : 'Lihat foto ' + label}
              aria-hidden={dist > 1} className="gallery-pane"
              style={{ zIndex: 4 - dist, pointerEvents: dist > 1 ? 'none' : 'auto' }}
              initial={false}
              animate={{ x: offset * 88 + '%', scale: 1 - dist * .17, rotateY: -offset * 16,
                opacity: active ? 1 : dist > 1 ? 0 : .72 }}
              transition={transition(reduce || dist > 1, timing.gallery)}
              onClick={(event) => {
                if (event.detail && dragging.current) return;
                if (active) setExpanded(thumbnailBounds(stage.current));
                else move(offset);
              }}>
              <Photo src={src} alt={alt} sizes="(max-width: 768px) 80vw, 58vw" className="pointer-events-none" />
              {active && <span className="absolute bottom-4 right-4 grid h-11 w-11 place-items-center rounded-full bg-stone-950/80 text-white"><Expand size={19} /></span>}
            </motion.button>
          );
        })}
      </motion.div>
      <div className="container-app mt-6 text-center">
        <p className="font-semibold" aria-live="polite">{views[index][1]}</p>
        <p className="clinic-muted mt-1">Foto ilustrasi tahapan kunjungan.</p>
      </div>
      <AnimatePresence onExitComplete={focusActive}>
        {expanded && <Expanded stage={stage} origin={expanded} slider={slider} dismiss={() => setExpanded(false)} />}
      </AnimatePresence>
    </section>
  );
}
