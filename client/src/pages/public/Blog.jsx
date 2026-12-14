import { useEffect, useState } from "react";
import { AlertTriangle, Newspaper, ChevronLeft, ChevronRight } from "lucide-react";
import { Reveal, SearchBox } from "./ClinicUI";
import ArticleCard from "../../components/cards/ArticleCard";
import { CardGridSkeleton } from "../../components/common/Skeleton";
import EmptyState from "../../components/common/EmptyState";
import { articleService } from "../../services";
import { extractMessage } from "../../services/api";

const Blog = () => {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = { page, limit: 9 };
    const query = debouncedSearch.trim();
    if (query.startsWith("#")) params.tag = query.slice(1).trim();
    else if (query) params.search = query;
    articleService
      .listPaged(params)
      .then((res) => {
        if (!active) return;
        setArticles(res.data);
        setTotalPages(res.totalPages || 1);
        if (page > (res.totalPages || 1)) setPage(res.totalPages || 1);
      })
      .catch((err) => {
        if (active) setError(extractMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const changePage = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  return (
    <div className="clinic-page">
      <div className="container-app clinic-content">
        <Reveal className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-10">
          <div>
            <p className="clinic-label">Edukasi pasien</p>
            <h1 className="clinic-title mt-5">
              Artikel <em>kesehatan gigi</em>
            </h1>
          </div>
          <SearchBox placeholder="Cari judul atau #tag" value={search} onChange={setSearch} />
        </Reveal>
        {loading ? (
          <CardGridSkeleton />
        ) : error ? (
          <EmptyState icon={AlertTriangle} title="Gagal memuat artikel" description={error} />
        ) : !articles.length ? (
          <EmptyState
            icon={Newspaper}
            title={debouncedSearch ? "Artikel tidak ditemukan" : "Belum ada artikel"}
            action={
              debouncedSearch && (
                <button className="btn-secondary" onClick={() => setSearch("")}>
                  Hapus pencarian
                </button>
              )
            }
          />
        ) : (
          <>
            <ArticleCard article={articles[0]} featured />
            {articles.length > 1 && (
              <Reveal className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:mt-16">
                {articles.slice(1).map((article) => (
                  <ArticleCard key={article._id} article={article} />
                ))}
              </Reveal>
            )}
            {totalPages > 1 && (
              <nav
                aria-label="Halaman artikel"
                className="mt-12 flex items-center justify-center gap-6"
              >
                <button
                  className="btn-secondary !p-3 disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="text-sm tabular-nums" aria-live="polite">
                  Halaman {page} dari {totalPages}
                </span>
                <button
                  className="btn-secondary !p-3 disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
};
export default Blog;
