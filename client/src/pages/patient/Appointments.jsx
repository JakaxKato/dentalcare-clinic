import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import DpButton from '../../components/payment/DpButton';
import useAppointmentDetail from '../../hooks/useAppointmentDetail';
import { appointmentService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/format';
import { getAppointmentCalendarLink } from '../../utils/appointmentCalendar';
import { extractMessage } from '../../services/api';

const STATUS_LABELS = {
  all: 'Semua',
  pending: 'Menunggu',
  confirmed: 'Dikonfirmasi',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

const PatientAppointments = () => {
  const toast = useToast();
  const [result, setResult] = useState({ data: [], count: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const { selected, setSelected, close } = useAppointmentDetail();
  const calendarLink = getAppointmentCalendarLink(selected);

  const load = () => setRevision((current) => current + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    appointmentService.minePaged({ page, status: filter === 'all' ? undefined : filter })
      .then((next) => {
        if (!active) return;
        const lastPage = Math.max(1, next.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(next);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractMessage(err, 'Gagal memuat riwayat appointment'));
        setLoading(false);
      });
    return () => { active = false; };
  }, [filter, page, revision]);

  const cancel = async (id) => {
    if (!window.confirm('Yakin ingin membatalkan appointment ini?')) return;
    try {
      await appointmentService.updateStatus(id, { status: 'cancelled' });
      toast.success('Appointment dibatalkan');
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="dash-title">Riwayat <em>janji temu</em></h1>
        <Link to="/appointment" className="btn-primary text-sm inline-flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Buat Janji Temu
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(STATUS_LABELS).map(([status, label]) => (
          <button
            key={status}
            aria-pressed={filter === status}
            onClick={() => { setFilter(status); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-sm font-medium ${
              filter === status ? 'bg-brand-500 text-black' : 'bg-white text-stone-700 border border-stone-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader />
      ) : error ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4" role="alert">
          <p className="text-sm">{error}</p>
          <button onClick={load} className="btn-secondary text-sm">Coba lagi</button>
        </div>
      ) : result.data.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Tidak ada janji temu" description="Coba filter lain atau buat janji baru." />
      ) : (
        <div className="card divide-y divide-stone-100">
          {result.data.map((a) => (
            <div key={a._id} className="p-4 flex flex-wrap items-center gap-4 justify-between">
              <div className="min-w-0 flex-auto sm:basis-48">
                <p className="font-semibold">{a.serviceId?.title || '-'}</p>
                <p className="text-sm text-stone-500">
                  {a.dentistId?.name || '-'} · {formatDateTime(a.appointmentDate, a.appointmentTime)}
                </p>
                {a.complaint && <p className="text-xs text-stone-500 mt-1">"{a.complaint}"</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={a.status} />
                {['pending', 'confirmed'].includes(a.status) && (
                  <DpButton appointmentId={a._id} onPaid={load} />
                )}
                <button onClick={() => setSelected(a)} className="btn-secondary text-xs">Detail</button>
                {a.status === 'pending' && (
                  <button onClick={() => cancel(a._id)} className="btn-danger text-xs">Batalkan</button>
                )}
                {a.status === 'completed' && (
                  <Link to={`/patient/testimonials?appointmentId=${a._id}`} className="btn-primary text-xs">Beri Testimoni</Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && result.totalPages > 1 && (
        <nav aria-label="Halaman riwayat appointment" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-500" aria-live="polite">
            Halaman {page} dari {result.totalPages} · {result.count} appointment
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary text-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Sebelumnya
            </button>
            <button type="button" className="btn-secondary text-sm" disabled={page >= result.totalPages} onClick={() => setPage(page + 1)}>
              Berikutnya
            </button>
          </div>
        </nav>
      )}

      <Modal open={!!selected} onClose={close} title="Detail Janji Temu" size="lg">
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <Info label="Layanan" value={selected.serviceId?.title} />
              <Info label="Dokter" value={selected.dentistId?.name} />
              <Info label="Tanggal" value={formatDateTime(selected.appointmentDate, selected.appointmentTime)} />
              <div>
                <p className="text-xs text-stone-500">Status</p>
                <StatusBadge status={selected.status} />
              </div>
            </div>
            {selected.complaint && <Info label="Keluhan" value={selected.complaint} />}
            {selected.diagnosis && <Info label="Diagnosis" value={selected.diagnosis} />}
            {selected.treatmentNotes && <Info label="Catatan Tindakan" value={selected.treatmentNotes} />}
            {selected.recommendation && <Info label="Rekomendasi" value={selected.recommendation} />}
            {calendarLink && (
              <a href={calendarLink} download="dentalcare-appointment.ics" className="btn-secondary inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4" /> Tambah ke Kalender
              </a>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

const Info = ({ label, value }) => (
  <div>
    <p className="text-xs text-stone-500">{label}</p>
    <p className="font-medium">{value || '-'}</p>
  </div>
);

export default PatientAppointments;
