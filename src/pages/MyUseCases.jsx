import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '../components/icons.jsx';
import Loading from '../components/Loading.jsx';
import Screenshot from '../components/Screenshot.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { dataErrorMessage } from '../lib/errors.js';
import { removeImage } from '../lib/images.js';
import { supabase } from '../lib/supabase.js';
import { alertBox, btnPrimary, btnSecondary, card, chip, muted } from '../lib/ui.js';

export default function MyUseCases() {
  const userId = useAuth().session.user.id;
  const [useCases, setUseCases] = useState(null); // null = loading
  const [message, setMessage] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    // Filter by author: the database lets managers read every row.
    supabase
      .from('use_cases')
      .select('id, title, ai_tool, hours_saved_per_week, status, manager_comment, image_path, category, departments(name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setUseCases(data ?? []);
        if (error) {
          setMessage(dataErrorMessage(error, 'Could not load your use cases. Refresh the page.'));
        }
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function handleDelete(useCase) {
    if (!window.confirm(`Delete "${useCase.title}"? This cannot be undone.`)) return;
    setDeletingId(useCase.id);
    setMessage('');
    // select() returns the deleted rows, so "nothing deleted" is not shown as success.
    const { data, error } = await supabase
      .from('use_cases')
      .delete()
      .eq('id', useCase.id)
      .select('id');
    setDeletingId(null);
    if (error) {
      setMessage(dataErrorMessage(error, 'Could not delete the use case.'));
      return;
    }
    if (!data.length) setMessage('That use case no longer exists.');
    else if (useCase.image_path) await removeImage(useCase.image_path);
    setUseCases((rows) => rows.filter((row) => row.id !== useCase.id));
  }

  const count = useCases?.length;

  return (
    <section>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">My use cases</h1>
          {count > 0 && (
            <p className={`text-sm ${muted}`}>
              {count} {count === 1 ? 'use case' : 'use cases'}
            </p>
          )}
        </div>
        {/* Small screens use the floating button instead. */}
        <Link to="/use-cases/new" className={`${btnPrimary} hidden! lg:inline-flex!`}>
          New use case
        </Link>
      </div>

      {message && (
        <p role="alert" className={`mb-4 ${alertBox}`}>
          {message}
        </p>
      )}

      {useCases === null && <Loading shape="cards" />}
      {count === 0 && !message && (
        <div className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <span className="flex size-14 items-center justify-center rounded-full bg-linear-to-br from-brand-600 to-accent-600 text-white">
            <PlusIcon />
          </span>
          <h2 className="text-lg font-semibold">Log your first AI win</h2>
          <p className={muted}>You have no use cases yet.</p>
          <Link to="/use-cases/new" className={btnPrimary}>
            Add a use case
          </Link>
        </div>
      )}

      {count > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {useCases.map((useCase) => (
            <li key={useCase.id}>
              <article
                aria-label={useCase.title}
                className={`${card} flex h-full flex-col gap-3 p-5 transition duration-150 ease-out hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="line-clamp-2 min-w-0 wrap-break-word font-semibold">{useCase.title}</h2>
                  <StatusBadge status={useCase.status} />
                </div>
                <p className="flex flex-wrap gap-2">
                  <span className={chip}>{useCase.ai_tool}</span>
                  {useCase.departments && <span className={chip}>{useCase.departments.name}</span>}
                  {useCase.category && (
                    <span className={chip} title="Category">{useCase.category}</span>
                  )}
                </p>
                <p className="text-3xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {useCase.hours_saved_per_week}
                  <span className={`ml-1 text-sm font-normal ${muted}`}>h/wk</span>
                </p>
                {useCase.image_path && (
                  <Screenshot path={useCase.image_path} alt={`Screenshot for ${useCase.title}`} />
                )}
                {useCase.manager_comment && (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm dark:border-zinc-700">
                    <p className={`text-xs font-medium ${muted}`}>Manager note</p>
                    <p className="wrap-break-word">{useCase.manager_comment}</p>
                  </div>
                )}
                <div className="mt-auto flex justify-end gap-2 pt-1">
                  <Link to={`/use-cases/${useCase.id}/edit`} className={btnSecondary}>
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(useCase)}
                    disabled={deletingId === useCase.id}
                    className={`${btnSecondary} text-rose-600 dark:text-rose-400`}
                  >
                    Delete
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
