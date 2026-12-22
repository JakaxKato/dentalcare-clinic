import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight, Clock3, MapPin, MessageCircle } from "lucide-react";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useClinic } from "../../context/ClinicContext";
import { CLINIC } from "../../config/clinic";
import { BookingLink } from "./ClinicUI";
import { timing, transition, reveal } from "../../utils/motion";
import { photoSet } from "../../utils/photography";
import smile from "../../assets/home/senyum.webp";

function ClinicInfo({ settings, whatsappUrl }) {
  return (
    <aside aria-label="Informasi klinik" className="border-b border-stone-900/10 bg-brand-50/60 dark:border-white/10 dark:bg-stone-900">
      <div className="container-app home-info">
        <Link to="/contact">
          <MapPin aria-hidden="true" />
          <div>
            <p>Lokasi klinik <ArrowUpRight aria-hidden="true" /></p>
            <span>{settings.address || `${CLINIC.address.primary.label} & ${CLINIC.address.secondary.label.replace(/^Cabang /, "")}`}</span>
          </div>
        </Link>
        <div>
          <Clock3 aria-hidden="true" />
          <div>
            <p>Jam praktik</p>
            <span className="whitespace-pre-line">{settings.operatingHours || CLINIC.hours.summary}</span>
          </div>
        </div>
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden="true" />
          <div>
            <p>Hubungi via WhatsApp <ArrowUpRight aria-hidden="true" /></p>
            <span>{settings.phone || CLINIC.phoneDisplay}</span>
          </div>
        </a>
      </div>
    </aside>
  );
}


export default function HomeHero({ whatsappUrl }) {
  const { settings } = useClinic();
  const scene = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 26]);
  const enter = (step) => ({
    variants: reveal, initial: reduce ? false : "start", animate: "end",
    transition: transition(reduce, timing.gallery, step * 0.07),
  });
  return (
    <>
      <section className="home-hero" ref={scene} aria-labelledby="home-title">
        <div className="home-intro">
          <h1 id="home-title">
            <motion.span className="block" {...enter(0)}>Senyum sehat</motion.span>{" "}
            <motion.em className="block" {...enter(1)}>untuk keluarga.</motion.em>
          </h1>
          <motion.p {...enter(2)} className="clinic-copy">
            Temukan perawatan gigi untuk Anda dan si kecil di {settings.clinicName || CLINIC.shortName}, Bandung.
            Pilih dokter dan jadwal yang sesuai.
          </motion.p>
          <motion.div {...enter(3)} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 sm:mt-9">
            <BookingLink />
            <a href="#layanan" className="clinic-link py-3">Lihat layanan <ArrowDown aria-hidden="true" size={18} /></a>
          </motion.div>
        </div>
        <div className="hero-window">
          <motion.div style={{ y: reduce ? 0 : y }} className="absolute inset-x-0 -top-7 bottom-0">
            <motion.img
              src={smile} srcSet={photoSet(smile)} sizes="(min-width: 768px) 50vw, 100vw"
              alt="Potret ilustrasi perempuan tersenyum di antara dedaunan"
              width="1580" height="1053"
              fetchpriority="high"
              initial={reduce ? false : { scale: 1.07, opacity: 0.82 }}
              animate={{ scale: 1, opacity: 1 }} transition={transition(reduce, timing.portrait)} />
          </motion.div>
        </div>
      </section>
      <ClinicInfo settings={settings} whatsappUrl={whatsappUrl} />
    </>
  );
}
