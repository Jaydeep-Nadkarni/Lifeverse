import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { callApp, onApp, takeBackStep } from './bridge.js';
import { askScreens } from './use-screens.js';

// The parts of the screen that the phone covers, and whether the keyboard is open.
function showSpace({ top, bottom, keyboard }) {
  const page = document.documentElement;
  page.style.setProperty('--space-top', `${top}px`);
  page.style.setProperty('--space-bottom', `${bottom}px`);
  page.toggleAttribute('data-keyboard', keyboard);
}

const request = (path, { method = 'GET', body } = {}) => callApp('request', { method, path, body });
const session = {
  request,
  retry: () => callApp('retry'),
  signIn: () => callApp('signIn'),
  signOut: () => callApp('signOut'),
  forget: () => callApp('forget'),
  updateProfile: (changes) => callApp('updateProfile', changes),
};

// The same as useSession, but the app holds the session. This page never sees its token.
export function usePhone() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [state, setState] = useState({ status: 'loading' });
  const [connection, setConnection] = useState({ isOffline: false, isSlow: false, waiting: 0 });
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const stops = [
      onApp('session', setState),
      onApp('connection', setConnection),
      onApp('notice', setNotice),
      onApp('space', showSpace),
      onApp('open', (path) => navigate(path)),
    ];
    callApp('start').then((now) => {
      setState(now.session);
      setConnection(now.connection);
      showSpace(now.space);
      if (now.path) navigate(now.path);
    });
    return () => stops.forEach((stop) => stop());
  }, [navigate]);

  useEffect(
    () =>
      onApp('back', () => {
        if (takeBackStep()) return;
        if (pathname === '/') callApp('exit');
        else navigate('/');
      }),
    [navigate, pathname],
  );

  // Otherwise the app gives a new version of these screens up.
  const isShown = state.status !== 'loading';
  useEffect(() => {
    if (isShown) askScreens('started').catch(() => {});
  }, [isShown]);

  return { ...session, state, connection, notice, dismissNotice: () => setNotice(null) };
}
