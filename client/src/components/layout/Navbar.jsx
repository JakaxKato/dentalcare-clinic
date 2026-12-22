import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { change, transition, timing } from "../../utils/motion";
import { useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useClinic } from "../../context/ClinicContext";
import { CLINIC } from "../../config/clinic";
import ToothIcon from "../common/ToothIcon";
import ThemeToggle from "../common/ThemeToggle";

const links = [
  { to: "/", label: "Beranda" },
  { to: "/about", label: "Tentang" },
  { to: "/services", label: "Layanan" },
  { to: "/dentists", label: "Dokter" },
  { to: "/blog", label: "Artikel" },
  { to: "/contact", label: "Kontak" },
];

const Navbar = () => {
  const { user, logout } = useAuth();
  const { settings } = useClinic();
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const menuButton = useRef(null);
  const navigate = useNavigate();

  const brandName = settings.clinicName || CLINIC.shortName;
  const logo = settings.logoUrl;

  const dashboardPath =
    user?.role === "admin"
      ? "/admin/dashboard"
      : user?.role === "dentist"
        ? "/dentist/dashboard"
        : "/patient/dashboard";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header
      className="sticky top-0 z-40 border-b border-stone-900/5 bg-white dark:border-white/10 dark:bg-stone-950"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="container-app flex h-16 items-center justify-between gap-3 lg:h-[76px]">
        {/* Logo */}
        <Link to="/" onClick={() => setOpen(false)} className="flex min-w-0 items-center gap-2.5">
          {logo ? (
            <img
              src={logo}
              alt=""
              className="h-8 w-auto object-contain"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-stone-950 dark:!text-black">
              <ToothIcon className="h-6 w-6" strokeWidth={1.9} />
            </div>
          )}
          <span className="truncate text-xl font-semibold tracking-[-0.04em] text-stone-950 dark:text-stone-50 xl:text-[1.4rem]">
            {brandName}
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-5 lg:flex xl:gap-8">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              className={({ isActive }) =>
                `relative py-2 text-sm font-medium transition-colors duration-200 hover:text-brand-900 dark:hover:text-brand-300 xl:text-[15px] ${
                  isActive
                    ? "text-stone-950 dark:text-stone-50"
                    : "text-stone-600 dark:text-stone-300"
                }`
              }
            >
              {({ isActive }) => <>
                {l.label}
                {isActive && <motion.span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand-600"
                  layoutId={reduce ? undefined : "public-tab"} transition={transition(reduce, timing.layout)} />}
              </>}
            </NavLink>
          ))}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden shrink-0 items-center gap-4 lg:flex xl:gap-6">
          <ThemeToggle className="!rounded-full !border-transparent !bg-transparent hover:!bg-brand-500/10" />
          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="text-sm font-medium text-stone-600 hover:text-brand-900 dark:text-stone-300 dark:hover:text-brand-400 transition-colors"
              >
                Dashboard
              </Link>
              <button
                onClick={handleLogout}
                className="btn-ghost text-sm px-4 py-2"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-stone-100 transition-colors"
              >
                Masuk
              </Link>
              <Link to="/appointment" className="btn-primary group dark:!text-black">
                Buat Janji <ArrowUpRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Link to="/appointment" onClick={() => setOpen(false)} className="btn-primary px-3 text-xs sm:px-5 sm:text-sm dark:!text-black">
            Buat Janji
          </Link>
          <button
            ref={menuButton}
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2 text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls={open ? "public-menu" : undefined}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && <motion.nav
          variants={change} initial={reduce ? false : "start"} animate="end" exit={reduce ? undefined : "exit"} transition={transition(reduce)}
          aria-label="Navigasi seluler"
          id="public-menu"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-stone-100 bg-white shadow-lg lg:hidden dark:border-stone-800 dark:bg-stone-950"
        >
          <div className="container-app py-3 flex flex-col gap-0.5">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "text-brand-900 bg-brand-50 font-semibold dark:text-brand-400 dark:bg-brand-900/30"
                      : "text-stone-600 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-800"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
            <div className="pt-2 mt-2 border-t border-stone-100 dark:border-stone-800 flex flex-col gap-2">
              <ThemeToggle className="w-full" />
              {user ? (
                <>
                  <Link
                    onClick={() => setOpen(false)}
                    to={dashboardPath}
                    className="btn-secondary text-sm"
                  >
                    Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      setOpen(false);
                      handleLogout();
                    }}
                    className="btn-ghost text-sm"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <Link
                  onClick={() => setOpen(false)}
                  to="/login"
                  className="btn-secondary text-sm"
                >
                  Masuk
                </Link>
              )}
            </div>
          </div>
        </motion.nav>}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
