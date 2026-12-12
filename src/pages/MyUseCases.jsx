import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Loading from '../components/Loading.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { dataErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';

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
      .select('id, title, ai_tool, hours_saved_per_week, status, manager_comment')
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
    setUseCases((rows) => rows.filter((row) => row.id !== useCase.id));
  }

  return (
    <section>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">My use cases</h1>
        <Link to="/use-cases/new" className="rounded bg-slate-900 px-3 py-2 text-sm text-white">
          New use case
        </Link>
      </div>

      {message && (
        <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">
          {message}
        </p>
      )}

      {useCases === null && <Loading />}
      {useCases?.length === 0 && !message && (
        <p className="text-slate-600">You have no use cases yet. Create your first one.</p>
      )}

      {useCases?.length > 0 && (
        <div className="overflow-x-auto rounded border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Title</th>
                <th className="px-3 py-2 font-medium">AI tool</th>
                <th className="px-3 py-2 font-medium">Hours/week</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Manager comment</th>
                <th className="px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {useCases.map((useCase) => (
                <tr key={useCase.id} className="border-b border-slate-100 align-top last:border-0">
                  <td className="px-3 py-2 font-medium">{useCase.title}</td>
                  <td className="px-3 py-2">{useCase.ai_tool}</td>
                  <td className="px-3 py-2">{useCase.hours_saved_per_week}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={useCase.status} />
                  </td>
                  <td className="px-3 py-2 text-slate-600">{useCase.manager_comment || '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <Link to={`/use-cases/${useCase.id}/edit`} className="mr-3 underline">
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(useCase)}
                      disabled={deletingId === useCase.id}
                      className="text-red-700 underline disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
