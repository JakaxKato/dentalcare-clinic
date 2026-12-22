import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BadgeCheck, MessageCircle, Star } from "lucide-react";
import { serviceService, dentistService, articleService, testimonialService } from "../../services";
import { CLINIC } from "../../config/clinic";
import { useClinic } from "../../context/ClinicContext";
import { formatDateShort, formatPriceRange } from "../../utils/format";
import consultation from "../../assets/home/konsultasi.webp";
import reception from "../../assets/home/studio.webp";
import Skeleton from "../../components/common/Skeleton";
import HomeHero from "./HomeHero";
import { motion } from "motion/react";
import useCarousel from "../../hooks/useCarousel";
import Gallery from "./Gallery";
import SlideControls from "../../components/common/SlideControls";
import { timing, transition } from "../../utils/motion";
import { BookingLink, DentistAvatar, Photo, Reveal } from "./ClinicUI";
import "./Home.css";

// Each section renders as soon as its own request finishes.
const fetchServices = () => serviceService.list(true);
const fetchArticles = () => articleService.list({ limit: 3 });
const fetchTestimonials = () => testimonialService.list({ limit: 8 });

function useCollection(fetchList) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let active = true;
    fetchList()
      .then((data) => {
        if (active) setItems(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => { active = false; };
  }, [fetchList]);
  return items;
}

function SectionLink({ to, children }) {
  return (
    <Link to={to} className="clinic-link border-b border-brand-500 pb-1">
      {children} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

function ListSkeleton({ count }) {
  return (
    <div role="status" aria-label="Memuat data" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-16 dark:bg-stone-800" />
      ))}
    </div>
  );
}

function Services() {
  const services = useCollection(fetchServices);
  return (
    <section id="layanan" className="container-app clinic-section scroll-mt-16">
      <div className="grid items-center gap-8 md:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <Reveal className="overflow-hidden rounded-3xl">
          <Photo src={consultation} alt="Ilustrasi konsultasi sebelum perawatan" className="aspect-[5/4] md:aspect-[4/5]" />
        </Reveal>
        <div>
          <Reveal>
            <h2 className="clinic-heading">Pilihan <em>perawatan</em></h2>
          </Reveal>
          {services === null ? <ListSkeleton count={6} /> : services.length ? (
            <Reveal className="home-list">
              {services.slice(0, 6).map((service) => (
                <Link key={service._id} to={`/services/${service.slug}`}>
                  <div>
                    <h3>{service.title}</h3>
                    <p className="mt-1 text-sm tabular-nums">
                      {formatPriceRange(service.priceRange)}
                      {service.duration > 0 && <> · {service.duration} menit</>}
                    </p>
                  </div>
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              ))}
            </Reveal>
          ) : (
            <p>Daftar layanan belum tersedia di sini. Silakan cek halaman layanan atau hubungi klinik.</p>
          )}
          <div className="mt-7"><SectionLink to="/services">Semua layanan</SectionLink></div>
        </div>
      </div>
    </section>
  );
}

function Dentists() {
  const data = useCollection(dentistService.list);
  const dentists = data?.filter(({ user }) => user?._id)
    .sort((a, b) => Number(!!b.user.avatar) - Number(!!a.user.avatar))
    .slice(0, 3);
  return (
    <section className="border-y border-stone-900/5 bg-brand-50/60 dark:border-white/10 dark:bg-stone-900">
      <div className="container-app clinic-section grid gap-8 md:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <Reveal>
          <h2 className="clinic-heading">Kenali <em>dokter kami</em></h2>
          <p className="mb-6 max-w-sm leading-relaxed text-stone-600 dark:text-stone-300">
            Lihat profil dokter dan jadwal praktiknya sebelum memilih waktu kunjungan.
          </p>
          <SectionLink to="/dentists">Semua dokter</SectionLink>
        </Reveal>
        {data === null ? <ListSkeleton count={3} /> : dentists.length ? (
          <Reveal className="home-list">
            {dentists.map(({ user, profile }) => (
              <Link key={user._id} to={`/dentists/${user._id}`}>
                <DentistAvatar user={user} />
                <div className="flex-1">
                  <h3>{user.name}</h3>
                  <p className="mt-1 text-sm">
                    {profile?.specialization || "Dokter gigi umum"}
                    {profile?.experienceYears > 0 && <> · {profile.experienceYears} tahun pengalaman</>}
                  </p>
                </div>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            ))}
          </Reveal>
        ) : (
          <p>Profil dokter belum tersedia. Hubungi klinik untuk informasi jadwal praktik.</p>
        )}
      </div>
    </section>
  );
}

function PatientStories({ stories }) {
  const slider = useCarousel(stories.length);
  const { index, direction, reduce } = slider;
  // Open with a full story while keeping brief reviews in the rotation.
  const ordered = [...stories].sort((a, b) => Number(a.message.length < 30) - Number(b.message.length < 30));
  return (
    <section className="clinic-tint clinic-section px-5" aria-label="Testimoni pasien" aria-roledescription="karusel" onKeyDown={slider.keys}>
      <Reveal className="mx-auto max-w-4xl text-center">
        <h2 className="text-lg font-semibold">Cerita pasien</h2>
        <motion.div {...slider.drag} className="my-7 grid overflow-clip" aria-live="polite" aria-atomic="true">
          {ordered.map((story, i) => (
            <motion.figure key={story._id} initial={false}
              animate={{ opacity: i === index ? 1 : 0, x: reduce ? 0 : i === index ? [direction * 35, 0] : -direction * 35 }}
              transition={transition(reduce, i === index ? timing.layout : timing.feedback, i === index ? .07 : 0)}
              style={{pointerEvents: i === index ? "auto" : "none"}} aria-hidden={i !== index}
              className="home-story col-start-1 row-start-1 min-w-0 self-center">
              <div className="mb-6 flex justify-center gap-1 text-brand-800 dark:text-brand-300" role="img" aria-label={`${story.rating} dari 5 bintang`}>
                {Array.from({ length: 5 }, (_, j) => (
                  <Star key={j} size={18} aria-hidden="true" className={j < story.rating ? "fill-current" : ""} />
                ))}
              </div>
              <blockquote className={`text-balance break-words leading-snug tracking-tight ${
                story.message.length > 160 ? "text-lg md:text-2xl" : "text-2xl sm:text-3xl md:text-4xl md:leading-snug"
              }`}>
                “{story.message}”
              </blockquote>
              <figcaption className="mt-6 font-medium">
                {story.patientName}
                {story.verifiedVisit && <span className="mt-1 flex items-center justify-center gap-1 text-sm font-normal text-stone-500 dark:text-stone-400">
                  <BadgeCheck size={16} aria-hidden="true" /> Kunjungan terverifikasi
                </span>}
              </figcaption>
            </motion.figure>
          ))}
        </motion.div>
        <div className="flex justify-center">
          <SlideControls label="Testimoni" slider={slider} />
        </div>
      </Reveal>
    </section>
  );
}

function Articles({ articles }) {
  return (
    <section className="container-app clinic-section border-t border-stone-900/10 dark:border-white/10">
      <Reveal className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="clinic-heading !my-0">Artikel <em>terbaru</em></h2>
        <SectionLink to="/blog">Semua artikel</SectionLink>
      </Reveal>
      <Reveal className="grid gap-8 md:grid-cols-3">
        {articles.map((article) => (
          <Link to={`/blog/${article.slug}`} key={article._id} className="group">
            <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-brand-100">
              <Photo src={article.coverImage || consultation} sizes="(min-width:768px) 32vw, 100vw" className="clinic-zoom" />
            </div>
            <p className="mb-2 mt-5 text-sm text-stone-500 dark:text-stone-400">{formatDateShort(article.createdAt)}</p>
            <h3 className="flex items-start justify-between gap-4 text-xl font-medium">
              {article.title} <ArrowUpRight aria-hidden="true" className="shrink-0 transition-transform motion-safe:group-hover:translate-x-1" />
            </h3>
          </Link>
        ))}
      </Reveal>
    </section>
  );
}

export default function Home() {
  const { settings } = useClinic();
  const articles = useCollection(fetchArticles);
  const stories = useCollection(fetchTestimonials);
  const whatsapp = (settings.whatsapp || CLINIC.whatsappNumber).replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Halo ${settings.clinicName || CLINIC.name}, saya ingin konsultasi.`)}`;
  return (
    <div className="clinic-page home bg-white dark:bg-stone-950">
      <HomeHero whatsappUrl={whatsappUrl} />
      <Services />
      <Dentists />
      <Gallery />
      {!!stories?.length && <PatientStories stories={stories} />}
      {!!articles?.length && <Articles articles={articles} />}
      <section className="relative isolate overflow-hidden bg-stone-900 text-white">
        <Photo src={reception} sizes="100vw" className="absolute inset-0 -z-20 object-[65%_center]" />
        <div className="absolute inset-0 -z-10 bg-stone-950/65 md:bg-gradient-to-r md:from-stone-950/95 md:via-stone-950/75 md:to-stone-950/10 md:bg-transparent" />
        <Reveal className="container-app clinic-section">
          <h2 className="clinic-heading max-w-lg !text-white">Kapan Anda ingin <em>berkunjung?</em></h2>
          <p className="mb-7 max-w-sm text-white/90">Buat janji online kapan saja atau tanyakan pilihan perawatan lewat WhatsApp.</p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <BookingLink />
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="clinic-link py-3">
              <MessageCircle size={18} aria-hidden="true" /> WhatsApp
            </a>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
