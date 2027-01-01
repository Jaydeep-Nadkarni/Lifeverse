// Browser notifications. Some browsers, such as Safari on iPhone, do not have them in a tab.
export const notificationState = () =>
  'Notification' in window ? Notification.permission : 'unsupported';

export const askForNotifications = () => Notification.requestPermission();

export function notify(title, body) {
  if (notificationState() !== 'granted') return;
  try {
    new Notification(title, { body, icon: '/icon.svg', tag: title });
  } catch {
    // Chrome on Android allows them only from a service worker. The message in the page is enough.
  }
}
