import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { testimonialService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { extractMessage } from '../../services/api';

const StarRow = ({ rating = 0 }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`w-4 h-4 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
      />
    ))}
  </div>
);

const AdminTestimonials = () => {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('pending');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [revision, setRevision] = useState(0);

  const load = () => setRevision((current) => current + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    testimonialService.listForModeration({ page, status: filter === 'all' ? undefined : filter })
      .then((result) => {
        if (!active) return;
        const lastPage = Math.max(1, result.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setItems(result.data);
        setTotalPages(result.totalPages);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractMessage(err, 'Gagal memuat testimoni'));
        setLoading(false);
      });
    return () => { active = false; };
  }, [filter, page, revision]);

  const toggle = async (t) => {
    try {
      await testimonialService.approve(t._id, !t.isApproved);
      toast.success(`Testimoni ${!t.isApproved ? 'disetujui' : 'disembunyikan'}`);
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Hapus testimoni?')) return;
    try {
      await testimonialService.remove(id);
      toast.success('Testimoni dihapus');
      load();
    } catch (err) {
      toast.error(extractMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h2 className="text-2xl font-bold">Manajemen Testimoni</h2>
        <select
          className="input w-auto"
          aria-label="Filter status testimoni"
          value={filter}
          onChange={(e) => { setFilter(e.target.value); setPage(1); }}
        >
          <option value="pending">Menunggu persetujuan</option>
          <option value="approved">Disetujui</option>
          <option value="all">Semua testimoni</option>
        </select>
      </div>

      {loading ? <Loader /> : error ? (
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3" role="alert">
          <p className="text-sm">{error}</p>
          <button className="btn-secondary text-sm" onClick={load}>Coba lagi</button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Star} title="Belum ada testimoni" />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((t) => (
            <div key={t._id} className="card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold">{t.patientName}</p>
                  <StarRow rating={t.rating} />
                  {t.appointmentId && <p className="text-xs text-stone-500 mt-1">Kunjungan terverifikasi</p>}
                  {t.generalFeedback && <p className="text-xs text-stone-500 mt-1">Testimoni umum</p>}
                </div>
                <span className={`badge ${t.isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {t.isApproved ? 'Disetujui' : 'Menunggu persetujuan'}
                </span>
              </div>
              <p className="text-sm text-stone-700 mt-3 italic">"{t.message}"</p>
              <div className="flex gap-2 mt-4">
                <button onClick={() => toggle(t)} className="btn-secondary text-xs flex-1">
                  {t.isApproved ? 'Sembunyikan' : 'Setujui'}
                </button>
                <button onClick={() => remove(t._id)} className="btn-danger text-xs">Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {!loading && !error && totalPages > 1 && (
        <nav aria-label="Halaman moderasi testimoni" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-500" aria-live="polite">Halaman {page} dari {totalPages}</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary text-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
            <button type="button" className="btn-secondary text-xs" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Berikutnya</button>
          </div>
        </nav>
      )}
    </div>
  );
};

export default AdminTestimonials;
