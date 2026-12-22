import Transition from "../common/Transition";
import { useClinic } from "../../context/ClinicContext";
import { useLayoutEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppFAB from "./WhatsAppFAB";

const pages = {
  "": ["Klinik gigi keluarga di Bandung", "Bandingkan layanan, periksa jadwal dokter, dan buat janji di klinik gigi keluarga."],
  services: ["Layanan", "Informasi perawatan gigi, perkiraan biaya, dan durasi kunjungan."],
  dentists: ["Dokter gigi", "Lihat profil, spesialisasi, dan jadwal dokter sebelum membuat janji."],
  appointment: ["Buat janji", "Pilih perawatan, dokter gigi dan jam kunjungan yang tersedia."],
  blog: ["Artikel kesehatan gigi", "Baca panduan perawatan gigi untuk Anda dan keluarga."],
  about: ["Tentang klinik", "Kenali pendekatan perawatan, lokasi, dan jam praktik klinik."],
  contact: ["Lokasi dan kontak", "Lihat lokasi, jam praktik, nomor telepon dan WhatsApp klinik."],
  login: ["Masuk", "Masuk untuk mengelola jadwal kunjungan dan perawatan."],
  register: ["Daftar", "Buat akun pasien untuk melanjutkan pemesanan."],
  "forgot-password": ["Lupa kata sandi", "Minta tautan untuk mengatur ulang kata sandi."],
  "reset-password": ["Ubah kata sandi", "Buat kata sandi baru untuk akun Anda."],
};

const PublicLayout = () => {
  const { pathname, hash } = useLocation();
  const { settings } = useClinic();
  const section = pathname.split("/")[1];
  useLayoutEffect(() => {
    const [title, description] = pages[section] || ["Halaman tidak ditemukan", settings.tagline];
    const update = () => {
      const name = ["services", "dentists", "blog"].includes(section) && pathname.split("/")[2]
        ? document.querySelector("main h1")?.textContent : "";
      document.title = (name || title) + " | " + settings.clinicName;
      document.querySelector('meta[name="description"]')?.setAttribute("content", description);
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
      document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    };
    update();
    const observer = new MutationObserver(update);
    const main = document.querySelector("main");
    if (main && pathname.split("/")[2]) observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [section, pathname, settings]);
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    if (navigation !== "POP" && !hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash, navigation]);
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <a href="#utama" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-50 focus:bg-white focus:p-4">Lewati ke konten</a>
      <Navbar />
      <main id="utama" tabIndex={-1} className="flex-1 focus:outline-none">
        <Transition key={pathname} initial={section === "" ? false : "start"}><Outlet /></Transition>
      </main>
      {!['login', 'register', 'forgot-password', 'reset-password', 'appointment', 'contact'].includes(section) && (
        <WhatsAppFAB inline={Boolean(pathname.split("/")[2])} />
      )}
      <Footer />
    </div>
  );
};

export default PublicLayout;
