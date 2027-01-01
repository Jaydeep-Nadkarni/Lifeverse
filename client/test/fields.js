import { fireEvent, screen, within } from '@testing-library/react';

// How a person uses the fields that open a popup.
const field = (label) => screen.getByRole('button', { name: new RegExp(`^${label}: `) });
export const shown = (label) => field(label).textContent;

function open(label) {
  fireEvent.click(field(label));
  return within(screen.getByRole('dialog', { name: label }));
}
export function choose(label, option) {
  fireEvent.click(open(label).getByRole('option', { name: option }));
}
export function setTime(label, { hour, minute, half }) {
  const popup = open(label);
  const press = (group, name) =>
    fireEvent.click(
      within(popup.getByRole('group', { name: group })).getByRole('button', { name }),
    );
  press('Hour', String(hour));
  press('Minute', String(minute).padStart(2, '0'));
  press('Half of the day', half);
  fireEvent.click(popup.getByRole('button', { name: /^Set / }));
}
