import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../api.dart';

/// Counting and closing Reels and Shorts. Kotlin does the work, also while this app is closed.
class Reels {
  const Reels();

  static const _channel = MethodChannel('lifeverse/reels');

  /// Every action answers with how things stand afterwards, or null if this phone cannot do it.
  Future<Json?> call(String action, [Json? arguments]) async {
    try {
      return await _channel.invokeMapMethod<String, dynamic>(action, arguments);
    } on PlatformException catch (error) {
      debugPrint('Reels: $error');
    } on MissingPluginException catch (error) {
      debugPrint('Reels: $error');
    }
    return null;
  }
}
