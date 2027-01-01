import { AVATARS } from './looks.js';

// The user's own picture, or the sign they chose.
export function Face({ user, className = 'size-24', signClassName = 'size-12' }) {
  const Avatar = AVATARS[user.avatar] ?? AVATARS.planet;
  return user.photo ? (
    <img src={user.photo} alt="" className={`${className} rounded-full object-cover`} />
  ) : (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-full bg-star text-ink ${className}`}
    >
      <Avatar className={signClassName} strokeWidth={2} />
    </span>
  );
}
