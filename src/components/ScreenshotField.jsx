import { useEffect, useState } from 'react';
import { IMAGE_TYPES, imageError } from '../lib/images.js';
import { btnSecondary, muted } from '../lib/ui.js';
import { Field, inputClass } from './AuthForm.jsx';
import Screenshot, { ImagePreview } from './Screenshot.jsx';

// The form field: shows the saved or newly chosen image. Nothing is uploaded or
// deleted here; the form does that when it saves.
export default function ScreenshotField({ savedPath, file, removed, onChange }) {
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(event) {
    const chosen = event.target.files[0];
    if (!chosen) return;
    const found = imageError(chosen);
    setError(found);
    if (found) event.target.value = '';
    onChange({ file: found ? null : chosen, removed: false });
  }

  return (
    <div className="space-y-2">
      <Field label="Screenshot (optional)" error={error}>
        {/* The key empties the file input when the choice is taken back. */}
        <input
          key={file ? 'chosen' : 'empty'}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          onChange={choose}
          className={inputClass}
        />
      </Field>
      <p className={`text-xs ${muted}`}>PNG or JPG, up to 2 MB.</p>

      {file && preview && <ImagePreview url={preview} alt="Chosen screenshot" />}
      {!file && savedPath && !removed && <Screenshot path={savedPath} alt="Current screenshot" />}

      {file && (
        <button type="button" onClick={() => onChange({ file: null, removed: false })} className={btnSecondary}>
          Discard new image
        </button>
      )}
      {!file && savedPath && !removed && (
        <button type="button" onClick={() => onChange({ file: null, removed: true })} className={btnSecondary}>
          Remove screenshot
        </button>
      )}
      {removed && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          The screenshot will be removed when you save.
          <button type="button" onClick={() => onChange({ file: null, removed: false })} className={btnSecondary}>
            Keep it
          </button>
        </p>
      )}
    </div>
  );
}
