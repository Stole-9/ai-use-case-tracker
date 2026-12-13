import { useEffect, useState } from 'react';
import { inputClass } from '../components/AuthForm.jsx';
import Loading from '../components/Loading.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import { STATUSES } from '../lib/constants.js';
import { dataErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { useDepartments } from '../lib/useDepartments.js';
import { alertBox, card, muted } from '../lib/ui.js';

const COLUMNS =
  'id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment, created_at, image_path, category, departments(name), author:profiles(full_name)';

export default function ManagerReview() {
  const [useCases, setUseCases] = useState(null); // null = loading
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const { departments, departmentsError } = useDepartments();

  useEffect(() => {
    let active = true;
    // No author filter: the database returns every row to managers only.
    supabase
      .from('use_cases')
      .select(COLUMNS)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setUseCases(data ?? []);
        if (error) setMessage(dataErrorMessage(error, 'Could not load the use cases. Refresh the page.'));
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSaved(id, changes) {
    setUseCases((rows) => rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  }

  const matches = (row) =>
    (!status || row.status === status) && (!departmentId || row.department_id === departmentId);
  const shown = useCases?.filter(matches).length ?? 0;

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Review use cases</h1>

      <div className={`${card} mb-4 flex flex-wrap items-end gap-4 p-4`}>
        <label className="block text-sm font-medium">
          Filter by status
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Filter by department
          <select
            className={inputClass}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">All departments</option>
            {departments?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {useCases && (
          <p className={`pb-2 text-sm ${muted}`}>
            Showing {shown} of {useCases.length}
          </p>
        )}
      </div>

      {(message || departmentsError) && (
        <p role="alert" className={`mb-4 ${alertBox}`}>
          {message || departmentsError}
        </p>
      )}

      {useCases === null && <Loading shape="rows" />}
      {useCases && !shown && !message && (
        <p className={`${card} p-8 text-center ${muted}`}>
          {useCases.length ? 'No use cases match these filters.' : 'There are no use cases yet.'}
        </p>
      )}

      {/* Hidden rather than removed, so unsaved edits survive a filter change. */}
      <ul className="space-y-4">
        {useCases?.map((useCase) => (
          <li key={useCase.id} hidden={!matches(useCase)}>
            <ReviewCard useCase={useCase} onSaved={handleSaved} />
          </li>
        ))}
      </ul>
    </section>
  );
}
