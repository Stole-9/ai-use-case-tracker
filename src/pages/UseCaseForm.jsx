import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Field, inputClass } from '../components/AuthForm.jsx';
import Loading from '../components/Loading.jsx';
import ScreenshotField from '../components/ScreenshotField.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { categorizeUseCase } from '../lib/categorize.js';
import { AI_TOOLS } from '../lib/constants.js';
import { dataErrorMessage } from '../lib/errors.js';
import { imagePath, removeImage, uploadImage } from '../lib/images.js';
import { supabase } from '../lib/supabase.js';
import { useDepartments } from '../lib/useDepartments.js';
import { alertBox, btnPrimary, card, muted, textLink } from '../lib/ui.js';

const emptyForm = { title: '', problem: '', aiTool: '', departmentId: null, hours: '' };
const noImageChange = { file: null, removed: false };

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
  // A new use case whose upload failed arrives here with a message.
  const [message, setMessage] = useState(useLocation().state?.message ?? '');
  const [pending, setPending] = useState(false);
  const [savedPath, setSavedPath] = useState(null);
  const [image, setImage] = useState(noImageChange);

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    supabase
      .from('use_cases')
      .select('title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment, image_path')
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
          setSavedPath(data.image_path ?? null);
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

  // Uploads or removes the screenshot after the use case is saved.
  // Returns a message when that did not work.
  async function saveImage(useCaseId) {
    const link = (value) =>
      supabase.from('use_cases').update({ image_path: value }).eq('id', useCaseId).select('id');

    if (image.file) {
      const path = imagePath(userId, useCaseId);
      const upload = await uploadImage(path, image.file);
      if (upload.error) return 'The use case was saved, but the screenshot could not be uploaded.';
      if (savedPath !== path) {
        const { data, error } = await link(path);
        if (error || !data.length) return 'The use case was saved, but the screenshot could not be attached.';
      }
    } else if (image.removed && savedPath) {
      const { data, error } = await link(null);
      if (error || !data.length) return 'The use case was saved, but the screenshot could not be removed.';
      // No longer linked. If this fails, the private file is overwritten by the next upload.
      await removeImage(savedPath);
    }
    return '';
  }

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
      // Not awaited: the AI service must never delay or block saving.
      categorizeUseCase(data[0].id, title, problem);
      const problemWithImage = await saveImage(data[0].id);
      if (!problemWithImage) {
        navigate('/');
      } else if (id) {
        setMessage(problemWithImage);
        setPending(false);
      } else {
        // Continue on the edit screen, so saving again does not create a second copy.
        navigate(`/use-cases/${data[0].id}/edit`, {
          replace: true,
          state: { message: `${problemWithImage} Choose the image again and save.` },
        });
      }
    }
  }

  if (loading) return <Loading shape="form" />;
  if (loadError) {
    return (
      <div>
        <p role="alert" className={`mb-4 ${alertBox}`}>{loadError}</p>
        <Link to="/" className={textLink}>Back to my use cases</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-semibold">{id ? 'Edit use case' : 'New use case'}</h1>

      {review && (
        <div className={`${card} mb-4 p-4 text-sm`}>
          <p>
            Status: <StatusBadge status={review.status} />
          </p>
          <p className={`mt-2 ${muted}`}>Manager comment: {review.comment || '—'}</p>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className={`${card} space-y-4 p-6`}>
        {(message || departmentsError) && (
          <p role="alert" className={alertBox}>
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
        <ScreenshotField savedPath={savedPath} {...image} onChange={setImage} />
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className={btnPrimary}
          >
            {pending ? 'Please wait…' : 'Save'}
          </button>
          <Link to="/" className={textLink}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
