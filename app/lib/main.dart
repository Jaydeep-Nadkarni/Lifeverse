import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'api.dart';
import 'app.dart';
import 'config.dart';
import 'offline/offline_store.dart';
import 'screens/screens.dart';
import 'session/device.dart';
import 'session/google_auth.dart';
import 'session/session.dart';
import 'session/token_store.dart';
import 'web/web_bridge.dart';

const _device = MethodChannel('lifeverse/device');

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final client = http.Client();
  final session = Session(
    api: ApiClient(client, apiUrl),
    store: TokenStore(),
    google: GoogleAuth(googleClientId),
    timezone: deviceTimezone,
    offlineStore: OfflineStore(),
  )..restore();
  final screens = Screens(
    client: client,
    webUrl: webUrl,
    folder: getApplicationSupportDirectory,
    readPacked: () => _device.invokeMethod<String>('packedScreens'),
  );
  runApp(
    LifeverseApp(
      bridge: WebBridge(session: session, screens: screens),
    ),
  );
}
