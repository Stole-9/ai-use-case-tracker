import { formatNumber } from '../../lib/stats.js';

const RADIUS = 15.9155; // circumference of 100, so lengths are percentages
const GAP = 0.8;

// items: [{ label, value, color }], all values above zero.
export default function DonutChart({ label, unit, items }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let start = 0;
  const slices = items.map((item) => {
    const percent = (item.value / total) * 100;
    const slice = { ...item, percent, start };
    start += percent;
    // Dash and space add up to the circumference, so the offset wraps correctly.
    slice.dash = items.length > 1 ? Math.max(percent - GAP, 0.2) : 100;
    return slice;
  });
  const describe = (s) =>
    `${s.label}: ${formatNumber(s.value)} ${unit} (${Math.round(s.percent)}%)`;

  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 42 42" role="img" aria-label={label} className="w-40">
        {slices.map((s) => (
          <circle
            key={s.label}
            cx="21"
            cy="21"
            r={RADIUS}
            fill="none"
            stroke={s.color}
            strokeWidth="5"
            strokeDasharray={`${s.dash} ${100 - s.dash}`}
            strokeDashoffset={25 - s.start}
          >
            <title>{describe(s)}</title>
          </circle>
        ))}
        <text x="21" y="21" textAnchor="middle" className="fill-zinc-900 dark:fill-zinc-100 text-[7px] font-semibold">
          {formatNumber(total)}
        </text>
        <text x="21" y="26" textAnchor="middle" className="fill-zinc-500 dark:fill-zinc-400 text-[3px]">
          {unit}
        </text>
      </svg>
      <ul className="w-full space-y-1 text-sm">
        {slices.map((s) => (
          <li key={s.label} title={describe(s)} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            <span className="flex-1">{s.label}</span>
            <span className="tabular-nums">
              {formatNumber(s.value)} h · {Math.round(s.percent)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
