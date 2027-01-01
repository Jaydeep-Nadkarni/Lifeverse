import { Coins } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card, ErrorText, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

// More videos for today, for coins. The server keeps the account, and the phone is told the sum.
export function Shop({ request, today, bought, onBought }) {
  const [shop, setShop] = useState(null);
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
  return (
    <Card aria-label="More for today" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">More for today</h2>
        {shop.packs && (
          <span className="flex items-center gap-1.5 font-extrabold">
            <Coins aria-hidden="true" className="size-4 text-star" />
            {shop.coins}
          </span>
        )}
      </div>
      {shop.packs ? (
        <div className="grid grid-cols-3 gap-2">
          {shop.packs.map(({ reels, price }) => (
            <button
              key={reels}
              type="button"
              disabled={busy || shop.coins < price}
              aria-label={`${reels} more videos for ${price} coins`}
              onClick={() => buy(reels)}
              className="flex flex-col items-center gap-1 rounded-2xl bg-raised py-3 font-extrabold transition hover:bg-line disabled:opacity-45"
            >
              <span className="text-xl">+{reels}</span>
              <span className="flex items-center gap-1 text-sm text-star">
                <Coins aria-hidden="true" className="size-3.5" />
                {price}
              </span>
            </button>
          ))}
        </div>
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
