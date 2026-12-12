import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Field, inputClass } from '../components/AuthForm.jsx';
import Loading from '../components/Loading.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { AI_TOOLS } from '../lib/constants.js';
import { dataErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { useDepartments } from '../lib/useDepartments.js';

const emptyForm = { title: '', problem: '', aiTool: '', departmentId: null, hours: '' };

export default function UseCaseForm() {
  const { id } = useParams(); // undefined when creating
  const { session, profile } = useAuth();
  const userId = session.user.id;
  const navigate = useNavigate();
  const { departments, departmentsError } = useDepartments();

  const [form, setForm] = useState(emptyForm);
  const [review, setReview] = useState(null); // status and comment, read only
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    supabase
      .from('use_cases')
      .select('title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setLoadError(dataErrorMessage(error, 'Could not load this use case.'));
        else if (!data) setLoadError('Use case not found.');
        else {
          setForm({
            title: data.title,
            problem: data.problem,
            aiTool: data.ai_tool,
            departmentId: data.department_id,
            hours: String(data.hours_saved_per_week),
          });
          setReview({ status: data.status, comment: data.manager_comment });
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, userId]);

  // null = not chosen yet, so the user's own department is preselected.
  const departmentId = form.departmentId ?? profile?.department_id ?? '';
  const update = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const title = form.title.trim();
    const problem = form.problem.trim();
    const hours = Number(form.hours);
    const found = {};
    if (!title) found.title = 'Enter a title.';
    if (!problem) found.problem = 'Describe the problem it solves.';
    if (!form.aiTool) found.aiTool = 'Choose an AI tool.';
    if (!departmentId) found.departmentId = 'Choose a department.';
    if (form.hours.trim() === '' || !Number.isFinite(hours) || hours < 0) {
      found.hours = 'Enter a number of hours, 0 or more.';
    }
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length) return;

    // Only these five fields are sent. status and manager_comment belong to managers.
    const values = {
      title,
      problem,
      ai_tool: form.aiTool,
      department_id: departmentId,
      hours_saved_per_week: hours,
    };

    setPending(true);
    const table = supabase.from('use_cases');
    const request = id ? table.update(values).eq('id', id) : table.insert(values);
    const { data, error } = await request.select('id');
    if (error) {
      setMessage(dataErrorMessage(error, 'Could not save the use case. Please try again.'));
      setPending(false);
    } else if (!data.length) {
      setMessage('Use case not found. It may have been deleted.');
      setPending(false);
    } else {
      navigate('/');
    }
  }

  if (loading) return <Loading />;
  if (loadError) {
    return (
      <div>
        <p role="alert" className="mb-4 text-red-700">{loadError}</p>
        <Link to="/" className="underline">Back to my use cases</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-semibold">{id ? 'Edit use case' : 'New use case'}</h1>

      {review && (
        <div className="mb-6 rounded border border-slate-200 bg-white p-4 text-sm">
          <p>
            Status: <StatusBadge status={review.status} />
          </p>
          <p className="mt-2 text-slate-600">Manager comment: {review.comment || '—'}</p>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {(message || departmentsError) && (
          <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
            {message || departmentsError}
          </p>
        )}
        <Field label="Title" error={errors.title}>
          <input type="text" className={inputClass} value={form.title} onChange={update('title')} />
        </Field>
        <Field label="Problem it solves" error={errors.problem}>
          <textarea
            rows={4}
            className={inputClass}
            value={form.problem}
            onChange={update('problem')}
          />
        </Field>
        <Field label="AI tool used" error={errors.aiTool}>
          <select className={inputClass} value={form.aiTool} onChange={update('aiTool')}>
            <option value="">Choose a tool</option>
            {AI_TOOLS.map((tool) => (
              <option key={tool} value={tool}>
                {tool}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Department" error={errors.departmentId}>
          <select className={inputClass} value={departmentId} onChange={update('departmentId')}>
            <option value="">{departments === null ? 'Loading…' : 'Choose a department'}</option>
            {departments?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Hours saved per week" error={errors.hours}>
          <input
            type="number"
            min="0"
            step="any"
            className={inputClass}
            value={form.hours}
            onChange={update('hours')}
          />
        </Field>
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
          >
            {pending ? 'Please wait…' : 'Save'}
          </button>
          <Link to="/" className="underline">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
