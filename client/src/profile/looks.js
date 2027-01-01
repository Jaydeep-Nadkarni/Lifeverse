import {
  Bird,
  Cat,
  Crown,
  Earth,
  Fish,
  Flame,
  Ghost,
  Leaf,
  Moon,
  Mountain,
  Rocket,
  Zap,
} from 'lucide-react';
import { useLayoutEffect } from 'react';

// The server knows the same names.
export const AVATARS = {
  planet: Earth,
  rocket: Rocket,
  mountain: Mountain,
  cat: Cat,
  bird: Bird,
  fish: Fish,
  flame: Flame,
  bolt: Zap,
  leaf: Leaf,
  moon: Moon,
  crown: Crown,
  ghost: Ghost,
};
export const ACCENTS = {
  gold: { name: 'Gold', color: '#f5d073', deep: '#dba84a' },
  rose: { name: 'Rose', color: '#ffabbf', deep: '#e07b96' },
  mint: { name: 'Mint', color: '#93e9c8', deep: '#55bd97' },
  sky: { name: 'Sky', color: '#9bccff', deep: '#609fe3' },
  violet: { name: 'Violet', color: '#cfb9ff', deep: '#a085e6' },
};
export const CARDS = {
  picture: 'The 3D mountain',
  timer: 'Focused time',
  tasks: 'Tasks',
  weight: 'Weight',
  mood: 'Mood',
};

// Everything that can be pressed wears the chosen colour.
export function useAccent(accent = 'gold') {
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const { color, deep } = ACCENTS[accent] ?? ACCENTS.gold;
    style.setProperty('--color-star', color);
    style.setProperty('--color-star-deep', deep);
    return () => {
      style.removeProperty('--color-star');
      style.removeProperty('--color-star-deep');
    };
  }, [accent]);
}
