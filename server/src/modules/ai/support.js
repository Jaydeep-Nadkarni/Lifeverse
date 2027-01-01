// Words that suggest someone may be in danger. Deliberately broad: showing the message once too
// often does no harm.
const SIGNS = [
  /\bsuicid/i,
  /\bkill(ing)? my ?self\b/i,
  /\bkill me\b/i,
  /\bend(ing)? (my life|it all)\b/i,
  /\b(hurt|harm|cut)(ting|ing)? my ?self\b/i,
  /\bself[- ]?harm/i,
  /\b(want|wanna|going) (to )?die\b/i,
  /\b(don'?t|do not) want to (live|be alive|exist)\b/i,
  /\bbetter off (dead|without me)\b/i,
  /\bno reason to live\b/i,
];

export const showsCrisis = (text) => SIGNS.some((sign) => sign.test(text.replaceAll('’', "'")));

// Written by people, never by a model.
export const SUPPORT_MESSAGE = [
  'It sounds like you may be going through something very hard. I am only a program, and you deserve a real person right now.',
  'If you are in danger, please call your local emergency number. In India you can call Tele-MANAS on 14416, free and at any hour. In the US and Canada you can call or text 988. For other countries, findahelpline.com lists free helplines.',
  'If you can, tell someone you trust how you feel. Your habits and tasks can wait.',
].join('\n\n');
