import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import type { User } from './api.ts';
import { Alone, Frame } from './parts/Frame.tsx';
import { Failure } from './parts/Page.tsx';
import { Charts } from './pages/Charts.tsx';
import { Home } from './pages/Home.tsx';
import { Landing } from './pages/Landing.tsx';
import { Register } from './pages/Register.tsx';
import { EditRun, NewRun } from './pages/RunForm.tsx';
import { Runs } from './pages/Runs.tsx';
import { SignIn } from './pages/SignIn.tsx';
import { Strategies } from './pages/Strategies.tsx';
import { useSession } from './queries.ts';

/** Addresses listed here must also be in server/config/urls.py. */
export function App() {
  const session = useSession();
  if (session.isPending) return null;
  if (session.isError) return <Alone><Failure error={session.error} retry={session.refetch} /></Alone>;
  const user = session.data;
  return (
    <Routes>
      <Route element={<Visitor user={user} />}>
        <Route path="login" element={<SignIn />} />
        <Route path="register" element={<Register />} />
      </Route>
      {!user && <Route index element={<Landing />} />}
      <Route element={<Private user={user} />}>
        <Route index element={<Home />} />
        <Route path="runs" element={<Runs />} />
        <Route path="runs/new" element={<NewRun />} />
        <Route path="runs/:id" element={<EditRun />} />
        <Route path="charts" element={<Charts />} />
        <Route path="strategies" element={<Strategies />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

/** Everyone else signs in first, and then comes back. */
function Private({ user }: { user: User | null }) {
  const { pathname, search } = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <Frame user={user} />;
}

/** These pages make no sense once signed in, so go to where they lead. */
function Visitor({ user }: { user: User | null }) {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return user ? <Navigate to={from ?? '/'} replace /> : <Outlet />;
}

function NotFound() {
  return (
    <Alone>
      <title>Not found | Running Log</title>
      <h1>There is no page here</h1>
      <a className="ui-button" data-variant="primary" href="/">Go to Running Log</a>
    </Alone>
  );
}
