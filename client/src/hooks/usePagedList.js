import { useEffect, useState } from 'react';
import { extractMessage } from '../services/api';

// Both appointment and invoice lists use the same paginated API envelope.
export default function usePagedList(fetchPage, { attention, date, status }) {
  const [result, setResult] = useState({ data: [], totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [attention, date, status]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchPage({ attention, date, status, page })
      .then((next) => {
        if (!active) return;
        if (!Array.isArray(next?.data)) throw new Error('Respons daftar tidak valid.');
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
        setError(extractMessage(err, 'Gagal memuat daftar.'));
        setLoading(false);
      });
    return () => { active = false; };
  }, [fetchPage, attention, date, status, page, revision]);

  return {
    ...result,
    loading,
    error,
    setPage,
    reload: () => setRevision((current) => current + 1),
  };
}
