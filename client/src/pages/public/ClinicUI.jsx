import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { timing, transition } from "../../utils/motion";
import { photoSet, photoSource, profilePhoto } from "../../utils/photography";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarDays, Search } from "lucide-react";
import treatment from "../../assets/home/perawatan.webp";
import "@fontsource/newsreader/latin-400-italic.css";
import "./Clinic.css";

export function Reveal({ children, className = "", index = 0, layout = false }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layout={layout && !reduce ? "position" : false}
      className={className}
      initial={false}
      whileInView={reduce ? undefined : { opacity: [0.64, 1], y: [10, 0] }}
      viewport={{ once: true, margin: "0px 0px 24px 0px" }}
      transition={{ ...transition(reduce, timing.layout, Math.min(index, 4) * 0.045), layout: transition(reduce) }}
    >
      {children}
    </motion.div>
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

export function PageHero({ image, label, title, children, action }) {
  const reduce = useReducedMotion();
  return (
    <header className="clinic-tint">
      <div className="container-app clinic-banner">
        <div className="py-8 md:py-14">
          <h1 className="clinic-title mb-5">{title}</h1>
          <p className="clinic-copy max-w-lg">{children}</p>
          {action && <div className="mt-7 flex flex-wrap items-center gap-6">{action}</div>}
        </div>
        <div className="clinic-window">
          <motion.img alt="" src={image} srcSet={photoSet(image)} sizes="(min-width: 768px) 46vw, 100vw"
            className="h-full w-full object-cover" initial={reduce ? false : { scale: 1.055 }}
            animate={{ scale: 1 }} transition={transition(reduce, timing.portrait)} />
        </div>
      </div>
      <span className="sr-only">{label}</span>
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

export function Photo({ src, alt = "", className = "", loading = "lazy", sizes = "(min-width: 768px) 48vw, 100vw" }) {
  const source = photoSource(src) || treatment;
  return (
    <img
      src={source}
      srcSet={photoSet(source)}
      sizes={sizes}
      alt={alt}
      className={`h-full w-full object-cover ${className}`}
      loading={loading}
      onError={({ currentTarget }) => {
        if (currentTarget.getAttribute("src") !== treatment) {
          currentTarget.removeAttribute("srcset");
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
      {profilePhoto(user.avatar) && !failed ? (
        <img
          className="clinic-zoom h-full w-full object-cover"
          src={user.avatar}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true" className="text-2xl">
          {user.name?.replace(/^drg\.\s*/i, "").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("")}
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
  if (!time) return schedule || "Hubungi klinik untuk jadwal praktik.";
  return <>{schedule && <>{schedule} · </>}<span className="whitespace-nowrap">{time}</span></>;
}
