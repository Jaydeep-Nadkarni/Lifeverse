/// Set at build time with `--dart-define-from-file=.env`.
const apiUrl = String.fromEnvironment('API_URL');

/// The hosted website, where the app looks for newer screens. Without it, the app does not look.
const webUrl = String.fromEnvironment('WEB_URL');

/// The *web* OAuth client ID, which the server also uses to check the token.
const googleClientId = String.fromEnvironment('GOOGLE_CLIENT_ID');
