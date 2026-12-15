import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Reveal } from '../public/ClinicUI';
import smile from '../../assets/home/senyum.webp';
import consultation from '../../assets/home/konsultasi.webp';

export function AccountPage({ signup = false, booking, children }) {
  return (
    <div className="clinic-page">
      <div className="container-app grid gap-7 pb-14 pt-5 md:min-h-[calc(100svh-76px)] md:grid-cols-2 md:gap-10 md:py-10 lg:gap-20">
        <div className="relative h-[clamp(7rem,32vw,11rem)] overflow-hidden rounded-3xl md:h-auto md:min-h-[32rem]">
          <img
            src={signup ? consultation : smile}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover motion-safe:animate-[clinic-photo_1s_ease-out] ${
              signup ? 'object-[center_37%] md:object-center' : 'object-[76%_46%]'
            }`}
          />
        </div>
        <Reveal className="mx-auto w-full max-w-[29rem] self-center md:py-4">
          <p className="clinic-label">{signup ? 'Pendaftaran pasien' : 'Masuk ke akun'}</p>
          <h1 className="clinic-heading !mb-3">
            {signup ? <>Buat <em>akun</em></> : <>Selamat <em>datang</em></>}
          </h1>
          <p className="mb-7 text-pretty leading-relaxed text-stone-600 dark:text-stone-300">
            {booking
              ? 'Lanjutkan pemesanan dengan jadwal yang sudah Anda pilih.'
              : signup
                ? 'Daftar untuk membuat janji dan melihat riwayat perawatan Anda.'
                : 'Masuk untuk mengelola jadwal dan perawatan Anda.'}
          </p>
          {children}
        </Reveal>
      </div>
    </div>
  );
}

export function AccountSubmit({ busy, children }) {
  const { loading } = useAuth();
  return (
    <button
      type="submit"
      disabled={busy || loading}
      className="group btn-primary w-full py-3.5 text-base disabled:cursor-wait disabled:opacity-70 dark:!text-black"
    >
      {busy ? 'Memproses…' : children}
      <ArrowRight size={18} aria-hidden="true" className="transition-transform motion-safe:group-hover:translate-x-1" />
    </button>
  );
}
