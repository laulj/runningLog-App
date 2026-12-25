import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { api, fieldErrors } from '../api.ts';
import { Field } from '../parts/Field.tsx';
import { Alone } from '../parts/Frame.tsx';

export function Register() {
  const client = useQueryClient();
  const { state } = useLocation();
  const register = useMutation({
    mutationFn: api.register,
    onSuccess: (user) => client.setQueryData(['session'], user),
  });
  const wrong = fieldErrors(register.error);
  return (
    <Alone>
      <title>Create account | Running Log</title>
      <h1>Create your account</h1>
      <form
        className="door-form"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const text = (name: string) => String(form.get(name));
          register.mutate({
            username: text('username'),
            email: text('email'),
            password1: text('password1'),
            password2: text('password2'),
          });
        }}
      >
        <Field label="Username" error={wrong.username}>
          <input className="ui-input" name="username" autoComplete="username" autoCapitalize="none" maxLength={150} required />
        </Field>
        <Field label="Email (optional)" error={wrong.email}>
          <input className="ui-input" name="email" type="email" autoComplete="email" />
        </Field>
        <Field label="Password" error={wrong.password1} hint="At least 8 characters, and not only numbers.">
          <input className="ui-input" name="password1" type="password" autoComplete="new-password" required />
        </Field>
        <Field label="Repeat password" error={wrong.password2}>
          <input className="ui-input" name="password2" type="password" autoComplete="new-password" required />
        </Field>
        {register.isError && <p className="ui-field-error" role="alert">{register.error.message}</p>}
        <button type="submit" className="ui-button" data-variant="primary" data-size="lg" disabled={register.isPending}>
          Create account
        </button>
      </form>
      <p>Already have an account? <Link to="/login" state={state}>Sign in</Link></p>
    </Alone>
  );
}
