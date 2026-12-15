import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useClinic } from '../../context/ClinicContext';
import { CLINIC } from '../../config/clinic';
import ToothIcon from '../common/ToothIcon';
import ThemeToggle from '../common/ThemeToggle';
import '@fontsource/newsreader/latin-400-italic.css';
import '../../pages/public/Clinic.css';
import './Dashboard.css';

const DashboardLayout = ({ navItems, title }) => {
  const { user, logout } = useAuth();
  const { settings } = useClinic();
  const drawer = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const current = navItems.find(({ to }) => pathname === to)?.label ||
    (pathname.startsWith('/dentist/treatment/') ? 'Tindakan' : 'Dashboard');

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const close = () => drawer.current?.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    drawer.current?.close();
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const menu = (
    <div className="flex h-full flex-col bg-white dark:bg-stone-950">
      <div className="flex min-h-[4.75rem] items-center justify-between gap-2 px-5">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          {settings.logoUrl ? (
            <img src={settings.logoUrl} alt="" className="h-8 max-w-14 object-contain" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500 text-black">
              <ToothIcon className="h-6 w-6" strokeWidth={1.9} />
            </span>
          )}
          <span className="truncate text-xl font-semibold tracking-[-0.045em]">
            {settings.clinicName || CLINIC.shortName}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => drawer.current.close()}
          className="rounded-full p-2 hover:bg-brand-500/10 lg:hidden"
          aria-label="Tutup menu"
        >
          <X size={20} />
        </button>
      </div>
      <nav aria-label={`Menu ${title}`} className="flex-1 space-y-1 overflow-y-auto px-3 pb-5 pt-6">
        <p className="px-4 pb-3 text-[11px] font-semibold uppercase tracking-[.16em] text-stone-500">
          Portal {title}
        </p>
        {navItems.map(({ to, end, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => drawer.current.close()}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] transition-colors ${
                isActive
                  ? 'bg-brand-100 font-medium text-brand-900 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
              }`
            }
          >
            <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="clinic-rule mx-5 flex items-center gap-3 border-t py-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-200 font-medium text-brand-900">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="text-xs text-stone-500">{title}</p>
        </div>
        <button type="button" onClick={handleLogout} aria-label="Keluar" title="Keluar" className="btn-ghost p-2.5">
          <LogOut size={18} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh]">
      <aside className="sticky top-0 hidden h-[100dvh] w-64 shrink-0 border-r border-black/10 lg:block dark:border-white/10">
        {menu}
      </aside>
      <dialog
        ref={drawer}
        aria-label={`Navigasi ${title}`}
        className="m-0 h-[100dvh] max-h-none w-72 bg-transparent text-inherit backdrop:bg-stone-950/45"
        onClick={(event) => { if (event.target === drawer.current) drawer.current.close(); }}
      >
        {menu}
      </dialog>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-black/10 bg-white/95 backdrop-blur-lg dark:border-white/10 dark:bg-stone-950/95">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-7 lg:h-[76px] lg:px-9">
            <button type="button" onClick={() => drawer.current.showModal()} className="btn-ghost -ml-2 p-2 lg:hidden" aria-label="Buka menu">
              <Menu size={22} />
            </button>
            <span className="hidden items-center gap-2 text-sm text-stone-500 sm:flex">
              {title} <ChevronRight size={16} aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-medium">{current}</span>
            <ThemeToggle className="ml-auto shrink-0 !rounded-full !border-transparent !bg-transparent hover:!bg-brand-500/10" />
            <Link to="/" className="group flex items-center gap-1.5 whitespace-nowrap text-sm font-medium sm:ml-3">
              Beranda <ArrowUpRight size={17} className="transition-transform motion-safe:group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7 sm:py-9 lg:px-9">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
