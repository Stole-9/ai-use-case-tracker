import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthForm, { Field, inputClass } from '../components/AuthForm.jsx';
import { DEMO_MANAGER } from '../lib/constants.js';
import { loginErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { muted, textLink } from '../lib/ui.js';
import { isValidEmail } from '../lib/validation.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!isValidEmail(email.trim())) found.email = 'Enter a valid email address.';
    if (!password) found.password = 'Enter your password.';
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length) return;

    setPending(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success PublicOnlyRoute redirects and this page unmounts.
    if (error) {
      setMessage(loginErrorMessage(error));
      setPending(false);
    }
  }

  return (
    <AuthForm
      title="Log in"
      onSubmit={handleSubmit}
      pending={pending}
      submitLabel="Log in"
      message={message}
      footer={
        <>
          No account? <Link to="/signup" className={textLink}>Sign up</Link>
        </>
      }
    >
      <div className="rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
        <p className="font-medium">Demo manager account</p>
        <p className="break-all">Email: <code>{DEMO_MANAGER.email}</code></p>
        <p className="break-all">Password: <code>{DEMO_MANAGER.password}</code></p>
        <p className={`mt-1 ${muted}`}>To test the employee role, sign up with your own account.</p>
      </div>
      <Field label="Email" error={errors.email}>
        <input
          type="email"
          autoComplete="email"
          className={inputClass}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Field label="Password" error={errors.password}>
        <input
          type="password"
          autoComplete="current-password"
          className={inputClass}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
    </AuthForm>
  );
}
