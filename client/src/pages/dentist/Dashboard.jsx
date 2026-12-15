import { ArrowUpRight, CalendarCheck } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/common/StatusBadge";
import { VisitDashboard, VisitSummary } from "../../components/dashboard/VisitDashboard";

function VisitRow({ visit }) {
  const treatment = visit.status === "confirmed";
  const destination = treatment
    ? `/dentist/treatment/${visit._id}`
    : `/dentist/appointments?appointmentId=${visit._id}`;
  const action = treatment ? "Buka tindakan" : visit.status === "pending" ? "Tinjau" : "Lihat riwayat";
  return (
    <li>
      <Link
        to={destination}
        className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto_9rem] sm:gap-5"
      >
        <time className="self-start text-xl font-medium tabular-nums tracking-tight sm:self-center sm:text-2xl">
          {visit.appointmentTime}
        </time>
        <div className="clinic-rule border-l pl-4 sm:pl-5">
          <p className="text-lg font-medium leading-tight">{visit.patientId?.name || "Pasien"}</p>
          <p className="clinic-muted mt-1">{visit.serviceId?.title || "Perawatan gigi"}</p>
        </div>
        <div className="col-start-2 pl-4 sm:col-start-auto sm:pl-0">
          <StatusBadge status={visit.status} />
        </div>
        <span className="col-start-2 inline-flex items-center gap-1.5 pl-4 text-sm font-medium text-brand-900 sm:col-start-auto sm:justify-end sm:pl-0 dark:text-brand-300">
          {action} <ArrowUpRight className="clinic-arrow" aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

export default function DentistDashboard() {
  return (
    <VisitDashboard role="dentist">
      {({ appointments, upcomingCount, completedCount }) => (
        <>
          <VisitSummary
            firstLabel="Janji hari ini"
            firstCount={appointments.filter((visit) => visit.status !== "cancelled").length}
            upcomingCount={upcomingCount}
            completedCount={completedCount}
          />
          <section>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl font-medium tracking-tight">Jadwal Hari Ini</h2>
              <span className="clinic-muted">Waktu klinik (WIB)</span>
            </div>
            {appointments.length === 0 ? (
              <div className="clinic-tint mt-5 flex flex-col items-center rounded-3xl px-5 py-12 text-center">
                <CalendarCheck size={32} strokeWidth={1.5} className="mb-3 text-brand-900 dark:text-brand-300" aria-hidden="true" />
                <p className="text-lg font-medium">Tidak ada janji temu hari ini.</p>
                <Link to="/dentist/appointments" className="btn-secondary mt-5">
                  Lihat jadwal lain
                </Link>
              </div>
            ) : (
              <ol className="clinic-rule divide-y divide-stone-900/15 border-b dark:divide-white/15">
                {appointments.map((visit) => <VisitRow key={visit._id} visit={visit} />)}
              </ol>
            )}
          </section>
        </>
      )}
    </VisitDashboard>
  );
}
