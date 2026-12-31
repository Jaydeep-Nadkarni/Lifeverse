import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'api.dart';
import 'app.dart';
import 'config.dart';
import 'offline/offline_store.dart';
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
    offlineStore: OfflineStore(),
  )..restore();
  runApp(LifeverseApp(session: session));
}
