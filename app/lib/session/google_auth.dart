import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../api.dart';

/// Asks Google who the user is. The server checks the answer.
class GoogleAuth {
  GoogleAuth(this._clientId);

  final String _clientId;
  Future<void>? _ready;

  bool get isConfigured => _clientId.isNotEmpty;

  /// Returns a Google ID token.
  Future<String> getIdToken() async {
    try {
      await (_ready ??= GoogleSignIn.instance.initialize(serverClientId: _clientId));
      final account = await GoogleSignIn.instance.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken != null) return idToken;
    } on GoogleSignInException catch (error) {
      // Android reports some setup mistakes as "canceled", so both cases get the same message.
      debugPrint('Google sign-in: ${error.code.name} ${error.description ?? ''}');
    }
    throw const ApiException('GOOGLE_SIGN_IN', 'Google sign-in did not finish. Try again.');
  }

  /// Lets the user choose another account next time.
  Future<void> signOut() async {
    if (_ready == null) return;
    try {
      await GoogleSignIn.instance.signOut();
    } on Exception catch (error) {
      debugPrint('Google sign-out: $error');
    }
  }
}
