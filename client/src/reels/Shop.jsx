import { Coins } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, ErrorText, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { NumberStepper } from './NumberStepper.jsx';
import { priceOf } from './price.js';

// More videos for today, for coins. The server keeps the account, and the phone is told the sum.
export function Shop({ request, today, bought, onBought }) {
  const [shop, setShop] = useState(null);
  const [text, setText] = useState('5');
  const { busy, error, run } = useAction();

  useEffect(() => {
    let current = true;
    request(`/reels?date=${today}`)
      .then((data) => {
        if (!current) return;
        setShop(data);
        // Bought on this account, but the phone missed it, such as when the connection broke off.
        if (data.bought !== bought) onBought(data.bought);
      })
      .catch(() => current && setShop('failed'));
    return () => {
      current = false;
    };
    // Only when the page opens or a new day starts. Later changes come from buying here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, today]);

  const buy = (reels) =>
    run(async () => {
      const body = { clientId: crypto.randomUUID(), localDate: today, reels };
      const next = await request('/reels/purchases', { method: 'POST', body });
      setShop(next);
      await onBought(next.bought);
    });

  if (!shop) return null;
  const wanted = Number(text);
  const price = shop.prices ? priceOf(wanted, shop.prices) : 0;
  const missing = Math.max(0, price - shop.coins);
  return (
    <Card aria-label="More for today" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">More for today</h2>
        {shop.prices && (
          <span className="flex items-center gap-1.5 font-extrabold">
            <Coins aria-hidden="true" className="size-4 text-star" />
            {shop.coins}
          </span>
        )}
      </div>
      {shop.prices ? (
        <>
          <NumberStepper
            label="How many more"
            text={text}
            min={1}
            max={shop.mostAtOnce}
            disabled={busy}
            onChange={setText}
            onLeave={(next) => Number(next) < 1 && setText('1')}
          />
          <div role="group" aria-label="Common numbers" className="grid grid-cols-3 gap-2">
            {shop.packs.map(({ reels }) => (
              <button
                key={reels}
                type="button"
                aria-pressed={wanted === reels}
                disabled={busy}
                onClick={() => setText(String(reels))}
                className={`min-h-10 rounded-full text-sm font-extrabold transition ${
                  wanted === reels
                    ? 'bg-star/15 text-star ring-1 ring-star/60'
                    : 'bg-raised text-muted hover:text-paper'
                }`}
              >
                {reels}
              </button>
            ))}
          </div>
          <Button disabled={busy || wanted < 1 || missing > 0} onClick={() => buy(wanted)}>
            {wanted < 1
              ? 'Choose a number'
              : missing > 0
                ? `${plural(missing, 'coin')} missing`
                : `Get ${wanted} more for ${plural(price, 'coin')}`}
          </Button>
        </>
      ) : (
        <p className="font-bold text-muted">You need a connection to buy more.</p>
      )}
      <Hint>
        You earn coins with goals, tasks and focus time. What you buy counts only for today.
        {bought > 0 && ` Bought today: ${bought}.`}
      </Hint>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
