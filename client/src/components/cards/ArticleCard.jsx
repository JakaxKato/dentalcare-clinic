import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatDateShort } from "../../utils/format";
import { Photo } from "../../pages/public/ClinicUI";

export default function ArticleCard({ article, featured = false }) {
  return (
    <Link
      to={`/blog/${article.slug}`}
      className={`group block overflow-hidden ${featured ? "grid gap-6 border-y clinic-rule py-8 md:grid-cols-[1.25fr_1fr] md:gap-12" : ""}`}
    >
      <div
        className={`relative aspect-[16/9] overflow-hidden bg-brand-50 ${featured ? "rounded-xl md:aspect-auto md:min-h-80" : "rounded-2xl"}`}
      >
        <Photo
          src={article.coverImage}
          loading={featured ? "eager" : "lazy"}
          className="clinic-zoom absolute inset-0"
        />
      </div>
      <div className={featured ? "self-center lg:pr-6" : "pt-5"}>
        <p className="clinic-muted flex flex-wrap items-center gap-x-3 gap-y-1">
          {article.tags?.[0] && (
            <span className="font-semibold capitalize text-brand-900 dark:text-brand-300">
              {article.tags[0]}
            </span>
          )}
          {formatDateShort(article.createdAt)}
        </p>
        <h2
          className={`mt-3 flex items-start justify-between gap-4 text-balance font-medium leading-tight tracking-tight ${featured ? "text-3xl lg:text-[2.7rem] lg:leading-[1.13]" : "text-2xl lg:text-3xl"}`}
        >
          {article.title}{" "}
          {!featured && <ArrowUpRight className="clinic-arrow mt-1" aria-hidden="true" />}
        </h2>
        {article.excerpt && (
          <p className="clinic-muted mt-4 line-clamp-3">{article.excerpt.replaceAll("**", "")}</p>
        )}
        {featured && (
          <span className="clinic-link mt-7 border-b border-brand-500 pb-1">
            Baca artikel <ArrowRight aria-hidden="true" size={17} />
          </span>
        )}
      </div>
    </Link>
  );
}
