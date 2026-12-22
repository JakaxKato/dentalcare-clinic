import { useEffect, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import ServiceCard from "../../components/cards/ServiceCard";
import { CardGridSkeleton } from "../../components/common/Skeleton";
import EmptyState from "../../components/common/EmptyState";
import { PageHero, Reveal, SearchBox } from "./ClinicUI";
import banner from "../../assets/layanan.webp";
import { serviceService } from "../../services";
import { extractMessage } from "../../services/api";

const Services = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    serviceService
      .list(true)
      .then(setServices)
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const query = search.trim().toLowerCase();
  const filtered = services.filter((service) => service.title.toLowerCase().includes(query));
  return (
    <div className="clinic-page">
      <PageHero
        label="Layanan klinik"
        title={
          <>
            Pilihan <em>perawatan</em>
          </>
        }
        image={banner}
      >
        Bandingkan durasi dan perkiraan biaya, dari pemeriksaan rutin hingga perawatan estetika.
      </PageHero>
      <section className="container-app clinic-content">
        <div className="clinic-toolbar">
          <h2 aria-live="polite">
            {query ? "Hasil pencarian" : "Semua layanan"}
            {!loading && !error && (
              <span className="ml-2 text-base font-normal text-stone-500 dark:text-stone-400">
                ({filtered.length})
              </span>
            )}
          </h2>
          <SearchBox placeholder="Cari layanan" value={search} onChange={setSearch} />
        </div>
        {loading ? (
          <CardGridSkeleton />
        ) : error ? (
          <EmptyState icon={AlertTriangle} title="Gagal memuat layanan" description={error} />
        ) : !filtered.length ? (
          <EmptyState
            icon={Search}
            title="Layanan tidak ditemukan"
            description={
              query ? "Coba kata kunci lain." : "Hubungi klinik untuk informasi layanan."
            }
            action={
              query && (
                <button className="btn-secondary" onClick={() => setSearch("")}>
                  Hapus pencarian
                </button>
              )
            }
          />
        ) : (
          <div className="grid gap-x-9 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((service, index) => (
              <Reveal layout index={index} key={service._id}><ServiceCard service={service} /></Reveal>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
export default Services;
