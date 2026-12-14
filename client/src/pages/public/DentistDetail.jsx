import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, CalendarDays } from "lucide-react";
import { BackLink, BookingLink, DentistAvatar, PracticeHours, Reveal } from "./ClinicUI";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import { dentistService } from "../../services";
import { formatCurrency } from "../../utils/format";
import { extractMessage } from "../../services/api";

const DentistDetail = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    dentistService
      .get(id)
      .then(setData)
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loader fullScreen />;
  const { user, profile } = data || {};
  return (
    <div className="clinic-page">
      <div className="container-app clinic-content">
        <BackLink to="/dentists">Semua dokter</BackLink>
        {error || !user ? (
          <EmptyState icon={AlertTriangle} title="Dokter tidak ditemukan" description={error} />
        ) : (
          <>
            <Reveal className="clinic-tint flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center sm:gap-10 lg:p-12">
              <DentistAvatar user={user} className="h-28 w-28 sm:h-40 sm:w-40 lg:h-48 lg:w-48" />
              <div>
                <p className="clinic-label">Profil dokter</p>
                <h1 className="clinic-heading !mb-3">{user.name}</h1>
                <p className="text-lg text-brand-900 dark:text-brand-300">
                  {profile?.specialization || "Dokter gigi umum"}
                  {profile?.experienceYears > 0 && (
                    <> · {profile.experienceYears} tahun pengalaman</>
                  )}
                </p>
              </div>
            </Reveal>
            <Reveal className="mt-10 grid items-start gap-10 md:grid-cols-[1.4fr_1fr] lg:mt-16 lg:gap-20">
              <div className="space-y-7">
                <h2 className="text-3xl font-medium tracking-tight">
                  Tentang <em>dokter</em>
                </h2>
                <p className="clinic-copy whitespace-pre-line">
                  {profile?.bio ||
                    "Silakan hubungi klinik untuk informasi lebih lanjut mengenai dokter ini."}
                </p>
                {profile?.education && (
                  <div className="clinic-rule border-t pt-6">
                    <h3 className="mb-2 text-lg font-medium">Pendidikan</h3>
                    <p className="clinic-muted whitespace-pre-line">{profile.education}</p>
                  </div>
                )}
              </div>
              <aside className="clinic-rule space-y-5 border-t pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0">
                <h2 className="flex items-center gap-3 text-2xl font-medium">
                  <CalendarDays className="text-brand-600" aria-hidden="true" /> Jadwal praktik
                </h2>
                <p>
                  <PracticeHours profile={profile} />
                </p>
                {profile?.consultationFee > 0 && (
                  <div>
                    <p className="clinic-muted">Biaya konsultasi</p>
                    <p className="text-xl font-medium">{formatCurrency(profile.consultationFee)}</p>
                  </div>
                )}
                <BookingLink to={`/appointment?dentist=${user._id}`}>
                  Buat Janji Konsultasi
                </BookingLink>
              </aside>
            </Reveal>
          </>
        )}
      </div>
    </div>
  );
};
export default DentistDetail;
