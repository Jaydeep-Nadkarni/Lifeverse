import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lifeverse/status_screen.dart';

Future<void> pumpScreen(
  WidgetTester tester,
  MockClientHandler handler, {
  String apiUrl = 'https://api.test/',
}) {
  return tester.pumpWidget(
    MaterialApp(
      home: StatusScreen(client: MockClient(handler), apiUrl: apiUrl),
    ),
  );
}

void main() {
  testWidgets('shows loading, then ready', (tester) async {
    late Uri requested;
    await pumpScreen(tester, (request) async {
      requested = request.url;
      return http.Response('{"data":{"status":"ready"}}', 200);
    });
    expect(find.text('Checking the server…'), findsOneWidget);

    await tester.pumpAndSettle();
    expect(find.text('Server and database are ready.'), findsOneWidget);
    expect(requested.toString(), 'https://api.test/api/v1/ready');
  });

  testWidgets('separates an unreachable server from a missing database', (tester) async {
    var calls = 0;
    await pumpScreen(tester, (_) async {
      calls += 1;
      if (calls == 1) throw http.ClientException('refused');
      return http.Response('{"data":{"status":"not_ready"}}', 503);
    });
    await tester.pumpAndSettle();
    expect(find.text('The server is not reachable.'), findsOneWidget);

    await tester.tap(find.text('Check again'));
    await tester.pumpAndSettle();
    expect(find.text('The server is running, but it cannot reach MongoDB.'), findsOneWidget);
  });

  testWidgets('treats a non-JSON reply as unreachable', (tester) async {
    await pumpScreen(tester, (_) async => http.Response('<html>', 502));
    await tester.pumpAndSettle();
    expect(find.text('The server is not reachable.'), findsOneWidget);
  });

  testWidgets('says so when the build has no API_URL', (tester) async {
    await pumpScreen(tester, (_) async => fail('must not call the network'), apiUrl: '');
    await tester.pumpAndSettle();
    expect(find.text('This build has no valid API_URL.'), findsOneWidget);
  });
}
