// The server keeps kilograms. People see what they chose in their profile.
const PER_KG = { kg: 1, lb: 2.2046226218 };

export const fromKg = (kg, unit) => Math.round(kg * PER_KG[unit] * 10) / 10;
export const toKg = (value, unit) => value / PER_KG[unit];
export const formatWeight = (kg, unit) => `${fromKg(kg, unit).toLocaleString()} ${unit}`;
