import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:lifeverse/api.dart';
import 'package:lifeverse/app.dart';
import 'package:lifeverse/session/session.dart';

import 'fakes.dart';

const user = {'id': 'u1', 'displayName': 'Asha', 'timezone': 'Asia/Kolkata'};
final rejected = reply(401, {
  'error': {'code': 'UNAUTHENTICATED', 'message': 'Sign in again.'},
});
Matcher failsWith(String code) =>
    throwsA(isA<ApiException>().having((error) => error.code, 'code', code));

void main() {
  test('signs in with the Google token and keeps the session', () async {
    late http.Request sent;
    final store = FakeStore();
    final session = sessionWith((request) async {
      sent = request;
      return reply(200, {
        'data': {'token': 'abc', 'user': user},
      });
    }, store);

    await session.signIn();
    expect(sent.url.toString(), 'https://api.test/api/v1/auth/google');
    expect(jsonDecode(sent.body), {'credential': 'google-token', 'timezone': 'Asia/Kolkata'});
    expect(store.token, 'abc');
    expect((session.value as SignedIn).user.displayName, 'Asha');
  });

  test('continues a saved session', () async {
    late String? header;
    final session = sessionWith((request) async {
      header = request.headers['Authorization'];
      return reply(200, {'data': user});
    }, FakeStore('abc'));
    await session.restore();
    expect(header, 'Bearer abc');
    expect(session.value, isA<SignedIn>());
  });

  test('a rejected session signs out, but an outage does not', () async {
    final rejectedStore = FakeStore('old');
    final expired = sessionWith((_) async => rejected, rejectedStore);
    await expired.restore();
    expect(expired.value, isA<SignedOut>());
    expect(rejectedStore.token, isNull);

    final offlineStore = FakeStore('abc');
    final offline = sessionWith((_) async => throw http.ClientException('off'), offlineStore);
    await offline.restore();
    expect(offline.value, isA<SessionFailed>());
    expect(offlineStore.token, 'abc');
  });

  test('signs out on this phone even when the server cannot be reached', () async {
    final store = FakeStore('abc');
    final session = sessionWith((_) async => throw http.ClientException('off'), store);
    await session.signOut();
    expect(session.value, isA<SignedOut>());
    expect(store.token, isNull);
  });

  test('turns every kind of bad reply into a readable error', () async {
    Future<void> check(http.Response response, String code) async {
      final session = sessionWith((_) async => response, FakeStore());
      await expectLater(session.request('GET', '/x'), failsWith(code));
    }

    await check(http.Response('<html>', 502), 'UNEXPECTED');
    await check(http.Response('', 200), 'UNEXPECTED');
    await check(rejected, 'UNAUTHENTICATED');
  });

  testWidgets('shows a message when Google sign-in is cancelled, then works', (tester) async {
    final google = FakeGoogle()..cancels = true;
    final session = sessionWith(
      (request) async => reply(200, {
        'data': request.method == 'POST'
            ? {'token': 'abc', 'user': user}
            : {
                'localDate': '2027-01-04',
                'today': '2027-01-04',
                'pillars': <Object>[],
                'tasks': {'due': <Object>[], 'overdue': <Object>[], 'completed': 0},
              },
      }),
      FakeStore(),
      google: google,
    );
    await session.restore();
    await tester.pumpWidget(LifeverseApp(session: session));
    await tester.tap(find.text('Sign in with Google'));
    await tester.pumpAndSettle();
    expect(find.text('Did not finish.'), findsOneWidget);

    google.cancels = false;
    await tester.tap(find.text('Sign in with Google'));
    await tester.pumpAndSettle();
    expect(find.text('Monday, January 4, 2027'), findsOneWidget);

    // Losing the session closes open pages too.
    await tester.tap(find.byTooltip('Profile'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign out'));
    await tester.pumpAndSettle();
    expect(find.text('Sign in with Google'), findsOneWidget);
  });
}
