const colors = {
  Idea: 'bg-slate-100 text-slate-700',
  Testing: 'bg-amber-100 text-amber-800',
  'In use': 'bg-green-100 text-green-800',
  Rejected: 'bg-red-100 text-red-800',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${colors[status]}`}>
      {status}
    </span>
  );
}
