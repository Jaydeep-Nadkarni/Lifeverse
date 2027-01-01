import { ChevronRight, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../components/Dialog.jsx';
import { Button, Card, Hint } from '../components/ui.jsx';

const SEEN = [
  'It works only while Instagram or YouTube is open.',
  'It checks whether the Reels or Shorts player is on the screen, and when it scrolls.',
  'It shows a small counter above the video, which you can move, change or close.',
  'If you choose a number for the day, it goes back for you when that number is reached.',
  'It does not read messages, names or any other text, and does not know which videos you watch.',
  'Only the number of videos and the time of each day are kept, on this phone. Nothing is sent to LIFEVERSE or anyone else. Only if you buy more videos with coins, LIFEVERSE keeps how many you bought.',
];

// Says what is looked at before anything is switched on. Google Play requires a clear yes here.
function Consent({ onAgree, onClose }) {
  return (
    <Dialog
      label="What LIFEVERSE will see"
      onClose={onClose}
      className="w-[min(34rem,calc(100vw-1.5rem))]"
    >
      <h2 className="text-2xl font-extrabold">What LIFEVERSE will see</h2>
      <p className="mt-3 font-semibold">
        To notice Reels and Shorts, LIFEVERSE uses Android’s accessibility service. This is a strong
        permission, so please read this first.
      </p>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 font-medium text-muted">
        {SEEN.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <p className="mt-3 font-semibold">You can turn it off at any time.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={onAgree}>I agree</Button>
        <Button variant="quiet" onClick={onClose}>
          Not now
        </Button>
      </div>
    </Dialog>
  );
}

export function Introduction({ onAgree }) {
  const [asking, setAsking] = useState(false);
  return (
    <Card className="flex flex-col items-start gap-4">
      <h2 className="text-xl font-extrabold">
        See how much you watch, and decide when it is enough.
      </h2>
      <p className="font-medium text-muted">
        LIFEVERSE can estimate how many Instagram Reels and YouTube Shorts you watch each day. If
        you like, it also closes them after the number you choose, and you can get a few more with
        your coins. The rest of Instagram and YouTube keeps working.
      </p>
      <Button icon={ShieldCheck} onClick={() => setAsking(true)}>
        Turn on
      </Button>
      {asking && (
        <Consent
          onClose={() => setAsking(false)}
          onAgree={() => {
            setAsking(false);
            onAgree();
          }}
        />
      )}
    </Card>
  );
}

// Android lets only the user switch this on, and only in the phone's settings.
export function LastStep({ mayBeRestricted, act }) {
  return (
    <Card className="flex flex-col items-start gap-4">
      <h2 className="text-xl font-extrabold">One step left, in your phone’s settings</h2>
      <p className="font-medium text-muted">
        Open the settings below. Look for “LIFEVERSE: Reels and Shorts”, on some phones under
        “Installed apps”, and switch it on. Then come back here.
      </p>
      <Button icon={ChevronRight} onClick={() => act('openAccessibilitySettings')}>
        Open accessibility settings
      </Button>
      {mayBeRestricted && (
        <div className="flex w-full flex-col items-start gap-3 rounded-2xl bg-raised p-4">
          <h3 className="font-extrabold">Does it say “Restricted setting”?</h3>
          <Hint>
            Android does this for apps that did not come from the Play Store. Open the app info, tap
            the three dots at the top right, and choose “Allow restricted settings”. Then try the
            switch again.
          </Hint>
          <Button variant="secondary" size="sm" onClick={() => act('openAppInfo')}>
            Open app info
          </Button>
        </div>
      )}
      <Button variant="quiet" size="sm" onClick={() => act('turnOff')}>
        Cancel
      </Button>
    </Card>
  );
}
