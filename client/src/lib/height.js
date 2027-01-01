// The server keeps centimetres. Who weighs in pounds gets feet and inches.
const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;

export function toFeet(cm) {
  const inches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(inches / INCHES_PER_FOOT), inches: inches % INCHES_PER_FOOT };
}
export const fromFeet = (feet, inches) =>
  Math.round((feet * INCHES_PER_FOOT + inches) * CM_PER_INCH * 10) / 10;

export function formatHeight(cm, weightUnit) {
  if (weightUnit !== 'lb') return `${Math.round(cm)} cm`;
  const { feet, inches } = toFeet(cm);
  return `${feet} ft ${inches} in`;
}
