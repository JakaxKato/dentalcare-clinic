import Transition from "../../components/common/Transition";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  ArrowRight,
  CalendarDays,
  Stethoscope,
} from "lucide-react";
import { Input, Select, Textarea } from "../../components/common/Input";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { dentistService, serviceService, appointmentService } from "../../services";
import { extractMessage } from "../../services/api";
import Skeleton from "../../components/common/Skeleton";
import { PracticeHours, Photo } from "./ClinicUI";
import room from "../../assets/home/perawatan.webp";
import { bookingReturnState, initialBooking, updateBooking, reconcileTime, formatVisitDate } from "../../utils/booking";
import { getClinicDateKey, formatPriceRange } from "../../utils/format";

function VisitSummary({ form, dentist, service, confirmedTime }) {
  return (
    <aside className="clinic-tint min-w-0 overflow-hidden rounded-xl lg:sticky lg:top-28 lg:row-span-2">
      <Photo sizes="420px"
        className="hidden aspect-[2.4] !h-auto w-full object-cover object-[75%_center] lg:block"
        src={room}
        alt=""
      />
      <div className="p-6 sm:p-8">
        <h2 className="text-2xl font-medium tracking-tight">Ringkasan kunjungan</h2>
        <dl className="my-6 space-y-5">
          <div>
            <dt className="clinic-muted">Dokter</dt>
            <dd className="mt-1 font-medium">{dentist?.user.name || "Belum dipilih"}</dd>
          </div>
          <div>
            <dt className="clinic-muted">Layanan</dt>
            <dd className="mt-1 font-medium">
              {service?.title || "Belum dipilih"}
              {service?.duration > 0 && <> · {service.duration} menit</>}
            </dd>
          </div>
          <div>
            <dt className="clinic-muted">Waktu kunjungan</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {form.appointmentDate ? formatVisitDate(form.appointmentDate) : "Belum dipilih"}
              {confirmedTime && <> · {confirmedTime} WIB</>}
            </dd>
          </div>
        </dl>
        <div className="clinic-rule border-t pt-5">
          <p className="clinic-muted">Perkiraan biaya</p>
          <p className="mt-2 text-xl font-medium tracking-tight tabular-nums">
            {service ? formatPriceRange(service.priceRange) : "Pilih layanan"}
          </p>
          <p className="clinic-muted mt-2">Biaya akhir ditentukan setelah pemeriksaan.</p>
        </div>
      </div>
    </aside>
  );
}

function SlotPicker({ availability, loading, error, value, onChange, retry }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">Jam tersedia (WIB)</legend>
      <Transition key={loading ? "loading" : error ? "error" : "ready"} className="clinic-muted" role="status">
        {loading ? (
          <span className="flex items-center gap-2">
            <Loader2 className="motion-safe:animate-spin" size={16} aria-hidden="true" /> Memeriksa
            jadwal dokter...
          </span>
        ) : error ? (
          <div>
            {error}{" "}
            <button type="button" className="font-medium underline" onClick={retry}>
              Coba lagi
            </button>
          </div>
        ) : !availability ? (
          "Pilih layanan, dokter, dan tanggal untuk melihat jam yang tersedia."
        ) : !availability.slots.length ? (
          <p>
            {availability.leaveBlock
              ? "Dokter tidak praktik pada tanggal ini."
              : "Belum ada jam yang tersedia pada tanggal ini."}{" "}
            Pilih tanggal lain atau ganti dokter.
          </p>
        ) : (
          <span className="sr-only">{availability.slots.length} pilihan jam tersedia</span>
        )}
      </Transition>
      {!loading && !!availability?.slots.length && (
        <Transition className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(4.8rem,1fr))] gap-2">
          {availability.slots.map((time) => (
            <label key={time} className="relative cursor-pointer">
              <input
                type="radio"
                required
                name="appointmentTime"
                value={time}
                checked={value === time}
                onChange={onChange}
                className="peer sr-only"
              />
              <span className="block rounded-xl border border-stone-900/20 py-3 text-center text-sm font-medium tabular-nums transition-colors hover:border-brand-600 peer-checked:border-brand-600 peer-checked:bg-brand-500 peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 peer-focus-visible:ring-offset-2 dark:border-white/25">
                {time}
              </span>
            </label>
          ))}
        </Transition>
      )}
    </fieldset>
  );
}

const Appointment = () => {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const booking = state?.booking;
  const [loadError, setLoadError] = useState("");
  const [loadRevision, setLoadRevision] = useState(0);

  const [dentists, setDentists] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [availabilityRevision, setAvailabilityRevision] = useState(0);

  const [form, setForm] = useState(() => initialBooking(searchParams, booking));
  const { dentistId, serviceId, appointmentDate } = form;

  useEffect(() => {
    let active = true;
    setLoadError("");
    setLoading(true);
    Promise.all([dentistService.list(), serviceService.list(true)])
      .then(([dentistList, serviceList]) => {
        if (!active) return;
        setDentists(dentistList.filter((entry) => entry.user?._id));
        setServices(serviceList);
      })
      .catch((err) => {
        if (active) setLoadError(extractMessage(err, "Gagal memuat data kunjungan."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadRevision]);

  useEffect(() => {
    if (!dentistId || !serviceId || !appointmentDate) {
      setAvailability(null);
      setAvailabilityLoading(false);
      setAvailabilityError("");
      return;
    }

    let active = true;
    setAvailability(null);
    setAvailabilityLoading(true);
    setAvailabilityError("");
    appointmentService
      .availability({ dentistId, serviceId, date: appointmentDate })
      .then((data) => {
        if (!active) return;
        setAvailability(data);
        setForm((current) => reconcileTime(current, data.slots));
      })
      .catch((err) => {
        if (active) {
          setAvailability(null);
          setAvailabilityError(extractMessage(err, "Gagal memuat slot"));
        }
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dentistId, serviceId, appointmentDate, availabilityRevision]);

  const selectedDentist = useMemo(
    () => dentists.find((entry) => entry.user._id === form.dentistId),
    [dentists, form.dentistId],
  );

  const selectedService = services.find((service) => service._id === serviceId);
  const validTime =
    !availabilityLoading && availability?.slots.includes(form.appointmentTime)
      ? form.appointmentTime
      : "";
  const authState = bookingReturnState(form, validTime);
  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => updateBooking(current, name, value));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!user) {
      navigate("/login", { state: authState });
      return;
    }
    if (user.role !== "patient") {
      toast.error("Hanya pasien yang dapat membuat janji");
      return;
    }
    if (submitting || !selectedDentist || !selectedService || !validTime) return;
    setSubmitting(true);
    try {
      await appointmentService.create(form);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      if ([400, 409].includes(err.response?.status)) {
        setForm((current) => reconcileTime(current, []));
        setAvailabilityRevision((revision) => revision + 1);
      }
      toast.error(extractMessage(err, "Gagal membuat janji"));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted)
    return (
      <div className="clinic-page">
        <Transition className="container-app clinic-section max-w-2xl text-center" role="status">
          <CheckCircle2 className="mx-auto mb-5 h-14 w-14 text-brand-600" aria-hidden="true" />
          <h1 className="clinic-heading">
            Permintaan <em>terkirim</em>
          </h1>
          <p className="clinic-copy">
            {selectedService.title} bersama {selectedDentist.user.name} pada{" "}
            {formatVisitDate(appointmentDate)}, pukul {form.appointmentTime} WIB.
          </p>
          <p className="mt-4">
            Janji Anda menunggu konfirmasi dari klinik. Pantau statusnya di dashboard pasien.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className="btn-primary dark:!text-black" to="/patient/appointments">
              Lihat janji saya
            </Link>
            <Link className="btn-secondary" to="/">
              Ke beranda
            </Link>
          </div>
        </Transition>
      </div>
    );

  return (
    <div className="clinic-page">
      <div className="container-app clinic-content">
        <header className="mb-8">
          <h1 className="clinic-heading !mt-0 !mb-3">Buat <em>janji</em></h1>
          <p className="clinic-copy">Pilih perawatan dan jadwal kunjungan Anda.</p>
        </header>
        {loading || authLoading ? (
          <div
            className="grid gap-6 lg:grid-cols-[1.5fr_1fr]"
            role="status"
            aria-label="Memuat jadwal"
          >
            <Skeleton className="h-72 dark:bg-stone-800" />
            <Skeleton className="h-80 dark:bg-stone-800" />
          </div>
        ) : loadError || !dentists.length || !services.length ? (
          <div role="alert" className="clinic-tint space-y-5 rounded-2xl p-8">
            <p>{loadError || "Pilihan dokter atau layanan belum tersedia."}</p>
            <button className="btn-secondary" onClick={() => setLoadRevision((r) => r + 1)}>
              Coba lagi
            </button>
            <Link className="clinic-link ml-4" to="/contact">
              Hubungi klinik
            </Link>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-x-20"
          >
            <fieldset disabled={submitting} className="min-w-0 space-y-6">
              <h2 className="flex items-center gap-3 text-2xl font-medium tracking-tight">
                <Stethoscope className="text-brand-700 dark:text-brand-400" aria-hidden="true" />{" "}
                1. Perawatan dan dokter
              </h2>
              <Select
                label="Layanan"
                name="serviceId"
                value={serviceId}
                onChange={handleChange}
                required
              >
                <option value="">Pilih layanan</option>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.title} ({s.duration || 30} menit)
                  </option>
                ))}
              </Select>
              <Select
                label="Dokter gigi"
                name="dentistId"
                value={dentistId}
                onChange={handleChange}
                required
              >
                <option value="">Pilih dokter</option>
                {dentists.map(({ user, profile }) => (
                  <option key={user._id} value={user._id}>
                    {user.name} · {profile?.specialization || "Dokter gigi umum"}
                  </option>
                ))}
              </Select>
              {selectedDentist && (
                <p className="clinic-muted flex items-start gap-2">
                  <CalendarClock size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{" "}
                  <PracticeHours profile={selectedDentist.profile} />
                </p>
              )}
              {selectedService && selectedDentist ? (
                <Transition className="space-y-5">
                  <h2 className="clinic-rule flex items-center gap-3 border-t pt-6 text-2xl font-medium tracking-tight">
                    <CalendarDays className="text-brand-700 dark:text-brand-400" aria-hidden="true" />{" "}
                    2. Jadwal kunjungan
                  </h2>
                  <Input
                    type="date"
                    label="Tanggal"
                    name="appointmentDate"
                    value={appointmentDate}
                    min={getClinicDateKey()}
                    onChange={handleChange}
                    required
                  />
                  <SlotPicker
                    availability={availability}
                    loading={availabilityLoading}
                    error={availabilityError}
                    value={form.appointmentTime}
                    onChange={handleChange}
                    retry={() => setAvailabilityRevision((r) => r + 1)}
                  />
                  {user?.role === "patient" && (
                    <Textarea
                      name="complaint"
                      value={form.complaint}
                      onChange={handleChange}
                      label="Keluhan atau catatan (opsional)"
                      rows={3}
                      placeholder="Ceritakan keluhan Anda kepada dokter"
                    />
                  )}
                </Transition>
              ) : (
                <p className="clinic-rule clinic-muted border-t pt-5">Setelah memilih layanan dan dokter, Anda bisa melihat jam yang tersedia.</p>
              )}
            </fieldset>
            <VisitSummary
              form={form}
              dentist={selectedDentist}
              service={selectedService}
              confirmedTime={validTime}
            />
            <div className="min-w-0 space-y-5 lg:col-start-1">
              {validTime && !user && (
                <p className="clinic-muted">
                  <Link className="font-medium underline" to="/login" state={authState}>
                    Masuk
                  </Link>{" "}
                  atau{" "}
                  <Link className="font-medium underline" to="/register" state={authState}>
                    daftar sebagai pasien
                  </Link>{" "}
                  untuk menambahkan catatan dan mengonfirmasi janji.
                </p>
              )}
              {validTime && <Transition className="mt-2" role="status">Jadwal dipilih untuk pukul {validTime} WIB.</Transition>}
              {user && user.role !== "patient" ? (
                <p role="status">Gunakan akun pasien untuk membuat janji.</p>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || !selectedDentist || !selectedService || !validTime}
                  className="btn-primary w-full py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60 dark:!text-black"
                >
                  <Transition as="span" key={String(submitting)} aria-live="polite">{submitting
                    ? "Mengirim..."
                    : !user
                      ? "Masuk untuk melanjutkan"
                      : "Konfirmasi janji"}</Transition>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
export default Appointment;
