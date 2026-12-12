import { alertBox, btnPrimary, card, muted } from '../lib/ui.js';

export const inputClass =
  'mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900';

export function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium">
        {label}
        {children}
      </label>
      {error && <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}

export default function AuthForm({ title, onSubmit, pending, submitLabel, message, children, footer }) {
  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-2">
      <div className="gradient-mesh flex items-center rounded-2xl p-6 text-white lg:p-10">
        <p className="text-xl font-semibold lg:text-4xl">
          Share how AI saves you time, and see what it adds up to.
        </p>
      </div>
      <div className={`${card} mx-auto w-full max-w-[400px] self-center p-6`}>
        <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          {message && (
            <p role="alert" className={alertBox}>
              {message}
            </p>
          )}
          {children}
          <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
            {pending ? 'Please wait…' : submitLabel}
          </button>
        </form>
        <p className="mt-4 text-center text-sm">{footer}</p>
        <p className={`mt-4 text-center text-xs ${muted}`}>
          Employees sign up here. Managers are assigned by an admin.
        </p>
      </div>
    </div>
  );
}
