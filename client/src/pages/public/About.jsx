import { Link } from "react-router-dom";
import { ArrowRight, Clock3, MapPin } from "lucide-react";
import { CLINIC } from "../../config/clinic";
import { useClinic } from "../../context/ClinicContext";
import { BookingLink, PageHero, Reveal } from "./ClinicUI";
import reception from "../../assets/home/studio.webp";
import consultation from "../../assets/home/konsultasi.webp";

const principles = [
  [
    "Visi",
    "Menjadi klinik gigi pilihan keluarga di Bandung, dengan perawatan yang terhubung dari konsultasi pertama hingga kontrol rutin.",
  ],
  [
    "Misi",
    "Memberikan perawatan sesuai kebutuhan setiap pasien dan menjelaskan pilihan serta perkiraan biaya sebelum tindakan.",
  ],
  ["Nilai kami", "Kami mengutamakan kejujuran, kepedulian, dan ketelitian dalam setiap kunjungan."],
];

export default function About() {
  const { settings } = useClinic();
  const name = settings.clinicName || CLINIC.shortName;
  return (
    <div className="clinic-page">
      <PageHero
        image={reception}
        label="Tentang kami"
        title={
          <>
            Mengenal <em>{name}</em>
          </>
        }
        action={
          <>
            <BookingLink />
            <Link to="/dentists" className="clinic-link hover:!text-brand-300">
              Kenali dokter <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </>
        }
      >
        Klinik gigi keluarga di Bandung, tempat Anda dan si kecil bisa bertanya dan memilih
        perawatan dengan tenang.
      </PageHero>
      <section className="container-app clinic-section grid items-center gap-8 md:grid-cols-[0.9fr_1fr] lg:gap-24">
        <Reveal className="overflow-hidden rounded-3xl">
          <img
            src={consultation}
            loading="lazy"
            alt="Ilustrasi dokter menjelaskan perawatan gigi kepada anak"
            className="aspect-[5/4] w-full object-cover md:aspect-[4/5]"
          />
        </Reveal>
        <Reveal>
          <p className="clinic-label">Pendekatan kami</p>
          <h2 className="clinic-heading">
            Dimulai dengan <em>mendengarkan</em>
          </h2>
          <p className="clinic-copy">
            Setiap pasien datang dengan cerita yang berbeda. Dokter kami mendengarkan keluhan Anda,
            memeriksa kondisi gigi, lalu menjelaskan langkah perawatan dengan bahasa sederhana.
          </p>
          <p className="clinic-copy mt-4">
            Untuk anak, kami meluangkan waktu agar mereka mengenal ruang praktik dan alat yang akan
            digunakan. Tim kami mengikuti prosedur sterilisasi alat di setiap kunjungan.
          </p>
          <Link to="/services" className="clinic-link mt-7 border-b border-brand-500 pb-1">
            Lihat layanan <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </Reveal>
      </section>
      <section aria-label="Visi, misi, dan nilai" className="clinic-tint">
        <Reveal className="container-app grid gap-9 py-14 md:grid-cols-3 md:gap-12 md:py-20">
          {principles.map(([title, copy]) => (
            <div key={title}>
              <h2 className="clinic-label">{title}</h2>
              <p className="mt-4 text-lg leading-relaxed tracking-tight">{copy}</p>
            </div>
          ))}
        </Reveal>
      </section>
      <section className="container-app clinic-content">
        <Reveal className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="clinic-heading">
              Kunjungi <em>klinik kami</em>
            </h2>
            <p className="flex gap-3">
              <MapPin className="mt-0.5 shrink-0 text-brand-600" size={19} aria-hidden="true" />
              {settings.address || CLINIC.address.primary.line}
            </p>
            <p className="mt-3 flex gap-3 whitespace-pre-line">
              <Clock3 className="mt-0.5 shrink-0 text-brand-600" size={19} aria-hidden="true" />
              {settings.operatingHours || CLINIC.hours.summary}
            </p>
          </div>
          <Link className="btn-secondary px-6 py-3" to="/contact">
            Lokasi dan kontak <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </Reveal>
      </section>
    </div>
  );
}
