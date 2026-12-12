export const inputClass =
  'mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2';

export function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium">
        {label}
        {children}
      </label>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default function AuthForm({ title, onSubmit, pending, submitLabel, message, children, footer }) {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        {message && (
          <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
            {message}
          </p>
        )}
        {children}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
        >
          {pending ? 'Please wait…' : submitLabel}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">{footer}</p>
    </div>
  );
}
