import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, MapPin, Stethoscope } from "lucide-react";
import StatusBadge from "../../components/common/StatusBadge";
import DpButton from "../../components/payment/DpButton";
import { VisitDashboard, VisitSummary } from "../../components/dashboard/VisitDashboard";
import { BookingLink } from "../public/ClinicUI";
import { formatDateTime } from "../../utils/format";
import treatmentRoom from "../../assets/home/perawatan.webp";

const detailLink = (visit) => `/patient/appointments?appointmentId=${visit._id}`;

function NextVisit({ visit, refresh }) {
  return (
    <section className="clinic-tint grid overflow-hidden rounded-3xl md:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0 p-5 sm:p-8 xl:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Kunjungan Berikutnya</h2>
          {visit && <StatusBadge status={visit.status} />}
        </div>
        {visit ? (
          <>
            <h3 className="mb-4 mt-5 text-3xl font-medium tracking-tight sm:text-4xl">
              {visit.serviceId?.title || "Perawatan gigi"}
            </h3>
            <p className="flex items-center gap-2.5">
              <CalendarDays size={18} className="shrink-0" aria-hidden="true" />
              {formatDateTime(visit.appointmentDate, visit.appointmentTime)}
            </p>
            <p className="mt-2 flex items-center gap-2.5">
              <Stethoscope size={18} className="shrink-0" aria-hidden="true" />
              {visit.dentistId?.name || "Dokter belum ditentukan"}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              {visit.canPayDp && (
                <DpButton key={visit._id} appointmentId={visit._id} onPaid={refresh} />
              )}
              {["paid", "partially_refunded"].includes(visit.downPayment?.status) && (
                <span className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                  DP diterapkan
                </span>
              )}
              <Link to={detailLink(visit)} className={visit.canPayDp ? "clinic-link" : "btn-primary dark:!text-black"}>
                Lihat detail <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/contact" className="clinic-link">
                <MapPin size={16} aria-hidden="true" /> Lihat lokasi
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="mb-6 mt-4 max-w-sm text-balance text-2xl font-medium leading-tight tracking-tight sm:text-3xl">
              Belum ada kunjungan mendatang.
            </p>
            <BookingLink>Buat Janji Temu</BookingLink>
          </>
        )}
      </div>
      <div className="relative hidden md:block">
        <img src={treatmentRoom} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </section>
  );
}

export default function PatientDashboard() {
  return (
    <VisitDashboard role="patient">
      {({ nextVisit, upcoming, totalCount, upcomingCount, completedCount }, refresh) => (
        <>
          <NextVisit visit={nextVisit} refresh={refresh} />
          <VisitSummary
            firstLabel="Total janji"
            firstCount={totalCount}
            upcomingCount={upcomingCount}
            completedCount={completedCount}
          />
          {upcoming.length > 1 && (
            <section>
              <h2 className="mb-2 text-2xl font-medium tracking-tight">Jadwal lainnya</h2>
              <ul className="divide-y divide-stone-900/15 dark:divide-white/15">
                {upcoming.slice(1).map((visit) => (
                  <li key={visit._id}>
                    <Link to={detailLink(visit)} className="group flex flex-wrap items-center gap-3 py-4">
                      <div className="min-w-0 flex-1 basis-52">
                        <p className="font-medium">{visit.serviceId?.title || "Perawatan gigi"}</p>
                        <p className="clinic-muted">
                          {visit.dentistId?.name} · {formatDateTime(visit.appointmentDate, visit.appointmentTime)}
                        </p>
                      </div>
                      <StatusBadge status={visit.status} />
                      <ArrowUpRight className="clinic-arrow" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <aside className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-prose">
              <h2 className="mb-2 text-xl font-medium tracking-tight">Tips hari ini</h2>
              <p className="clinic-muted">
                Sikat gigi selama dua menit dengan gerakan kecil dan lembut.
                Jangkau seluruh permukaan gigi hingga garis gusi.
              </p>
            </div>
            <Link to="/blog" className="clinic-link">
              Baca artikel <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </aside>
        </>
      )}
    </VisitDashboard>
  );
}
