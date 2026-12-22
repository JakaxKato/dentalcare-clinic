import { useEffect, useState } from "react";
import { AlertTriangle, Stethoscope } from "lucide-react";
import { PageHero, Reveal, SearchBox } from "./ClinicUI";
import banner from "../../assets/dokter.webp";
import DentistCard from "../../components/cards/DentistCard";
import { CardGridSkeleton } from "../../components/common/Skeleton";
import EmptyState from "../../components/common/EmptyState";
import { dentistService } from "../../services";
import { extractMessage } from "../../services/api";

const Dentists = () => {
  const [dentists, setDentists] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    dentistService
      .list()
      .then(setDentists)
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const query = search.trim().toLowerCase();
  const visible = dentists
    .filter(
      ({ user, profile }) =>
        user?._id &&
        [user.name, profile?.specialization || "Dokter gigi umum"].some((value) =>
          value?.toLowerCase().includes(query),
        ),
    )
    .sort((a, b) => Number(!!b.user.avatar) - Number(!!a.user.avatar));
  return (
    <div className="clinic-page">
      <PageHero
        image={banner}
        label="Tim dokter"
        title={
          <>
            Kenali <em>dokter kami</em>
          </>
        }
      >
        Temukan dokter sesuai kebutuhan Anda dan lihat jadwal praktiknya sebelum membuat janji.
      </PageHero>
      <section className="container-app clinic-content">
        <div className="clinic-toolbar">
          <h2 aria-live="polite">
            {query ? "Hasil pencarian" : "Semua dokter"}
            {!loading && !error && (
              <span className="ml-2 text-base font-normal text-stone-500 dark:text-stone-400">
                ({visible.length})
              </span>
            )}
          </h2>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Cari nama atau spesialisasi"
          />
        </div>
        {loading ? (
          <CardGridSkeleton />
        ) : error ? (
          <EmptyState icon={AlertTriangle} title="Gagal memuat dokter" description={error} />
        ) : !visible.length ? (
          <EmptyState
            icon={Stethoscope}
            title={query ? "Dokter tidak ditemukan" : "Belum ada dokter"}
            action={
              query && (
                <button className="btn-secondary" onClick={() => setSearch("")}>
                  Hapus pencarian
                </button>
              )
            }
          />
        ) : (
          <div className="grid gap-x-12 md:grid-cols-2">
            {visible.map((entry, index) => (
              <Reveal layout index={index} key={entry.user._id}><DentistCard entry={entry} /></Reveal>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
export default Dentists;
