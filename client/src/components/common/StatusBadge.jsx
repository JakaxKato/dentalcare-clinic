const statuses = {
  pending: ['Menunggu', 'badge-pending dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300'],
  confirmed: ['Dikonfirmasi', 'badge-confirmed dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300'],
  completed: ['Selesai', 'badge-completed dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300'],
  cancelled: ['Dibatalkan', 'badge-cancelled dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300'],
};

const StatusBadge = ({ status }) => {
  const [label, className] = statuses[status] || [status, 'badge bg-stone-100 text-stone-700'];
  return <span className={className}>{label}</span>;
};

export default StatusBadge;
