import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import idLocale from '@fullcalendar/core/locales/id';
import { CalendarDays, CalendarRange, Download, List } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { Input } from '../../components/common/Input';
import usePagedList from '../../hooks/usePagedList';
import { appointmentService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatDate, getClinicDateKey } from '../../utils/format';
import { extractMessage } from '../../services/api';

const AdminAppointments = () => {
  const toast = useToast();
  const [params] = useSearchParams();
  const attention = ['pending', 'leave'].includes(params.get('attention')) ? params.get('attention') : undefined;
  const [filter, setFilter] = useState('all');
  const [date, setDate] = useState('');
  const [view, setView] = useState('table');
  const [active, setActive] = useState(null);
  const [reschedule, setReschedule] = useState({ open: false, data: null, date: '', time: '' });
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');
  const [rescheduleSaving, setRescheduleSaving] = useState(false);
  const [rescheduleRevision, setRescheduleRevision] = useState(0);

  const { data: appts, loading, error, reload: load, page, totalPages, setPage } = usePagedList(
    appointmentService.listPaged,
    attention ? { attention } : { status: filter === 'all' ? undefined : filter, date: date || undefined }
  );

  useEffect(() => {
    if (!reschedule.open || !reschedule.data || !reschedule.date) {
      setRescheduleSlots([]);
      setRescheduleError('');
      setRescheduleLoading(false);
      return;
    }
    let current = true;
    setRescheduleSlots([]);
    setRescheduleLoading(true);
    setRescheduleError('');
    appointmentService
      .rescheduleAvailability(reschedule.data._id, reschedule.date)
      .then((result) => {
        if (!current) return;
        setRescheduleSlots(result.slots);
        if (result.leaveBlock) {
          setRescheduleError('Dokter sedang tidak praktik. Pilih tanggal lain.');
        } else if (!result.slots.length) {
          setRescheduleError('Tidak ada jam tersedia. Pilih tanggal lain.');
        }
      })
      .catch((err) => {
        if (current) setRescheduleError(extractMessage(err, 'Gagal memuat slot'));
      })
      .finally(() => {
        if (current) setRescheduleLoading(false);
      });
    return () => {
      current = false;
    };
  }, [reschedule.open, reschedule.data, reschedule.date, rescheduleRevision]);

  const calendarEvents = useMemo(
    () =>
      appts.map((appointment) => {
        const dateKey = String(appointment.appointmentDate).slice(0, 10);
        const duration = appointment.durationMinutes ?? appointment.serviceId?.duration ?? 30;
        const [hour, minute] = appointment.appointmentTime.split(':').map(Number);
        const endMinutes = hour * 60 + minute + duration;
        const end = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(
          endMinutes % 60
        ).padStart(2, '0')}`;
        return {
          id: appointment._id,
          title: `${appointment.patientId?.name || 'Pasien'} - ${
            appointment.serviceId?.title || 'Layanan'
          }`,
          start: `${dateKey}T${appointment.appointmentTime}:00`,
          end: `${dateKey}T${end}:00`,
          backgroundColor:
            appointment.status === 'completed'
              ? '#059669'
              : appointment.status === 'confirmed'
                ? '#0284c7'
                : appointment.status === 'cancelled'
                  ? '#94a3b8'
                  : '#d97706',
          borderColor: 'transparent',
          extendedProps: { appointment },
        };
      }),
    [appts]
  );

  const openReschedule = (appointment) => {
    const currentDate = String(appointment.appointmentDate).slice(0, 10);
    const today = getClinicDateKey();
    setReschedule({
      open: true,
      data: appointment,
      date: currentDate < today ? today : currentDate,
      time: '',
    });
  };

  const transition = async (id, status) => {
    try {
      await appointmentService.updateStatus(id, { status });
      toast.success(`Status: ${status}`);
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Hapus appointment?')) return;
    try {
      await appointmentService.remove(id);
      toast.success('Appointment dihapus');
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  const submitReschedule = async () => {
    if (rescheduleSaving || rescheduleLoading || !rescheduleSlots.includes(reschedule.time)) return;
    setRescheduleSaving(true);
    try {
      await appointmentService.reschedule(reschedule.data._id, {
        appointmentDate: reschedule.date,
        appointmentTime: reschedule.time,
      });
      toast.success('Appointment berhasil di-reschedule');
      setReschedule({ open: false, data: null, date: '', time: '' });
      load();
    } catch (err) {
      if ([400, 409].includes(err.response?.status)) {
        setReschedule((current) => ({ ...current, time: '' }));
        setRescheduleRevision((revision) => revision + 1);
      }
      toast.error(extractMessage(err));
    } finally {
      setRescheduleSaving(false);
    }
  };

  const closeReschedule = () => {
    if (!rescheduleSaving) setReschedule({ open: false, data: null, date: '', time: '' });
  };

  const exportCSV = () => {
    const headers = ['Tanggal', 'Jam', 'Pasien', 'Dokter', 'Layanan', 'Status', 'Keluhan'];
    const rows = appts.map((a) => [
      formatDate(a.appointmentDate),
      a.appointmentTime,
      a.patientId?.name || '',
      a.dentistId?.name || '',
      a.serviceId?.title || '',
      a.status,
      (a.complaint || '').replace(/[\r\n,]/g, ' '),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `appointments-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Loader />;
  if (error) return (
    <div role="alert" className="space-y-3">
      <p>{error}</p>
      <button onClick={load} className="btn-secondary">Coba lagi</button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="dash-title">Janji temu <em>klinik</em></h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setView(view === 'table' ? 'calendar' : 'table')}
            className="btn-secondary text-sm inline-flex items-center gap-1.5"
          >
            {view === 'table' ? (
              <CalendarRange className="w-4 h-4" />
            ) : (
              <List className="w-4 h-4" />
            )}
            {view === 'table' ? 'Kalender' : 'Daftar'}
          </button>
          <button onClick={exportCSV} className="btn-secondary text-sm inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Ekspor CSV{totalPages > 1 ? ' halaman ini' : ''}
          </button>
        </div>
      </div>

      {attention ? (
        <div className="clinic-tint flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm">
          <p>
            <strong>{attention === 'leave' ? 'Terdampak cuti dokter' : 'Menunggu konfirmasi'}</strong>
            {' · '}Hari ini dan seterusnya
          </p>
          <Link className="underline underline-offset-4" to="/admin/appointments">Lihat semua janji temu</Link>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3 items-center">
          <select aria-label="Status janji temu" className="input max-w-[200px]" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="confirmed">Dikonfirmasi</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          <input aria-label="Tanggal janji temu" type="date" className="input max-w-[200px]" value={date} onChange={(e) => setDate(e.target.value)} />
          {date && <button className="btn-ghost text-sm" onClick={() => setDate('')}>Reset</button>}
        </div>
      )}

      {appts.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Tidak ada janji temu" />
      ) : view === 'calendar' ? (
        <div className="card p-3 md:p-5 overflow-x-auto">
          <div className="min-w-[760px]">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="timeGridWeek"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay',
              }}
              buttonText={{ today: 'Hari ini', month: 'Bulan', week: 'Minggu', day: 'Hari' }}
              locale={idLocale}
              firstDay={1}
              slotMinTime="08:00:00"
              slotMaxTime="20:00:00"
              allDaySlot={false}
              height="auto"
              events={calendarEvents}
              eventClick={(info) => setActive(info.event.extendedProps.appointment)}
            />
          </div>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-stone-600">
              <tr>
                <th className="px-3 py-3 text-left">Jadwal</th>
                <th className="px-3 py-3 text-left">Pasien</th>
                <th className="px-3 py-3 text-left">Dokter</th>
                <th className="px-3 py-3 text-left">Layanan</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {appts.map((a) => (
                <tr key={a._id}>
                  <td className="px-3 py-3 whitespace-nowrap">{formatDateTime(a.appointmentDate, a.appointmentTime)}</td>
                  <td className="px-3 py-3">{a.patientId?.name}</td>
                  <td className="px-3 py-3">{a.dentistId?.name}</td>
                  <td className="px-3 py-3">{a.serviceId?.title}</td>
                  <td className="px-3 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-3 py-3 text-right space-x-1 whitespace-nowrap">
                    <button onClick={() => setActive(a)} className="btn-ghost text-xs">Detail</button>
                    {a.status === 'pending' && (
                      <button onClick={() => transition(a._id, 'confirmed')} className="btn-secondary text-xs">Konfirmasi</button>
                    )}
                    {['pending', 'confirmed'].includes(a.status) && (
                      <>
                        <button onClick={() => openReschedule(a)} className="btn-ghost text-xs">Ubah jadwal</button>
                        <button onClick={() => transition(a._id, 'cancelled')} className="btn-danger text-xs">Batalkan</button>
                      </>
                    )}
                    <button onClick={() => remove(a._id)} className="btn-danger text-xs">Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} setPage={setPage} />

      <Modal open={!!active} onClose={() => setActive(null)} title="Detail Appointment" size="lg">
        {active && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info label="Pasien" value={active.patientId?.name} />
            <Info label="Telepon Pasien" value={active.patientId?.phone} />
            <Info label="Dokter" value={active.dentistId?.name} />
            <Info label="Layanan" value={active.serviceId?.title} />
            <Info label="Jadwal" value={formatDateTime(active.appointmentDate, active.appointmentTime)} />
            <Info label="Status" value={active.status} />
            <div className="col-span-2"><Info label="Keluhan" value={active.complaint} /></div>
            <div className="col-span-2"><Info label="Diagnosis" value={active.diagnosis} /></div>
            <div className="col-span-2"><Info label="Tindakan" value={active.treatmentNotes} /></div>
            <div className="col-span-2"><Info label="Rekomendasi" value={active.recommendation} /></div>
          </div>
        )}
      </Modal>

      <Modal
        open={reschedule.open}
        onClose={closeReschedule}
        title="Reschedule Appointment"
      >
        <div className="space-y-3">
          <Input
            label="Tanggal Baru"
            type="date"
            value={reschedule.date}
            onChange={(e) => setReschedule({ ...reschedule, date: e.target.value, time: '' })}
            min={getClinicDateKey()}
            disabled={rescheduleSaving}
          />
          <label className="block">
            <span className="label">Jam Baru</span>
            <select
              className={`input ${rescheduleError ? 'border-rose-400' : ''}`}
              value={reschedule.time}
              onChange={(e) => setReschedule({ ...reschedule, time: e.target.value })}
              disabled={rescheduleSaving || rescheduleLoading || rescheduleSlots.length === 0}
            >
              <option value="">
                {rescheduleLoading ? 'Memuat slot...' : 'Pilih jam'}
              </option>
              {rescheduleSlots.map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
            {rescheduleError && <p className="text-xs text-rose-600 mt-1">{rescheduleError}</p>}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={closeReschedule} disabled={rescheduleSaving} className="btn-ghost">Batal</button>
            <button
              onClick={submitReschedule}
              className="btn-primary"
              disabled={rescheduleSaving || rescheduleLoading || !rescheduleSlots.includes(reschedule.time)}
            >
              {rescheduleSaving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const Info = ({ label, value }) => (
  <div>
    <p className="text-xs text-stone-500">{label}</p>
    <p className="font-medium whitespace-pre-line capitalize-first">{value || '-'}</p>
  </div>
);

export default AdminAppointments;
