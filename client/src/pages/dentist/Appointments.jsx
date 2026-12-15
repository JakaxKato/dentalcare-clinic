import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { Textarea } from '../../components/common/Input';
import useAppointmentDetail from '../../hooks/useAppointmentDetail';
import usePagedList from '../../hooks/usePagedList';
import { appointmentService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/format';
import { extractMessage } from '../../services/api';

const DentistAppointments = () => {
  const toast = useToast();
  const [filter, setFilter] = useState('all');
  const [date, setDate] = useState('');
  const { selected: active, setSelected: setActive, close } = useAppointmentDetail();
  const [notes, setNotes] = useState({ diagnosis: '', treatmentNotes: '', recommendation: '' });
  const { data: appts, loading, error, reload: load, page, totalPages, setPage } = usePagedList(
    appointmentService.listPaged,
    { status: filter === 'all' ? undefined : filter, date: date || undefined }
  );

  useEffect(() => {
    if (!active) return;
    setNotes({
      diagnosis: active.diagnosis || '',
      treatmentNotes: active.treatmentNotes || '',
      recommendation: active.recommendation || '',
    });
  }, [active]);

  const transition = async (id, status, extra = {}) => {
    try {
      await appointmentService.updateStatus(id, { status, ...extra });
      toast.success('Status janji temu diperbarui');
      close();
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="dash-title">Janji temu <em>saya</em></h1>

      <div className="flex flex-wrap gap-3 items-center">
        <select aria-label="Filter status" className="input max-w-[200px]" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="confirmed">Dikonfirmasi</option>
          <option value="completed">Selesai</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
        <input type="date" aria-label="Filter tanggal" className="input max-w-[200px]" value={date} onChange={(e) => setDate(e.target.value)} />
        {date && (
          <button className="btn-ghost text-sm" onClick={() => setDate('')}>Reset Tanggal</button>
        )}
      </div>

      {loading ? <Loader /> : error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p>{error}</p>
          <button onClick={load} className="btn-secondary">Coba lagi</button>
        </div>
      ) : appts.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Tidak ada janji temu" />
      ) : (
        <div className="card divide-y divide-stone-100">
          {appts.map((a) => (
            <div key={a._id} className="p-4 flex flex-wrap items-center gap-3 justify-between">
              <div className="min-w-0 flex-auto sm:basis-48">
                <p className="font-semibold">{a.patientId?.name}</p>
                <p className="text-sm text-stone-500">
                  {a.serviceId?.title} · {formatDateTime(a.appointmentDate, a.appointmentTime)}
                </p>
                {a.complaint && <p className="text-xs text-stone-500 mt-1 italic">"{a.complaint}"</p>}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={a.status} />
                {a.status === 'pending' && (
                  <button onClick={() => transition(a._id, 'confirmed')} className="btn-secondary text-xs">Konfirmasi</button>
                )}
                {a.status === 'confirmed' && (
                  <button onClick={() => setActive(a)} className="btn-primary text-xs">Selesai + Catatan</button>
                )}
                {['pending', 'confirmed'].includes(a.status) && (
                  <button onClick={() => transition(a._id, 'cancelled')} className="btn-danger text-xs">Batalkan</button>
                )}
                <Link to={`/dentist/treatment/${a._id}`} className="btn-primary text-xs">Tindakan</Link>
                <button onClick={() => setActive(a)} className="btn-ghost text-xs">Detail</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && <Pagination page={page} totalPages={totalPages} setPage={setPage} />}

      <Modal open={!!active} onClose={close} title="Detail Janji Temu" size="lg">
        {active && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Pasien" value={active.patientId?.name} />
              <Info label="Telepon" value={active.patientId?.phone} />
              <Info label="Layanan" value={active.serviceId?.title} />
              <Info label="Jadwal" value={formatDateTime(active.appointmentDate, active.appointmentTime)} />
            </div>
            {active.complaint && <Info label="Keluhan" value={active.complaint} />}
            <StatusBadge status={active.status} />
            {active.status === 'pending' && (
              <div>
                <button onClick={() => transition(active._id, 'confirmed')} className="btn-primary dark:!text-black">
                  Konfirmasi Janji Temu
                </button>
              </div>
            )}

            {active.status === 'confirmed' && (
              <div className="border-t border-stone-100 pt-4 space-y-3">
                <h4 className="font-semibold">Catatan Tindakan</h4>
                <Textarea label="Diagnosis" value={notes.diagnosis} onChange={(e) => setNotes({ ...notes, diagnosis: e.target.value })} />
                <Textarea label="Tindakan Dilakukan" value={notes.treatmentNotes} onChange={(e) => setNotes({ ...notes, treatmentNotes: e.target.value })} />
                <Textarea label="Rekomendasi" value={notes.recommendation} onChange={(e) => setNotes({ ...notes, recommendation: e.target.value })} />
                <button
                  onClick={() => transition(active._id, 'completed', notes)}
                  className="btn-primary"
                >
                  Tandai Selesai
                </button>
              </div>
            )}

            {(active.diagnosis || active.treatmentNotes || active.recommendation) && active.status === 'completed' && (
              <div className="border-t border-stone-100 pt-4 space-y-2">
                <Info label="Diagnosis" value={active.diagnosis} />
                <Info label="Tindakan" value={active.treatmentNotes} />
                <Info label="Rekomendasi" value={active.recommendation} />
              </div>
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
    <p className="font-medium whitespace-pre-line">{value || '-'}</p>
  </div>
);

export default DentistAppointments;
