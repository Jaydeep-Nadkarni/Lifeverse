import { Check, Coins, Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, ErrorText, FIELD, Hint, PageHeader } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { InviteShape } from '../skeletons/pages.jsx';
import { Skeleton } from '../skeletons/parts.jsx';

const write = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;

function OwnCode({ code, friends, coins, link }) {
  const [copied, setCopied] = useState(null); // code | message
  const { error, run } = useAction();
  const message = [
    'Join me on LIFEVERSE!',
    link,
    `Open Menu, then Invite, and enter my code ${write(code)}. You get ${coins} coins.`,
  ]
    .filter(Boolean)
    .join('\n');
  const copy = (what, text) =>
    run(async () => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        throw new Error('Copying did not work. Hold the code to select it.');
      }
      setCopied(what);
    });
  const share = () =>
    navigator.share
      ? navigator.share({ text: message }).catch(() => {}) // Closed without sharing.
      : copy('message', message);

  return (
    <Card aria-label="Your code" className="flex flex-col items-center gap-5 text-center">
      <span
        aria-hidden="true"
        className="grid size-16 place-items-center rounded-full bg-star/12 text-star"
      >
        <Coins className="size-8" strokeWidth={2} />
      </span>
      <div>
        <h2 className="text-2xl font-extrabold">Give a friend {coins} coins</h2>
        <p className="mt-1 font-medium text-muted">They get them when they enter your code.</p>
      </div>
      <button
        type="button"
        onClick={() => copy('code', write(code))}
        aria-label={`Copy your code ${write(code)}`}
        className="flex w-full max-w-sm items-center justify-center gap-3 rounded-2xl border border-dashed border-star/60 bg-star/8 px-4 py-4 transition hover:bg-star/15"
      >
        <span className="font-display text-3xl font-extrabold tracking-wider select-text">
          {write(code)}
        </span>
        {copied === 'code' ? (
          <Check aria-hidden="true" className="size-5 text-star" strokeWidth={3} />
        ) : (
          <Copy aria-hidden="true" className="size-5 text-star" strokeWidth={2.5} />
        )}
      </button>
      <Button icon={Share2} onClick={share} className="min-h-13 w-full max-w-sm text-lg">
        {copied === 'message' ? 'Invitation copied' : 'Share invitation'}
      </Button>
      <p role="status" className="sr-only">
        {copied && 'Copied'}
      </p>
      <ErrorText>{error}</ErrorText>
      {friends > 0 && <Hint>{plural(friends, 'friend')} joined with your code.</Hint>}
    </Card>
  );
}

function Redeem({ hasRedeemed, coins, onRedeem }) {
  const [code, setCode] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Card aria-label="Enter a code" className="flex flex-col gap-3">
      <h2 className="text-xl font-extrabold">Have a code from a friend?</h2>
      {hasRedeemed ? (
        <p role="status" className="flex items-center gap-2 font-bold">
          <Check aria-hidden="true" className="size-5 text-star" strokeWidth={3} />
          Done. {coins} coins were added to your account.
        </p>
      ) : (
        <>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => onRedeem(code));
            }}
          >
            <input
              required
              maxLength={20}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-label="Code"
              placeholder="ABCD-EFGH"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              className={`${FIELD} tracking-wider`}
            />
            <Button type="submit" disabled={busy || !code.trim()}>
              {busy ? 'Checking…' : 'Redeem'}
            </Button>
          </form>
          <ErrorText>{error}</ErrorText>
          <Hint>You get {coins} coins. It works once for each account.</Hint>
        </>
      )}
    </Card>
  );
}

export function InviteScreen({ request }) {
  const { state, reload, retry } = useResource(request, '/invites');
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your code…">
        <InviteShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader title="Invite friends" />
      <OwnCode {...state.data} />
      <Redeem
        {...state.data}
        onRedeem={async (code) => {
          await request('/invites/redeem', { method: 'POST', body: { code } });
          reload();
        }}
      />
    </div>
  );
}
