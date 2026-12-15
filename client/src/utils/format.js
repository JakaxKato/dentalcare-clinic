export const formatCurrency = (n) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(n));
};

export const formatPriceRange = (range) => {
  if (!range) return '-';
  const { min = 0, max = 0 } = range;
  if (!min && !max) return 'Hubungi kami';
  if (min === max) return formatCurrency(min);
  return `${formatCurrency(min)} - ${formatCurrency(max)}`;
};

export const formatDate = (d, opts = { dateStyle: 'long' }) => {
  if (!d) return '-';
  return new Intl.DateTimeFormat('id-ID', opts).format(new Date(d));
};

export const formatDateShort = (d) => formatDate(d, { day: '2-digit', month: 'short', year: 'numeric' });

export const formatDateTime = (d, time) => {
  if (!d) return '-';
  // appointmentDate stores the calendar day in UTC. Only the separate clock field is local.
  const datePart = formatDate(d, { dateStyle: 'long', timeZone: 'UTC' });
  return time ? `${datePart}, ${time} WIB` : datePart;
};

const clinicDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const getClinicDateKey = (date = new Date()) => {
  const parts = Object.fromEntries(clinicDateFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
