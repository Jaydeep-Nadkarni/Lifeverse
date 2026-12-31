import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/loader.dart';
import '../shared/options.dart';
import '../shared/section_title.dart';
import 'active_session.dart';
import 'alert_switch.dart';
import 'focus_alert.dart';
import 'focus_session.dart';
import 'start_form.dart';

class FocusScreen extends StatefulWidget {
  const FocusScreen({super.key, required this.request, this.alert = const FocusAlert()});

  final ApiRequest request;
  final FocusAlert alert;

  @override
  State<FocusScreen> createState() => _FocusScreenState();
}

class _FocusScreenState extends State<FocusScreen> {
  /// The session that ended while this screen was open, so its result can be shown.
  String? _finishedId;

  static FocusSession? _activeIn(Json data) =>
      data['active'] == null ? null : FocusSession.fromJson(data['active']);

  Future<Json> _load() async {
    final Json data = await widget.request('GET', '/focus');
    unawaited(widget.alert.follow(_activeIn(data)));
    return data;
  }

  @override
  Widget build(BuildContext context) {
    return Loader(
      load: _load,
      builder: (context, data, reload) {
        final active = _activeIn(data);
        final recent = [for (final session in data['recent']) FocusSession.fromJson(session)];
        final finished = recent.where((session) => session.id == _finishedId).firstOrNull;
        final int minutesToday = data['minutesToday'];

        return ListView(
          padding: const EdgeInsets.all(16),
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            Text('${plural(minutesToday, 'minute')} today', textAlign: TextAlign.center),
            if (active == null && finished != null)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Semantics(liveRegion: true, child: Text(finished.describeResult())),
                ),
              ),
            if (minutesToday >= data['rewardLimitMinutes'])
              const Text(
                'You have reached today’s limit for coins and XP. Time to rest. '
                'More focus is still counted.',
              ),
            const SizedBox(height: 16),
            if (active != null)
              ActiveSession(
                key: ValueKey((active.id, active.remaining)),
                session: active,
                onStop: () async {
                  await widget.request('POST', '/focus/sessions/${active.id}/finish');
                  unawaited(widget.alert.cancel());
                  _finishedId = active.id;
                  await reload();
                },
                onFinished: () {
                  // Do not wait for the server or a late alarm.
                  unawaited(widget.alert.follow(null));
                  _finishedId = active.id;
                  reload();
                },
              )
            else
              StartForm(
                onStart: (pillar, minutes) async {
                  final body = {'pillar': pillar.name, 'plannedMinutes': minutes};
                  await widget.request('POST', '/focus/sessions', body);
                  _finishedId = null;
                  await reload();
                },
              ),
            const SizedBox(height: 8),
            AlertSwitch(alert: widget.alert),
            const SectionTitle('Recent sessions'),
            if (recent.isEmpty) const Text('No sessions yet.'),
            for (final session in recent)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text('${session.pillar.label} · ${session.minutes} min'),
                trailing: Text('${plural(session.coins, 'coin')} · ${session.xp} XP'),
              ),
          ],
        );
      },
    );
  }
}
