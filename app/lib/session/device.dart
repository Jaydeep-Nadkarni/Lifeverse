import 'package:flutter/services.dart';

/// The phone's timezone, such as `Asia/Kolkata`. Dart only offers abbreviations, so Kotlin answers.
Future<String?> deviceTimezone() async {
  try {
    return await const MethodChannel('lifeverse/device').invokeMethod<String>('timezone');
  } on PlatformException {
    return null;
  }
}
