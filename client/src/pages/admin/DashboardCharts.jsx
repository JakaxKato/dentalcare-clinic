import { formatDate } from '../../utils/format';

const dayLabel = (date) => formatDate(date, { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' });
const series = [
  { key: 'scheduled', label: 'Terjadwal', color: 'text-brand-700 dark:text-brand-400' },
  { key: 'completed', label: 'Selesai', color: 'text-stone-900 dark:text-stone-100' },
];

function Lines({ trend }) {
  const step = Math.ceil(Math.max(...trend.map((day) => day.scheduled)) / 4);
  const max = step * 4;
  const last = trend.length - 1;
  const x = (i) => last === 0 ? 50 : (i / last) * 100;
  const y = (count) => 100 - (count / max) * 100;
  const ticks = [...new Set([0, Math.round(last / 3), Math.round(2 * last / 3), last])];

  return (
    <div aria-hidden="true" className="relative ml-9 mr-6 mb-9 mt-7 h-40 text-xs text-stone-500 sm:h-44">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="absolute inset-x-0 border-t clinic-rule" style={{ top: `${i * 25}%` }}>
          <span className="absolute right-full mr-3 -translate-y-1/2">{max - i * step}</span>
        </div>
      ))}
      {ticks.map((i) => (
        <span key={i} className="absolute top-full mt-3 -translate-x-1/2 whitespace-nowrap" style={{ left: `${x(i)}%` }}>
          {dayLabel(trend[i].date)}
        </span>
      ))}
      {series.map(({ key, color }) => {
        const points = trend.map((day, i) => `${x(i)},${y(day[key])}`).join(' ');
        const scheduled = key === 'scheduled';
        return (
          <svg key={key} className={`absolute inset-0 h-full w-full overflow-visible ${color}`}>
            {last > 0 && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="overflow-visible">
                {scheduled && <polygon points={`0,100 ${points} 100,100`} fill="currentColor" opacity=".075" />}
                <polyline
                  points={points}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={scheduled ? 3 : 2}
                  strokeDasharray={scheduled ? undefined : '5 5'}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
            {trend.map((day, i) => (
              <circle
                key={day.date}
                cx={`${x(i)}%`}
                cy={`${y(day[key])}%`}
                r={(scheduled ? 4.5 : 3) * (last > 7 ? 0.65 : 1)}
                fill="currentColor"
              >
                <title>{`${dayLabel(day.date)} · ${day.scheduled} terjadwal, ${day.completed} selesai`}</title>
              </circle>
            ))}
          </svg>
        );
      })}
    </div>
  );
}

export function VisitChart({ trend }) {
  const hasVisits = trend.some(({ scheduled }) => scheduled > 0);
  return (
    <section aria-labelledby="trend">
      <h2 id="trend" className="text-xl font-medium tracking-tight">Tren Janji Temu</h2>
      {!hasVisits ? (
        <p className="clinic-muted mt-3">Belum ada janji temu pada periode ini.</p>
      ) : (
        <>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {series.map(({ key, label, color }) => (
              <div key={key} className="flex items-center gap-2">
                <dt className="flex items-center gap-2">
                  <span aria-hidden="true" className={`w-5 border-t-[3px] border-current ${color} ${key === 'completed' ? 'border-dashed' : ''}`} />
                  {label}
                </dt>
                <dd className="text-base font-semibold">{trend.reduce((sum, day) => sum + day[key], 0)}</dd>
              </div>
            ))}
          </dl>
          <Lines trend={trend} />
          <p className="clinic-muted pt-1">
            Terjadwal mencakup janji yang menunggu konfirmasi, sudah dikonfirmasi, dan selesai pada tanggal kunjungan.
          </p>
          <details className="mt-2 text-sm">
            <summary className="w-fit cursor-pointer py-1 font-medium text-brand-900 underline-offset-4 hover:underline dark:text-brand-300">
              Rincian per hari
            </summary>
            <table className="mt-2 w-full text-right">
              <thead>
                <tr>
                  <th scope="col" className="text-left">Tanggal</th>
                  <th scope="col">Terjadwal</th>
                  <th scope="col">Selesai</th>
                </tr>
              </thead>
              <tbody>
                {trend.map(({ date, scheduled, completed }) => (
                  <tr key={date} className="clinic-rule border-t">
                    <th scope="row" className="py-2 text-left font-normal">{dayLabel(date)}</th>
                    <td>{scheduled}</td>
                    <td>{completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

export function ServiceChart({ services }) {
  const peak = Math.max(1, ...services.map(({ count }) => count));
  return (
    <section aria-labelledby="services" className="clinic-rule border-t pt-6 md:border-l md:border-t-0 md:pl-7 md:pt-0 xl:pl-10">
      <h2 id="services" className="text-xl font-medium tracking-tight">Layanan Paling Dipilih</h2>
      {services.length === 0 ? (
        <p className="clinic-muted mt-3">Belum ada layanan yang dipilih pada periode ini.</p>
      ) : (
        <>
          <p className="clinic-muted mt-2">Jumlah janji temu yang tidak dibatalkan.</p>
          <ol className="mt-5 space-y-5 text-sm">
            {services.map(({ serviceId, title, count }) => (
              <li key={serviceId}>
                <div className="mb-2 flex justify-between gap-3">
                  <span className="min-w-0 break-words">{title}</span>
                  <span className="font-semibold">{count}</span>
                </div>
                <div aria-hidden="true" className="h-2 rounded-full bg-stone-900/[0.07] dark:bg-white/10">
                  <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${count * 100 / peak}%` }} />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
