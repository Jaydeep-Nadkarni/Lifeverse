import 'package:flutter/material.dart';

import '../api.dart';

typedef RunAction = Future<void> Function(Future<void> Function() action);

/// Runs one action at a time, says whether it is busy, and shows a message when it fails.
class ActionBuilder extends StatefulWidget {
  const ActionBuilder({super.key, required this.builder});

  final Widget Function(BuildContext context, bool busy, RunAction run) builder;

  @override
  State<ActionBuilder> createState() => _ActionBuilderState();
}

class _ActionBuilderState extends State<ActionBuilder> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _busy = true);
    try {
      await action();
    } on ApiException catch (error) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(error.message)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, _busy, _run);
}
