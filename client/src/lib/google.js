const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let loading;

// Loads Google's sign-in script once. A failed load can be tried again.
export function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.google.accounts.id);
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('Google sign-in could not load.'));
    };
    document.head.append(script);
  });
  return loading;
}
