import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'api.dart';
import 'app.dart';
import 'config.dart';
import 'session/device.dart';
import 'session/google_auth.dart';
import 'session/session.dart';
import 'session/token_store.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final session = Session(
    api: ApiClient(http.Client(), apiUrl),
    store: TokenStore(),
    google: GoogleAuth(googleClientId),
    timezone: deviceTimezone,
  )..restore();
  runApp(LifeverseApp(session: session));
}
