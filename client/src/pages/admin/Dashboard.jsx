import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, RotateCw } from 'lucide-react';
import Skeleton from '../../components/common/Skeleton';
import { appointmentService } from '../../services';
import api from '../../services/api';
import { formatDate } from '../../utils/format';
import { ServiceChart, VisitChart } from './DashboardCharts';

const periods = { '7d': '7 hari', '30d': '30 hari', month: 'Bulan ini' };
const statuses = { pending: 'Menunggu', confirmed: 'Dikonfirmasi', completed: 'Selesai', cancelled: 'Dibatalkan' };
const dateRange = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric',
});

const fetchOverview = async (period) => {
  const { data } = await api.get('/dashboard/admin', { params: { period } });
  if (!data?.data?.actions || !Array.isArray(data.data.trend) || !Array.isArray(data.data.topServices)) {
    throw new Error('Respons dasbor tidak valid.');
  }
  return data.data;
};

function useReport(fetchReport, period) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setFailed(false);
    fetchReport(period)
      .then((report) => {
        if (current) setData(report);
      })
      .catch(() => {
        if (current) setFailed(true);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [fetchReport, period, revision]);

  return { data, failed, loading, retry: () => setRevision((n) => n + 1) };
}

function Retry({ children, retry }) {
  return (
    <div role="alert" className="clinic-rule flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 text-sm">
      <p>{children}</p>
      <button type="button" onClick={retry} className="btn-secondary">
        <RotateCw size={16} aria-hidden="true" /> Coba lagi
      </button>
    </div>
  );
}

function Attention({ actions }) {
  const items = [
    ['Menunggu konfirmasi', actions.pending, 'Hari ini dan seterusnya', '/admin/appointments?attention=pending'],
    ['Terdampak cuti dokter', actions.leaveConflicts, 'Hari ini dan seterusnya', '/admin/appointments?attention=leave'],
    ['Tagihan belum lunas', actions.outstandingInvoices, 'Semua periode', '/admin/invoices?attention=outstanding'],
  ];

  return (
    <section aria-labelledby="attention" className="rounded-2xl bg-brand-50 px-5 py-5 sm:px-7 sm:py-6 dark:bg-brand-600/[0.08]">
      <h2 id="attention" className="text-xl font-medium tracking-tight">Yang Perlu Ditangani Hari Ini</h2>
      <div className="mt-2 grid divide-y divide-brand-900/15 md:mt-5 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-brand-200/20">
        {items.map(([label, count, range, href]) => (
          <Link
            key={href}
            to={href}
            className="group flex items-center justify-between gap-2 py-3 last:pb-0 md:items-start md:py-0 md:px-5 md:first:pl-0 md:last:pr-0 xl:px-8"
          >
            <span className="flex flex-1 items-center gap-4 md:block">
              <span className="block min-w-8 text-3xl font-medium tracking-tight text-brand-900 md:mb-2 md:text-4xl dark:text-brand-300">
                {count}
              </span>
              <span>
                <span className="block text-sm font-medium group-hover:underline underline-offset-4 xl:text-base">{label}</span>
                <span className="mt-0.5 block text-xs text-stone-600 sm:text-sm">{range}</span>
              </span>
            </span>
            <ArrowUpRight size={19} aria-hidden="true" className="shrink-0 motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function ClinicStatistics() {
  const { data: stats, loading, failed, retry } = useReport(appointmentService.stats);
  if (loading) return <Skeleton className="h-40" />;
  if (failed || !stats) return <Retry retry={retry}>Statistik klinik gagal dimuat.</Retry>;
  return (
    <section aria-labelledby="stats" className="clinic-rule border-t pt-7">
      <h2 id="stats" className="text-xl font-medium tracking-tight">Statistik klinik</h2>
      <dl className="my-5 grid grid-cols-3 gap-3">
        {[
          ['Janji temu hari ini', stats.todayCount],
          ['Pasien baru bulan ini', stats.newPatientsThisMonth],
          ['Total janji temu', stats.totalAppointments],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-xs text-stone-600 sm:text-sm">{label}</dt>
            <dd className="mt-1 text-3xl font-medium tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-7 text-sm md:grid-cols-2 md:gap-12">
        <div>
          <h3 className="mb-2 text-base font-medium">Status janji temu · Semua periode</h3>
          <dl>
            {Object.entries(statuses).map(([status, label]) => (
              <div key={status} className="clinic-rule flex justify-between border-t py-2.5">
                <dt>{label}</dt>
                <dd className="font-medium">
                  {stats.byStatus[status]}
                  <span className="ml-2 inline-block w-10 text-right text-stone-500">
                    {Math.round(stats.byStatus[status] * 100 / (stats.totalAppointments || 1))}%
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="mb-2 text-base font-medium">Dokter dengan janji terbanyak · Semua periode</h3>
          {stats.topDentists.length ? (
            <ol>
              {stats.topDentists.map(({ dentistId, name, count }) => (
                <li key={dentistId} className="clinic-rule flex justify-between gap-3 border-t py-2.5">
                  <span>{name}</span><span className="font-medium">{count}</span>
                </li>
              ))}
            </ol>
          ) : <p className="clinic-muted">Belum ada janji temu.</p>}
        </div>
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState('7d');
  const { data, loading, failed, retry } = useReport(fetchOverview, period);

  return (
    <div className="clinic-visible space-y-7 tabular-nums sm:space-y-9">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="clinic-label mb-3">
            {data ? formatDate(data.today, { dateStyle: 'full', timeZone: 'Asia/Jakarta' }) : 'Administrasi'}
          </p>
          <h1 className="dash-title">Ringkasan <em>klinik</em></h1>
        </div>
        <Link to="/admin/appointments" className="clinic-link border-b border-brand-500 pb-1">
          Semua janji temu <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </header>

      {data ? <Attention actions={data.actions} /> : loading && <Skeleton className="h-52" />}

      <section aria-label="Laporan kunjungan" aria-busy={loading}>
        <div className="clinic-rule mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <p className="text-sm text-stone-600" aria-live="polite">
            {loading ? 'Memuat laporan…' : failed ? 'Laporan kunjungan' : (
              <>
                {dateRange.formatRange(new Date(data.startDate), new Date(data.endDate))} WIB
              </>
            )}
          </p>
          <div role="group" aria-label="Periode laporan" className="flex rounded-full border clinic-rule p-1">
            {Object.entries(periods).map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
                className={`rounded-full px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${period === value
                  ? 'bg-brand-500 text-black'
                  : 'hover:bg-brand-50 dark:hover:bg-stone-800'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <Skeleton className="h-80" />
        ) : failed ? (
          <Retry retry={retry}>Laporan kunjungan gagal dimuat.</Retry>
        ) : (
          <div className="grid gap-8 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-12">
            <VisitChart trend={data.trend} />
            <ServiceChart services={data.topServices} />
          </div>
        )}
      </section>

      <ClinicStatistics />
    </div>
  );
}
