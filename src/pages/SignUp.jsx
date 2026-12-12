import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthForm, { Field, inputClass } from '../components/AuthForm.jsx';
import { signUpErrorMessage } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../lib/validation.js';

export default function SignUp() {
  const [form, setForm] = useState({ fullName: '', email: '', password: '', departmentId: '' });
  const [departments, setDepartments] = useState(null); // null = loading
  const [departmentsError, setDepartmentsError] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from('departments')
      .select('id, name')
      .order('name')
      .then(({ data, error }) => {
        if (!active) return;
        setDepartments(data ?? []);
        if (error) setDepartmentsError('Could not load departments. Refresh the page to try again.');
        else if (!data.length) setDepartmentsError('No departments are set up yet.');
      });
    return () => {
      active = false;
    };
  }, []);

  const update = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const found = {};
    if (!fullName) found.fullName = 'Enter your full name.';
    if (!isValidEmail(email)) found.email = 'Enter a valid email address.';
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      found.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (!form.departmentId) found.departmentId = 'Choose your department.';
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length) return;

    setPending(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: { data: { full_name: fullName, department_id: form.departmentId } },
    });
    if (error) {
      setMessage(signUpErrorMessage(error));
      setPending(false);
    } else if (!data.session) {
      // Only happens if email confirmation is still switched on in Supabase.
      setMessage('Account created. Confirm your email, then log in.');
      setPending(false);
    }
  }

  return (
    <AuthForm
      title="Sign up"
      onSubmit={handleSubmit}
      pending={pending}
      submitLabel="Create account"
      message={message || departmentsError}
      footer={
        <>
          Already registered? <Link to="/login" className="underline">Log in</Link>
        </>
      }
    >
      <Field label="Full name" error={errors.fullName}>
        <input
          type="text"
          autoComplete="name"
          className={inputClass}
          value={form.fullName}
          onChange={update('fullName')}
        />
      </Field>
      <Field label="Email" error={errors.email}>
        <input
          type="email"
          autoComplete="email"
          className={inputClass}
          value={form.email}
          onChange={update('email')}
        />
      </Field>
      <Field label="Password" error={errors.password}>
        <input
          type="password"
          autoComplete="new-password"
          className={inputClass}
          value={form.password}
          onChange={update('password')}
        />
      </Field>
      <Field label="Department" error={errors.departmentId}>
        <select className={inputClass} value={form.departmentId} onChange={update('departmentId')}>
          <option value="">{departments === null ? 'Loading…' : 'Choose a department'}</option>
          {departments?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
    </AuthForm>
  );
}
