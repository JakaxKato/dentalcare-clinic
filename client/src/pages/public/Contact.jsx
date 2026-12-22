import Transition from "../../components/common/Transition";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { Input, Textarea } from "../../components/common/Input";
import { useClinic } from "../../context/ClinicContext";
import { CLINIC } from "../../config/clinic";
import { Reveal } from "./ClinicUI";

const faq = [
  [
    "Apakah perlu membuat janji dahulu?",
    "Kami menyarankan Anda membuat janji agar bisa memilih dokter dan waktu kunjungan. Pemesanan online tersedia setiap hari.",
  ],
  [
    "Apakah klinik menerima BPJS?",
    "Saat ini kami belum bekerja sama dengan BPJS. Hubungi tim klinik untuk informasi asuransi swasta yang tersedia.",
  ],
  [
    "Apakah ada pilihan cicilan?",
    "Cicilan tersedia untuk beberapa perawatan seperti behel, implan, dan veneer. Tanyakan syaratnya kepada tim klinik.",
  ],
  [
    "Bagaimana cara mengubah jadwal?",
    "Hubungi admin melalui WhatsApp atau batalkan janji yang masih menunggu konfirmasi di dashboard dan pilih jadwal baru.",
  ],
  [
    "Apakah anak bisa berobat di sini?",
    "Ya. Dokter kami akan mengenalkan ruang praktik dan alat perawatan dengan cara yang mudah dipahami anak.",
  ],
];

function MessageForm({ name, whatsapp }) {
  const compose = (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = fields.get("email").trim();
    const text = [
      `Halo ${name}, saya ${fields.get("name").trim()}.`,
      email && `Email: ${email}`,
      fields.get("message").trim(),
    ]
      .filter(Boolean)
      .join("\n");
    window.open(
      `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };
  return (
    <form onSubmit={compose} className="clinic-tint space-y-5 rounded-xl p-5 sm:p-8 lg:p-10">
      <div>
        <h2 className="text-3xl font-medium tracking-tight">
          Tulis <em>pesan</em>
        </h2>
        <p className="clinic-muted mt-2">
          Periksa draf di WhatsApp, lalu tekan Kirim di sana. Hindari mencantumkan data medis.
        </p>
      </div>
      <Input
        label="Nama"
        name="name"
        autoComplete="name"
        maxLength={100}
        pattern=".*\S.*"
        required
      />
      <Input
        label="Email (opsional)"
        type="email"
        autoComplete="email"
        name="email"
        maxLength={150}
      />
      <Textarea
        label="Pesan"
        name="message"
        rows={4}
        placeholder="Apa yang ingin Anda tanyakan?"
        maxLength={800}
        required
      />
      <button type="submit" className="btn-primary w-full py-3.5 text-base dark:!text-black">
        <MessageCircle size={19} aria-hidden="true" /> Lanjut ke WhatsApp{" "}
        <ArrowUpRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

export default function Contact() {
  const { settings } = useClinic();
  const name = settings.clinicName || CLINIC.shortName;
  const whatsapp = (settings.whatsapp || CLINIC.whatsappNumber).replace(/\D/g, "");
  const phone = settings.phone || CLINIC.phoneDisplay;
  const email = settings.email || CLINIC.email;
  const [branch, setBranch] = useState("primary");
  const custom = !!(settings.address || settings.mapEmbedUrl);
  const address = settings.address || CLINIC.address[custom ? "primary" : branch].line;
  const query = encodeURIComponent(address);
  const src =
    settings.mapEmbedUrl ||
    (address === CLINIC.address.primary.line
      ? CLINIC.mapEmbedSrc
      : `https://www.google.com/maps?q=${query}&output=embed`);
  return (
    <div className="clinic-page">
      <div className="container-app clinic-content grid items-center gap-10 lg:grid-cols-[1fr_0.95fr] lg:gap-24">
        <Reveal>
          <h1 className="clinic-title mb-5 mt-6">
            Hubungi <em>{name}</em>
          </h1>
          <p className="clinic-copy">
            Punya pertanyaan tentang perawatan, biaya, atau jadwal? Tim klinik siap membantu.
          </p>
          <dl className="mt-8 divide-y divide-stone-900/10 dark:divide-white/15">
            <div className="py-5">
              <dt className="flex items-center gap-3 font-medium">
                <Phone
                  size={19}
                  className="text-brand-700 dark:text-brand-400"
                  aria-hidden="true"
                />
                Telepon dan WhatsApp
              </dt>
              <dd className="ml-8 mt-2 flex flex-wrap gap-x-5 gap-y-2">
                <a className="hover:underline" href={`tel:${phone.replace(/[^+\d]/g, "")}`}>
                  {phone}
                </a>
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="clinic-link border-b border-brand-600"
                >
                  Buka WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div className="py-5">
              <dt className="flex items-center gap-3 font-medium">
                <Mail size={19} className="text-brand-700 dark:text-brand-400" aria-hidden="true" />
                Email
              </dt>
              <dd className="ml-8 mt-2">
                <a className="hover:underline" href={`mailto:${email}`}>
                  {email}
                </a>
              </dd>
            </div>
            <div className="py-5">
              <dt className="flex items-center gap-3 font-medium">
                <Clock3
                  size={19}
                  className="text-brand-700 dark:text-brand-400"
                  aria-hidden="true"
                />
                Jam praktik
              </dt>
              <dd className="ml-8 mt-2 whitespace-pre-line">
                {settings.operatingHours || CLINIC.hours.summary}
              </dd>
            </div>
          </dl>
          <a href="#lokasi" className="clinic-link mt-3 border-b border-brand-500 pb-1">
            <MapPin size={18} aria-hidden="true" /> Lihat lokasi klinik
          </a>
        </Reveal>
        <MessageForm name={name} whatsapp={whatsapp} />
      </div>
      <section className="clinic-tint scroll-mt-16" id="lokasi">
        <div className="container-app grid items-center gap-8 py-14 md:grid-cols-[0.75fr_1fr] lg:gap-20">
          <Reveal>
            <h2 className="clinic-heading">
              Kunjungi <em>klinik</em>
            </h2>
            {!custom && (
              <div className="mb-5 flex flex-wrap gap-3" role="group" aria-label="Pilih cabang">
                {Object.entries(CLINIC.address).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={branch === key}
                    onClick={() => setBranch(key)}
                    className={branch === key ? "btn-primary dark:!text-black" : "btn-secondary"}
                  >
                    {item.label.replace(/^Cabang /, "")}
                  </button>
                ))}
              </div>
            )}
            <Transition as="p" key={address} aria-live="polite" className="clinic-copy">
              {address}
            </Transition>
            <a
              className="clinic-link mt-5 border-b border-brand-500 pb-1"
              href={`https://www.google.com/maps/search/?api=1&query=${query}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Buka Google Maps <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </Reveal>
          <iframe
            title={`Peta ${name} di ${address}`}
            src={src}
            loading="lazy"
            className="h-72 w-full rounded-3xl border-0 lg:h-96"
          />
        </div>
      </section>
      <section className="container-app clinic-section grid items-start gap-5 md:grid-cols-[0.75fr_1fr] lg:gap-20">
        <h2 className="clinic-heading">
          Pertanyaan <em>umum</em>
        </h2>
        <Reveal>
          {faq.map(([question, answer]) => (
            <details key={question} className="clinic-rule group border-t last:border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium">
                {question}
                <ChevronDown
                  size={19}
                  aria-hidden="true"
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="pb-6 pr-6 leading-relaxed">{answer}</p>
            </details>
          ))}
        </Reveal>
      </section>
    </div>
  );
}
