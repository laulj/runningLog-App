import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { api } from '../api.ts';
import { Field } from '../parts/Field.tsx';
import { Alone } from '../parts/Frame.tsx';

export function SignIn() {
  const client = useQueryClient();
  const { state } = useLocation();
  const signIn = useMutation({
    mutationFn: api.signIn,
    // App.tsx sees the new session and opens the page that was asked for
    onSuccess: (user) => client.setQueryData(['session'], user),
  });
  return (
    <Alone>
      <title>Sign in | Running Log</title>
      <h1>Sign in</h1>
      <form
        className="door-form"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          signIn.mutate({ username: String(form.get('username')), password: String(form.get('password')) });
        }}
      >
        <Field label="Username">
          <input className="ui-input" name="username" autoComplete="username" autoCapitalize="none" required />
        </Field>
        <Field label="Password">
          <input className="ui-input" name="password" type="password" autoComplete="current-password" required />
        </Field>
        {signIn.isError && <p className="ui-field-error" role="alert">{signIn.error.message}</p>}
        <button type="submit" className="ui-button" data-variant="primary" data-size="lg" disabled={signIn.isPending}>
          Sign in
        </button>
      </form>
      <p>New here? <Link to="/register" state={state}>Create an account</Link></p>
    </Alone>
  );
}
