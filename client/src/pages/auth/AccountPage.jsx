import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Photo } from '../public/ClinicUI';
import Transition from '../../components/common/Transition';
import smile from '../../assets/portrait.webp';
import consultation from '../../assets/home/konsultasi.webp';

export function AccountPage({ signup = false, booking, title, subtitle, children }) {
  return (
    <div className="clinic-page">
      <div className="container-app grid gap-7 pb-14 pt-5 md:min-h-[calc(100svh-76px)] md:grid-cols-2 md:gap-10 md:py-10 lg:gap-20">
        <div className="relative h-[clamp(7rem,32vw,11rem)] overflow-hidden rounded-xl md:rounded-bl-[40%] md:h-auto md:min-h-[32rem]">
          <Photo loading="eager"
            src={signup ? consultation : smile}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover ${
              signup ? 'object-[center_37%] md:object-center' : 'object-[50%_30%]'
            }`}
          />
        </div>
        <div className="mx-auto w-full max-w-[29rem] self-center md:py-4">
          <h1 className="clinic-heading !mb-3">
            {title || (signup ? <>Daftar <em>pasien</em></> : <>Selamat <em>datang</em></>)}
          </h1>
          <p className="mb-7 text-pretty leading-relaxed text-stone-600 dark:text-stone-300">
            {subtitle ?? (booking
              ? 'Lanjutkan pemesanan dengan jadwal yang sudah Anda pilih.'
              : signup
                ? 'Daftar untuk membuat janji dan melihat riwayat perawatan Anda.'
                : 'Masuk untuk mengelola jadwal dan perawatan Anda.')}
          </p>
          {children}
        </div>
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
      <Transition as="span" key={String(busy)} aria-live="polite">{busy ? 'Memproses…' : children}</Transition>
      <ArrowRight size={18} aria-hidden="true" className="transition-transform motion-safe:group-hover:translate-x-1" />
    </button>
  );
}
