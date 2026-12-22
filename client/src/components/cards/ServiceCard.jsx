import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3 } from "lucide-react";
import { formatPriceRange } from "../../utils/format";
import { Photo } from "../../pages/public/ClinicUI";

export default function ServiceCard({ service }) {
  return (
    <Link
      to={`/services/${service.slug}`}
      className="group block space-y-5"
    >
      <div className="service-photo aspect-[1.52] overflow-hidden rounded-xl bg-brand-50">
        <Photo sizes="(min-width:1024px) 32vw, (min-width:640px) 48vw, 95vw" src={service.image} className="clinic-zoom" />
      </div>
      <div>
        <h3 className="flex items-start justify-between gap-2 text-xl font-semibold leading-tight tracking-tight lg:text-2xl lg:leading-tight">
          {service.title} <ArrowUpRight aria-hidden="true" className="clinic-arrow mt-0.5" />
        </h3>
        <p className="clinic-muted mt-2 line-clamp-2">{service.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
          <span className="font-medium text-brand-900 dark:text-brand-300">
            {formatPriceRange(service.priceRange)}
          </span>
          {service.duration > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={14} aria-hidden="true" />
              {service.duration} menit
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
