import 'package:flutter/material.dart';

import '../api.dart';

typedef Reload = Future<void> Function();

/// Loads data and shows it, with loading and failed states. Pulling down refreshes it, and so does
/// returning to the app. `builder` must return something scrollable.
class Loader<T extends Object> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder});

  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Reload reload) builder;

  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T extends Object> extends State<Loader<T>> {
  late final AppLifecycleListener _lifecycle;
  T? _data;
  String? _error;
  int _latest = 0;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: () => _load(keepOnFailure: true));
    _load();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _load({bool keepOnFailure = false}) async {
    final attempt = ++_latest;
    try {
      final data = await widget.load();
      if (!mounted || attempt != _latest) return;
      setState(() {
        _data = data;
        _error = null;
      });
    } on ApiException catch (error) {
      if (!mounted || attempt != _latest || (keepOnFailure && _data != null)) return;
      setState(() => _error = error.message);
    }
  }

  void _retry() {
    setState(() {
      _data = null;
      _error = null;
    });
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final data = _data;
    if (_error case final error?) return LoadFailed(message: error, onRetry: _retry);
    if (data == null) {
      return const Center(child: CircularProgressIndicator(semanticsLabel: 'Loading'));
    }
    return RefreshIndicator(onRefresh: _load, child: widget.builder(context, data, _load));
  }
}

class LoadFailed extends StatelessWidget {
  const LoadFailed({super.key, required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: 16,
          children: [
            Text(message, textAlign: TextAlign.center),
            OutlinedButton(onPressed: onRetry, child: const Text('Try again')),
          ],
        ),
      ),
    );
  }
}
