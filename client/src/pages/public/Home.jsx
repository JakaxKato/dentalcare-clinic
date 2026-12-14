import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BadgeCheck, MessageCircle, Star } from "lucide-react";
import { serviceService, dentistService, articleService, testimonialService } from "../../services";
import { CLINIC } from "../../config/clinic";
import { useClinic } from "../../context/ClinicContext";
import { formatDateShort, formatPriceRange } from "../../utils/format";
import consultation from "../../assets/home/konsultasi.webp";
import reception from "../../assets/home/studio.webp";
import Skeleton from "../../components/common/Skeleton";
import HomeHero, { BookingLink, SlideControls } from "./HomeHero";
import "@fontsource/newsreader/latin-400-italic.css";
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

function Reveal({ children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("home-visible");
        observer.disconnect();
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}

function SectionLink({ to, children }) {
  return (
    <Link to={to} className="home-link border-b border-brand-500 pb-1">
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
    <section id="layanan" className="container-app home-section scroll-mt-16">
      <div className="grid items-center gap-8 md:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <Reveal className="overflow-hidden rounded-3xl">
          <img className="aspect-[5/4] w-full object-cover md:aspect-[4/5]" src={consultation}
            alt="Ilustrasi dokter gigi memperlihatkan model gigi kepada anak" loading="lazy" />
        </Reveal>
        <div>
          <Reveal>
            <p className="home-label">Layanan kami</p>
            <h2 className="home-heading">Pilihan <em>perawatan</em></h2>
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

function DentistAvatar({ user }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 text-xl font-medium text-brand-900 sm:h-20 sm:w-20">
      {user.avatar && !failed ? (
        <img className="h-full w-full object-cover" src={user.avatar} loading="lazy" alt="" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{user.name?.replace(/^drg\.\s*/i, "").slice(0, 1)}</span>
      )}
    </div>
  );
}

function Dentists() {
  const data = useCollection(dentistService.list);
  const dentists = data?.filter(({ user }) => user?._id)
    .sort((a, b) => Number(!!b.user.avatar) - Number(!!a.user.avatar))
    .slice(0, 3);
  return (
    <section className="border-y border-stone-900/5 bg-brand-50/60 dark:border-white/10 dark:bg-stone-900">
      <div className="container-app home-section grid gap-8 md:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <Reveal>
          <p className="home-label">Tim dokter</p>
          <h2 className="home-heading">Kenali <em>dokter kami</em></h2>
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
  const [index, setIndex] = useState(0);
  // Open with a full story while keeping brief reviews in the rotation.
  const ordered = [...stories].sort((a, b) => Number(a.message.length < 30) - Number(b.message.length < 30));
  return (
    <section className="container-app home-section" aria-label="Testimoni pasien">
      <Reveal className="mx-auto max-w-4xl text-center">
        <h2 className="home-label justify-center">Cerita pasien</h2>
        <div className="my-7 grid" aria-live="polite" aria-atomic="true">
          {ordered.map((story, i) => (
            <figure key={story._id} aria-hidden={i !== index}
              className="home-story col-start-1 row-start-1 min-w-0 self-center">
              <div className="mb-6 flex justify-center gap-1 text-brand-600" role="img" aria-label={`${story.rating} dari 5 bintang`}>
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
            </figure>
          ))}
        </div>
        <div className="flex justify-center">
          <SlideControls label="Testimoni" index={index} total={stories.length} onChange={setIndex} />
        </div>
      </Reveal>
    </section>
  );
}

function Articles({ articles }) {
  return (
    <section className="container-app home-section border-t border-stone-900/10 dark:border-white/10">
      <Reveal className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="home-heading !my-0">Artikel <em>terbaru</em></h2>
        <SectionLink to="/blog">Semua artikel</SectionLink>
      </Reveal>
      <Reveal className="grid gap-8 md:grid-cols-3">
        {articles.map((article) => (
          <Link to={`/blog/${article.slug}`} key={article._id} className="group">
            <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-brand-100">
              <img src={article.coverImage || consultation} alt="" loading="lazy"
                onError={({ currentTarget }) => {
                  if (currentTarget.getAttribute("src") !== consultation) currentTarget.src = consultation;
                }}
                className="h-full w-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105" />
            </div>
            <p className="mb-2 mt-5 text-sm text-stone-500 dark:text-stone-400">{formatDateShort(article.createdAt)}</p>
            <h3 className="flex items-start justify-between gap-4 text-xl font-medium">
              {article.title} <ArrowUpRight aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-1" />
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
    <div className="home bg-white dark:bg-stone-950">
      <HomeHero whatsappUrl={whatsappUrl} />
      <Services />
      <Dentists />
      {!!stories?.length && <PatientStories stories={stories} />}
      {!!articles?.length && <Articles articles={articles} />}
      <section className="relative isolate overflow-hidden bg-stone-900 text-white">
        <img src={reception} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-[65%_center]" />
        <div className="absolute inset-0 -z-10 bg-stone-950/65 md:bg-gradient-to-r md:from-stone-950/85 md:to-transparent md:bg-transparent" />
        <Reveal className="container-app home-section">
          <h2 className="home-heading max-w-lg !text-white">Kapan Anda ingin <em>berkunjung?</em></h2>
          <p className="mb-7 max-w-sm text-white/90">Buat janji online kapan saja atau tanyakan pilihan perawatan lewat WhatsApp.</p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <BookingLink />
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="home-link py-3">
              <MessageCircle size={18} aria-hidden="true" /> WhatsApp
            </a>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
