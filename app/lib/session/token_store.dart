import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Keeps the session token encrypted on the phone.
class TokenStore {
  static const _key = 'session';
  static const _storage = FlutterSecureStorage();

  Future<String?> read() async {
    try {
      return await _storage.read(key: _key);
    } on PlatformException {
      // The encryption key can be lost, for example after a restore. Signing in again fixes it.
      await clear();
      return null;
    }
  }

  Future<void> write(String token) => _storage.write(key: _key, value: token);

  Future<void> clear() => _storage.delete(key: _key);
}
