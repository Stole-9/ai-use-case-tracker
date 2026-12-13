import { useEffect, useRef, useState } from 'react';
import { downloadImage } from '../lib/images.js';
import { btnSecondary, muted } from '../lib/ui.js';

// Thumbnail of an image address; a click shows it full size.
export function ImagePreview({ url, alt }) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    if (open) dialog.current?.showModal?.();
  }, [open]);

  if (broken) return <p className={`text-sm ${muted}`}>Screenshot unavailable</p>;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Enlarge: ${alt}`}
        className="block w-full max-w-xs cursor-zoom-in overflow-hidden rounded-xl ring-1 ring-zinc-900/10 dark:ring-white/15"
      >
        <img src={url} alt={alt} onError={() => setBroken(true)} className="h-32 w-full object-cover object-top" />
      </button>
      {open && (
        <dialog
          ref={dialog}
          onClose={() => setOpen(false)}
          onClick={(event) => event.target === event.currentTarget && setOpen(false)}
          aria-label={alt}
          className="m-auto max-h-[90vh] max-w-[90vw] rounded-2xl bg-white p-3 backdrop:bg-black/70 dark:bg-zinc-900"
        >
          <img src={url} alt={alt} className="max-h-[75vh] max-w-full object-contain" />
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>
              Close
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}

// A stored screenshot. It is downloaded as the logged-in user, so there is no
// link that could be copied and shared.
export default function Screenshot({ path, alt }) {
  const [image, setImage] = useState({ url: '', failed: false });

  useEffect(() => {
    let active = true;
    let url = '';
    setImage({ url: '', failed: false });
    downloadImage(path).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setImage({ url: '', failed: true });
      else {
        url = URL.createObjectURL(data);
        setImage({ url, failed: false });
      }
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  if (image.failed) return <p className={`text-sm ${muted}`}>Screenshot unavailable</p>;
  if (!image.url) return <p className={`text-sm ${muted}`}>Loading screenshot…</p>;
  return <ImagePreview url={image.url} alt={alt} />;
}
