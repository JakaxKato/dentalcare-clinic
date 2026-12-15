const Pagination = ({ page, totalPages, setPage }) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Halaman daftar" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-stone-500" aria-live="polite">Halaman {page} dari {totalPages}</p>
      <div className="flex gap-2">
        <button className="btn-secondary text-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Sebelumnya
        </button>
        <button className="btn-secondary text-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          Berikutnya
        </button>
      </div>
    </nav>
  );
};

export default Pagination;
