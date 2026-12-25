import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { api, type User } from '../api.ts';
import { bottomNav } from '../kit/js/bottom-nav.js';
import { popover } from '../kit/js/popover.js';
import { signedOut } from '../queries.ts';
import { Icon, ICON } from './Icon.tsx';
import { Segmented } from './Segmented.tsx';

const PLACES = [
  { to: '/', name: 'Home', icon: ICON.home },
  { to: '/runs', name: 'Runs', icon: ICON.runs },
  { to: '/charts', name: 'Charts', icon: ICON.charts },
  { to: '/strategies', name: 'Strategies', icon: ICON.strategies },
];

/** What stands around every page: the sign and its links on top, or the places at the bottom of a phone. */
export function Frame({ user }: { user: User }) {
  const { pathname, search } = useLocation();
  const main = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const nav = bottomNav(bar.current!);
    return () => nav.destroy();
  }, []);
  const strategy = new URLSearchParams(search).get('strategy');
  const to = (pathname: string) => ({ pathname, search: strategy ? `?strategy=${strategy}` : '' });
  return (
    <div className="s-user">
      <button type="button" className="ak-skip ui-button" onClick={() => main.current?.focus()}>Skip to the page</button>
      <header className="s-top">
        <Link className="ak-brand" to="/"><span>Running Log</span></Link>
        <nav className="s-links" aria-label="Pages">
          {PLACES.map((place) => (
            <NavLink key={place.to} className="ak-link" to={to(place.to)} end={place.to === '/'}>
              <Icon d={place.icon} />
              <span>{place.name}</span>
            </NavLink>
          ))}
        </nav>
        <Account user={user} />
      </header>
      <main ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <nav ref={bar} className="ui-bottom-nav ak-bar" aria-label="Pages">
        {PLACES.map((place) => (
          <NavLink key={place.to} className="ui-bottom-nav-item" to={to(place.to)} end={place.to === '/'}>
            <span className="ui-bottom-nav-body">
              <span className="ui-bottom-nav-icon"><Icon d={place.icon} /></span>
              <span className="ui-bottom-nav-label">{place.name}</span>
            </span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Account({ user }: { user: User }) {
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') ?? '');
  const signOut = useMutation({ mutationFn: api.signOut, onSuccess: signedOut });
  useEffect(() => {
    const menu = popover(button.current!, panel.current!, { align: 'end' });
    return () => menu.destroy();
  }, []);

  function changeTheme(value: string) {
    setTheme(value);
    if (value) {
      localStorage.setItem('theme', value);
      document.documentElement.dataset.theme = value;
    } else {
      localStorage.removeItem('theme');
      delete document.documentElement.dataset.theme;
    }
  }

  return (
    <div className="ak-account">
      <button ref={button} type="button" className="ak-account-open" popoverTarget="account" aria-label="Your account">
        <Icon d={ICON.person} />
      </button>
      <div ref={panel} id="account" popover="auto" className="ui-popover ak-menu" data-align="end">
        <div className="ak-menu-body">
          <p><b>{user.username}</b>{user.email && <small>{user.email}</small>}</p>
          <div className="ui-field">
            <span className="ui-field-label">Light or dark</span>
            <Segmented
              label="Light or dark"
              value={theme}
              onChange={changeTheme}
              options={[{ value: '', label: 'Device' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
            />
          </div>
          <a className="ui-button" data-block="" href="/api/export.csv" download>Export my runs</a>
          <button type="button" className="ui-button" data-block="" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
            Sign out
          </button>
          {signOut.isError && <p className="ui-field-error" role="alert">{signOut.error.message}</p>}
        </div>
      </div>
    </div>
  );
}

/** A page with one thing to do, before anyone is signed in. */
export const Alone = ({ children }: { children: ReactNode }) => (
  <div className="s-alone">
    <header className="s-top">
      <a className="ak-brand" href="/"><span>Running Log</span></a>
    </header>
    <main>
      <div className="s-door">{children}</div>
    </main>
  </div>
);
