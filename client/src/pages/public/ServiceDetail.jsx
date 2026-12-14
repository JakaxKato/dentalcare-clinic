import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, Clock3 } from "lucide-react";
import { BackLink, BookingLink, Photo, Reveal } from "./ClinicUI";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import { serviceService } from "../../services";
import { formatPriceRange } from "../../utils/format";
import { extractMessage } from "../../services/api";

const ServiceDetail = () => {
  const { slug } = useParams();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    serviceService
      .getBySlug(slug)
      .then(setService)
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <Loader fullScreen />;
  return (
    <div className="clinic-page">
      <div className="container-app clinic-content">
        <BackLink to="/services">Semua layanan</BackLink>
        {error || !service ? (
          <EmptyState icon={AlertTriangle} title="Layanan tidak ditemukan" description={error} />
        ) : (
          <Reveal className="grid items-center gap-8 md:grid-cols-2 lg:gap-20">
            <div className="aspect-[3/2] overflow-hidden rounded-3xl bg-brand-50 md:aspect-[4/5] lg:aspect-square">
              <Photo src={service.image} loading="eager" />
            </div>
            <div>
              <p className="clinic-label">Layanan klinik</p>
              <h1 className="clinic-heading">{service.title}</h1>
              <p className="clinic-copy whitespace-pre-line">{service.description}</p>
              <div className="clinic-rule my-7 space-y-3 border-y py-6">
                {service.duration > 0 && (
                  <p className="inline-flex items-center gap-2">
                    <Clock3
                      size={18}
                      className="text-brand-700 dark:text-brand-400"
                      aria-hidden="true"
                    />
                    {service.duration} menit per sesi
                  </p>
                )}
                <div>
                  <p className="clinic-muted">Perkiraan biaya</p>
                  <p className="my-1 text-2xl font-medium tracking-tight tabular-nums">
                    {formatPriceRange(service.priceRange)}
                  </p>
                  <p className="clinic-muted">
                    Dokter akan mengonfirmasi biaya setelah pemeriksaan.
                  </p>
                </div>
              </div>
              <BookingLink to={`/appointment?service=${service._id}`}>
                Buat Janji untuk Layanan Ini
              </BookingLink>
            </div>
          </Reveal>
        )}
      </div>
    </div>
  );
};
export default ServiceDetail;
