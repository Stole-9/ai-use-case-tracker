// The one status style used everywhere.
const colors = {
  Idea: ['bg-sky-500/10 text-sky-700 dark:text-sky-300', 'bg-sky-500'],
  Testing: ['bg-amber-500/10 text-amber-800 dark:text-amber-300', 'bg-amber-500'],
  'In use': ['bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', 'bg-emerald-500'],
  Rejected: ['bg-rose-500/10 text-rose-700 dark:text-rose-300', 'bg-rose-500'],
};

export default function StatusBadge({ status }) {
  const [tint, dot] = colors[status] ?? colors.Idea;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tint}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}
