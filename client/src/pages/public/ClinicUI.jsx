import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarDays, Search } from "lucide-react";
import treatment from "../../assets/home/perawatan.webp";
import "@fontsource/newsreader/latin-400-italic.css";
import "./Clinic.css";

export function Reveal({ children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("clinic-visible");
        observer.disconnect();
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function BookingLink({ to = "/appointment", children = "Buat Janji", className = "" }) {
  return (
    <Link
      to={to}
      className={`btn-primary gap-2.5 px-6 py-3.5 text-[15px] sm:px-7 sm:text-base dark:!text-black ${className}`}
    >
      <CalendarDays size={19} aria-hidden="true" /> {children}
    </Link>
  );
}

export function PageHero({ image, label, title, children, action, className = "" }) {
  return (
    <header className={`clinic-banner ${className}`}>
      <img src={image} alt="" className="clinic-banner-image" />
      <div className="container-app relative w-full">
        <div className="clinic-banner-copy">
          <p className="clinic-label">{label}</p>
          <h1 className="clinic-title">{title}</h1>
          <p className="max-w-md text-pretty leading-relaxed text-white/90 lg:text-lg">
            {children}
          </p>
          {action && <div className="mt-7 flex flex-wrap items-center gap-6">{action}</div>}
        </div>
      </div>
    </header>
  );
}

export function SearchBox({ placeholder, value, onChange }) {
  return (
    <label className="clinic-search">
      <Search
        size={19}
        aria-hidden="true"
        className="shrink-0 text-stone-500 dark:text-stone-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={80}
        className="min-w-0 flex-1 bg-transparent text-base placeholder:text-stone-500 focus:outline-none dark:placeholder:text-stone-400"
      />
    </label>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link className="clinic-link group mb-8" to={to}>
      <ArrowLeft size={17} aria-hidden="true" /> {children}
    </Link>
  );
}

export function Photo({ src, alt = "", className = "", loading = "lazy" }) {
  return (
    <img
      src={src || treatment}
      alt={alt}
      className={`h-full w-full object-cover ${className}`}
      loading={loading}
      onError={({ currentTarget }) => {
        if (currentTarget.getAttribute("src") !== treatment) {
          currentTarget.alt = "";
          currentTarget.src = treatment;
        }
      }}
    />
  );
}

export function DentistAvatar({ user, className = "h-16 w-16 sm:h-20 sm:w-20" }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 font-medium text-brand-900 ${className}`}
    >
      {user.avatar && !failed ? (
        <img
          className="h-full w-full object-cover"
          src={user.avatar}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true" className="text-2xl">
          {user.name?.replace(/^drg\.\s*/i, "").slice(0, 1)}
        </span>
      )}
    </div>
  );
}

const days = { Mon: "Sen", Tue: "Sel", Wed: "Rab", Thu: "Kam", Fri: "Jum", Sat: "Sab", Sun: "Min" };
export function PracticeHours({ profile }) {
  const schedule = profile?.availableDays?.map((day) => days[day] || day).join(", ");
  const { start, end } = profile?.workingHours || {};
  const time = start && end && `${start} – ${end} WIB`;
  return [schedule, time].filter(Boolean).join(" · ") || "Hubungi klinik untuk jadwal praktik.";
}
