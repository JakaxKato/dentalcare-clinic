import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getVisitDashboard } from "../../services/visitDashboard";
import { formatDate } from "../../utils/format";
import { DashboardSkeleton } from "../common/Skeleton";

export function VisitSummary({ firstLabel, firstCount, upcomingCount, completedCount }) {
  const metrics = [
    [firstLabel, firstCount],
    ["Mendatang", upcomingCount],
    ["Total selesai", completedCount],
  ];
  return (
    <dl className="clinic-rule grid grid-cols-3 divide-x divide-stone-900/15 border-y py-5 dark:divide-white/15">
      {metrics.map(([label, count]) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1 pl-3 first:pl-0 sm:pl-8">
          <dt className="text-xs text-stone-600 sm:text-sm dark:text-stone-300">{label}</dt>
          <dd className="text-3xl font-medium tracking-tight tabular-nums sm:text-4xl">{count}</dd>
        </div>
      ))}
    </dl>
  );
}

export function VisitDashboard({ role, children }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => {
    setFailed(false);
    setRevision((current) => current + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    getVisitDashboard(role, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSummary(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [role, revision]);

  if (failed) {
    return (
      <div className="clinic-tint flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5" role="alert">
        <p>Jadwal belum bisa dimuat.</p>
        <button className="btn-secondary" onClick={refresh}>Coba lagi</button>
      </div>
    );
  }

  if (!summary) return <DashboardSkeleton />;

  const name = role === "dentist" ? `drg. ${user.name.replace(/^drg\.\s*/i, "")}` : user.name;
  return (
    <div className="space-y-7 [overflow-wrap:anywhere] sm:space-y-9">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="clinic-label">
            {formatDate(summary.today, { dateStyle: "full", timeZone: "Asia/Jakarta" })}
          </p>
          <h1 className="dash-title mt-3 break-words">Halo, <em>{name}</em></h1>
        </div>
        <Link to={`/${role}/appointments`} className="clinic-link border-b border-brand-500 pb-1">
          Semua janji temu <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </header>
      {children(summary, refresh)}
    </div>
  );
}
