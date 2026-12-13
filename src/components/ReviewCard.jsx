import { useState } from 'react';
import { STATUSES } from '../lib/constants.js';
import { dataErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { alertBox, btnPrimary, card, chip, muted } from '../lib/ui.js';
import { inputClass } from './AuthForm.jsx';
import Screenshot from './Screenshot.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function ReviewCard({ useCase, onSaved }) {
  const savedComment = useCase.manager_comment ?? '';
  const [status, setStatus] = useState(useCase.status);
  const [comment, setComment] = useState(savedComment);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  // Only changed fields are sent; an empty comment is stored as none.
  const changes = {};
  if (status !== useCase.status) changes.status = status;
  if (comment.trim() !== savedComment) changes.manager_comment = comment.trim() || null;
  const changed = Object.keys(changes).length > 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    const { data, error } = await supabase
      .from('use_cases')
      .update(changes)
      .eq('id', useCase.id)
      .select('id');
    setPending(false);
    if (error) {
      setMessage(dataErrorMessage(error, 'Could not save. Please try again.'));
    } else if (!data.length) {
      setMessage('Use case not found. It may have been deleted.');
    } else {
      setComment(comment.trim());
      onSaved(useCase.id, changes);
    }
  }

  return (
    <article
      aria-label={useCase.title}
      className={`${card} p-5 text-sm`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base font-semibold">{useCase.title}</h2>
        <StatusBadge status={useCase.status} />
      </div>
      <p className={`mt-2 flex flex-wrap items-center gap-2 ${muted}`}>
        <span>{useCase.author?.full_name ?? 'Unknown author'}</span>
        <span className={chip}>{useCase.departments?.name}</span>
        <span className={chip}>{useCase.ai_tool}</span>
        {useCase.category && <span className={chip} title="Category">{useCase.category}</span>}
        <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
          {useCase.hours_saved_per_week} h/week
        </span>
        <span>{new Date(useCase.created_at).toLocaleDateString()}</span>
      </p>
      <p className="mt-2 whitespace-pre-wrap">{useCase.problem}</p>
      {useCase.image_path && (
        <div className="mt-3">
          <Screenshot path={useCase.image_path} alt={`Screenshot for ${useCase.title}`} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block font-medium">
          Status
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-64 flex-1 font-medium">
          Manager comment
          <input
            type="text"
            className={inputClass}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={!changed || pending}
          className={btnPrimary}
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
      </form>
      {message && (
        <p role="alert" className={`mt-3 ${alertBox}`}>
          {message}
        </p>
      )}
    </article>
  );
}
