const bar = 'animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-white/5';

// Placeholders shaped like the content that is coming.
const shapes = {
  page: ['', ['h-8 w-48', 'h-40']],
  cards: ['sm:grid-cols-2 lg:grid-cols-3', ['h-56', 'h-56', 'h-56']],
  rows: ['', ['h-40', 'h-40']],
  form: ['mx-auto max-w-xl', ['h-10', 'h-32', 'h-10', 'h-10']],
  dashboard: ['sm:grid-cols-2 lg:grid-cols-4', ['h-32', 'h-32', 'h-32', 'h-32']],
};

export default function Loading({ shape = 'page' }) {
  const [grid, blocks] = shapes[shape];
  return (
    <div role="status" className={`grid gap-4 ${grid}`}>
      <span className="sr-only">Loading…</span>
      {blocks.map((size, index) => (
        <div key={index} aria-hidden="true" className={`${bar} ${size}`} />
      ))}
    </div>
  );
}
