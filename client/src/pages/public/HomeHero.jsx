import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays,
  Clock3, MapPin, MessageCircle,
} from "lucide-react";
import { CLINIC } from "../../config/clinic";
import { useClinic } from "../../context/ClinicContext";
import smile from "../../assets/home/senyum.webp";
import reception from "../../assets/home/studio.webp";
import treatment from "../../assets/home/perawatan.webp";

const gallery = [
  { src: smile, alt: "Pasien tersenyum saat berkonsultasi di kursi perawatan" },
  { src: reception, alt: "Ruang tunggu dan meja resepsionis" },
  { src: treatment, alt: "Ruang perawatan gigi dengan jendela menghadap taman" },
];

export function SlideControls({ index, total, label, onChange }) {
  if (total < 2) return null;
  return (
    <div className="home-controls flex items-center gap-2">
      <button type="button" aria-label={`${label} sebelumnya`} onClick={() => onChange((index + total - 1) % total)}>
        <ArrowLeft aria-hidden="true" size={19} />
      </button>
      <button type="button" aria-label={`${label} berikutnya`} onClick={() => onChange((index + 1) % total)}>
        <ArrowRight aria-hidden="true" size={19} />
      </button>
      <div className="ml-3 flex items-center gap-3 text-sm font-medium tabular-nums" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
        <div className="home-track h-0.5 w-20">
          <div
            className="h-full origin-left bg-brand-500 transition-transform duration-500 ease-out"
            style={{ transform: `scaleX(${(index + 1) / total})` }}
          />
        </div>
        <span className="opacity-75">{String(total).padStart(2, "0")}</span>
      </div>
    </div>
  );
}

export function BookingLink() {
  return (
    <Link to="/appointment" className="btn-primary gap-2.5 px-6 py-3.5 text-[15px] sm:px-7 sm:text-base dark:!text-black">
      <CalendarDays size={19} aria-hidden="true" /> Buat Janji
    </Link>
  );
}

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
  const [index, setIndex] = useState(0);
  return (
    <>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-gallery" aria-hidden="true">
          {gallery.map(({ src }, i) => (
            <img
              key={src}
              src={src}
              alt=""
              // eslint-disable-next-line react/no-unknown-property -- React 18 forwards the lowercase HTML attribute.
              fetchpriority={i === 0 ? "high" : "low"}
              className={index === i ? "is-active" : ""}
            />
          ))}
        </div>
        <div className="container-app relative flex w-full flex-1 flex-col">
          <div className="home-intro">
            <p className="home-label">{settings.tagline || CLINIC.tagline}</p>
            <h1 id="home-title">
              Senyum sehat <em>untuk keluarga.</em>
            </h1>
            <p className="max-w-[27rem] text-balance text-base leading-relaxed text-white/90 md:text-lg md:leading-relaxed">
              Temukan perawatan gigi yang tepat untuk Anda dan si kecil di {settings.clinicName || CLINIC.shortName}, Bandung.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 sm:mt-8 sm:gap-x-8">
              <BookingLink />
              <a href="#layanan" className="home-link py-3">
                Lihat Layanan <ArrowDown aria-hidden="true" size={18} />
              </a>
            </div>
          </div>
          <div role="group" aria-label="Galeri klinik" className="mb-6 sm:mb-9">
            <span className="sr-only" aria-live="polite" aria-atomic="true">
              Ilustrasi {index + 1} dari {gallery.length}. {gallery[index].alt}
            </span>
            <SlideControls label="Foto" index={index} total={gallery.length} onChange={setIndex} />
          </div>
        </div>
      </section>
      <ClinicInfo settings={settings} whatsappUrl={whatsappUrl} />
    </>
  );
}
