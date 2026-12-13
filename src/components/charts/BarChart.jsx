// Horizontal bars. Each value is also written as text, so nothing depends on colour.
export default function BarChart({ label, items, wideLabels = false }) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul aria-label={label} className="space-y-3">
      {items.map((item) => (
        <li
          key={item.label}
          title={item.tooltip}
          className={`grid ${wideLabels ? 'grid-cols-[8rem_1fr_2rem]' : 'grid-cols-[5.5rem_1fr_2rem]'} items-center gap-3 rounded-lg text-sm hover:bg-zinc-50 dark:hover:bg-white/5`}
        >
          <span>{item.label}</span>
          <span aria-hidden="true" className="h-4">
            <span
              className="block h-full rounded-r transition-[width] duration-200 ease-out motion-reduce:transition-none"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: item.color }}
            />
          </span>
          <span className="text-right font-medium tabular-nums">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}
