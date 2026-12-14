import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { DentistAvatar, PracticeHours } from "../../pages/public/ClinicUI";

export default function DentistCard({ entry: { user, profile } }) {
  return (
    <Link
      to={`/dentists/${user._id}`}
      className="group clinic-rule flex items-start gap-4 border-t py-7 lg:gap-6 lg:py-9"
    >
      <DentistAvatar user={user} className="h-16 w-16 sm:h-24 sm:w-24 xl:h-28 xl:w-28" />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-start justify-between gap-2 text-xl font-medium leading-tight tracking-tight lg:text-2xl">
          {user.name}
          <ArrowUpRight className="clinic-arrow mt-1" aria-hidden="true" />
        </h3>
        <p className="mt-1.5 text-sm font-medium text-brand-900 dark:text-brand-300 lg:text-base">
          {profile?.specialization || "Dokter gigi umum"}
          {profile?.experienceYears > 0 && <> · {profile.experienceYears} tahun pengalaman</>}
        </p>
        {profile?.bio && <p className="clinic-muted mt-3 line-clamp-2">{profile.bio}</p>}
        <div className="clinic-muted mt-4 flex items-start gap-2">
          <CalendarDays aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          <span>
            <PracticeHours profile={profile} />
          </span>
        </div>
      </div>
    </Link>
  );
}
