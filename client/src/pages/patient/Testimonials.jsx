import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { Textarea } from '../../components/common/Input';
import { testimonialService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { extractMessage } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/format';

const GENERAL_REVIEW = 'general';

const StarPicker = ({ value, onChange }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        onClick={() => onChange(n)}
        className="transition-transform hover:scale-110"
        aria-label={`${n} bintang`}
        aria-pressed={value === n}
      >
        <Star
          className={`w-7 h-7 ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
        />
      </button>
    ))}
  </div>
);

const StarRow = ({ rating = 0 }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`w-5 h-5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
      />
    ))}
  </div>
);

const PatientTestimonials = () => {
  const toast = useToast();
  const [params] = useSearchParams();
  const requestedVisit = params.get('appointmentId');
  const initialVisitId = /^[a-f0-9]{24}$/i.test(requestedVisit) ? requestedVisit : '';
  const [items, setItems] = useState([]);
  const [visits, setVisits] = useState([]);
  const [canSubmitGeneral, setCanSubmitGeneral] = useState(null);
  const [selection, setSelection] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');

  const load = () => setRevision((current) => current + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([testimonialService.mine(), testimonialService.eligibleAppointments()])
      .then(async ([history, eligible]) => {
        if (!Array.isArray(history?.data) || !Array.isArray(eligible)) {
          throw new Error('Respons testimoni tidak valid. Coba lagi.');
        }
        const generalAvailable = history.canSubmitGeneral ?? null;
        if (initialVisitId && !eligible.some((visit) => visit._id === initialVisitId)) {
          const requested = await testimonialService.eligibleAppointments({ appointmentId: initialVisitId });
          eligible = [...eligible, ...requested];
        }
        if (!active) return;
        setItems(history.data);
        setVisits(eligible);
        setCanSubmitGeneral(generalAvailable);
        setSelection((current) => {
          if (current === GENERAL_REVIEW && generalAvailable) return current;
          if (eligible.some((visit) => visit._id === current)) return current;
          if (eligible.some((visit) => visit._id === initialVisitId)) return initialVisitId;
          if (!eligible.length && generalAvailable) return GENERAL_REVIEW;
          if (eligible.length === 1 && !generalAvailable) return eligible[0]._id;
          return '';
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(extractMessage(err, 'Gagal memuat testimoni'));
        setLoading(false);
      });
    return () => { active = false; };
  }, [initialVisitId, revision]);

  const isGeneral = selection === GENERAL_REVIEW;
  const hasSelection = isGeneral ? canSubmitGeneral : visits.some((visit) => visit._id === selection);

  const submit = async (e) => {
    e.preventDefault();
    if (!hasSelection) return toast.error('Pilih jenis testimoni');
    if (!message.trim()) return toast.error('Pesan testimoni tidak boleh kosong');
    if (rating < 1 || rating > 5) return toast.error('Rating harus 1-5');
    setSubmitting(true);
    try {
      await testimonialService.create({
        ...(isGeneral ? {} : { appointmentId: selection }),
        rating,
        message: message.trim(),
      });
      toast.success('Terima kasih! Testimoni Anda menunggu persetujuan admin.');
      setMessage('');
      setRating(5);
      load();
    } catch (err) {
      toast.error(extractMessage(err));
      if ([404, 409].includes(err.response?.status)) load();
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Hapus testimoni ini? Hanya bisa dihapus selama belum disetujui admin.')) return;
    try {
      await testimonialService.remove(id);
      toast.success('Testimoni dihapus');
      load();
    } catch (err) {
      toast.error(extractMessage(err));
      if (err.response?.status === 409) load();
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold">Testimoni Saya</h2>
        <p className="text-sm text-stone-500 mt-1">
          Bagikan pengalaman Anda di klinik kami. Testimoni akan tampil di beranda setelah disetujui admin.
        </p>
      </div>

      {loadError && (
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3" role="alert">
          <p className="text-sm">{loadError}</p>
          <button className="btn-secondary text-sm" onClick={load}>Coba lagi</button>
        </div>
      )}

      {!loading && !loadError && (canSubmitGeneral || visits.length > 0) && (
        <form onSubmit={submit} className="card p-6 space-y-4">
          <h3 className="font-semibold">{visits.length ? 'Beri Testimoni Baru' : 'Tulis Testimoni Umum'}</h3>
          {visits.length > 0 && (
            <div>
              <label htmlFor="testimonial-visit" className="label">Jenis testimoni</label>
              <select
                id="testimonial-visit"
                className="input"
                required
                value={selection}
                disabled={submitting}
                onChange={(e) => setSelection(e.target.value)}
              >
                <option value="">Pilih jenis testimoni</option>
                {canSubmitGeneral && <option value={GENERAL_REVIEW}>Testimoni umum</option>}
                {visits.map((visit) => (
                  <option key={visit._id} value={visit._id}>
                    {visit.serviceId?.title || 'Kunjungan'} · {formatDateTime(visit.appointmentDate, visit.appointmentTime)}
                    {visit.dentistId?.name && ` · ${visit.dentistId.name}`}
                  </option>
                ))}
              </select>
            </div>
          )}
          <fieldset>
            <legend className="label">Rating</legend>
            <StarPicker value={rating} onChange={setRating} />
          </fieldset>
          <Textarea
            id="testimonial-message"
            label="Pesan"
            placeholder={isGeneral ? 'Ceritakan pengalaman Anda menggunakan website atau melakukan booking...' : 'Ceritakan pengalaman kunjungan Anda...'}
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
          />
          <p className="text-xs text-stone-400">{message.length}/500</p>
          <p className="text-xs text-stone-500">
            Nama akun dan testimoni akan tampil setelah disetujui. Hindari menulis detail medis.
          </p>
          <button type="submit" disabled={submitting || !hasSelection} className="btn-primary">
            {submitting ? 'Mengirim...' : 'Kirim Testimoni'}
          </button>
        </form>
      )}
      {!loading && !loadError && !canSubmitGeneral && visits.length === 0 && (
        <div className="card p-4 space-y-2 text-sm">
          {canSubmitGeneral === false && <p>Testimoni umum Anda sudah tercatat.</p>}
          <p>Anda bisa mengulas setiap kunjungan setelah statusnya Selesai.</p>
          <Link to="/patient/appointments" className="font-medium text-brand-700 dark:text-brand-400 hover:underline">Lihat riwayat appointment</Link>
        </div>
      )}

      {!loadError && <div>
        <h3 className="font-semibold mb-3">Riwayat Testimoni</h3>
        {loading ? (
          <Loader />
        ) : items.length === 0 ? (
          <EmptyState icon={Star} title="Belum ada testimoni" description="Testimoni yang Anda kirim akan muncul di sini." />
        ) : (
          <div className="space-y-3">
            {items.map((t) => (
              <div key={t._id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <StarRow rating={t.rating} />
                    <p className="text-sm text-stone-700 italic mt-2">"{t.message}"</p>
                    <p className="text-xs text-stone-400 mt-3">
                      {t.appointmentId?.appointmentDate
                        ? `Kunjungan ${formatDate(t.appointmentId.appointmentDate)} · `
                        : ''}
                      Dikirim {formatDate(t.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span
                      className={`badge ${
                        t.isApproved
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {t.isApproved ? 'Tampil di beranda' : 'Menunggu persetujuan'}
                    </span>
                    {!t.isApproved && (
                      <button
                        onClick={() => remove(t._id)}
                        className="btn-danger text-xs"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>}
    </div>
  );
};

export default PatientTestimonials;
