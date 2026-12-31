import 'dart:async';

import 'package:flutter/material.dart';

import '../shared/action_builder.dart';
import 'focus_session.dart';

class ActiveSession extends StatefulWidget {
  const ActiveSession({
    super.key,
    required this.session,
    required this.onStop,
    required this.onFinished,
  });

  final FocusSession session;
  final Future<void> Function() onStop;

  /// Called once, when the time reaches zero.
  final VoidCallback onFinished;

  @override
  State<ActiveSession> createState() => _ActiveSessionState();
}

class _ActiveSessionState extends State<ActiveSession> {
  // Counts from the server's remaining time, so a wrong clock on this phone does not matter.
  late final DateTime _endsAt = DateTime.now().add(widget.session.remaining);
  late Duration _left = widget.session.remaining;
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(milliseconds: 250), (_) => _tick());
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  void _tick() {
    final left = _endsAt.difference(DateTime.now());
    setState(() => _left = left.isNegative ? Duration.zero : left);
    if (_left == Duration.zero) {
      _timer.cancel();
      widget.onFinished();
    }
  }

  @override
  Widget build(BuildContext context) {
    final seconds = (_left.inMilliseconds / 1000).ceil();
    final theme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          spacing: 16,
          children: [
            Text(widget.session.pillar.label, style: theme.titleMedium),
            Text(
              '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}',
              style: theme.displayLarge?.copyWith(
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
            const Text(
              'You can leave the app. The timer keeps running, and stopping early still counts.',
              textAlign: TextAlign.center,
            ),
            ActionBuilder(
              builder: (context, busy, run) => OutlinedButton(
                onPressed: busy || _left == Duration.zero ? null : () => run(widget.onStop),
                child: Text(busy ? 'Stopping…' : 'Stop'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
