import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { BackLink, Photo, Reveal } from "./ClinicUI";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import { articleService } from "../../services";
import { formatDate } from "../../utils/format";
import { extractMessage } from "../../services/api";
import { CLINIC } from "../../config/clinic";
import { useClinic } from "../../context/ClinicContext";

const ArticleDetail = () => {
  const { slug } = useParams();
  const { settings } = useClinic();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    articleService
      .getBySlug(slug)
      .then(setArticle)
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <Loader fullScreen />;
  return (
    <div className="clinic-page">
      <article className="container-app clinic-content max-w-5xl">
        <BackLink to="/blog">Semua artikel</BackLink>
        {error || !article ? (
          <EmptyState icon={AlertTriangle} title="Artikel tidak ditemukan" description={error} />
        ) : (
          <>
            <Reveal>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-brand-900 dark:text-brand-300">
                {article.tags?.map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
              <h1 className="clinic-heading">{article.title}</h1>
              <p className="clinic-muted">
                {article.authorId?.name || settings.clinicName || CLINIC.shortName} ·{" "}
                {formatDate(article.createdAt)}
              </p>
              {article.coverImage && (
                <div className="mt-8 aspect-[2/1] overflow-hidden rounded-3xl">
                  <Photo src={article.coverImage} loading="eager" />
                </div>
              )}
            </Reveal>
            <div className="mx-auto mt-10 max-w-[66ch] space-y-6 text-lg leading-relaxed md:mt-14 md:text-xl md:leading-relaxed">
              {article.content?.split(/\r?\n\s*\r?\n/).map((paragraph, i) => (
                <p className="whitespace-pre-line" key={i}>
                  {paragraph.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
                    j % 2 ? (
                      <strong key={j} className="font-semibold">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      part
                    ),
                  )}
                </p>
              ))}
            </div>
          </>
        )}
      </article>
    </div>
  );
};
export default ArticleDetail;
