import { GOOGLE_LOOK, GoogleLabel } from '../components/GoogleLook.jsx';

export const PhoneSignIn = ({ busy, onPress }) => (
  <button
    type="button"
    disabled={busy}
    onClick={onPress}
    className={`${GOOGLE_LOOK} active:translate-y-px disabled:opacity-60`}
  >
    <GoogleLabel />
  </button>
);
