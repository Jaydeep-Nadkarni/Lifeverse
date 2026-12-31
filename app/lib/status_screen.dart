import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'service_status.dart';

class StatusScreen extends StatefulWidget {
  const StatusScreen({super.key, required this.client, required this.apiUrl});

  final http.Client client;
  final String apiUrl;

  @override
  State<StatusScreen> createState() => _StatusScreenState();
}

class _StatusScreenState extends State<StatusScreen> {
  ServiceStatus? _status;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final status = await fetchServiceStatus(widget.client, widget.apiUrl);
    if (mounted) setState(() => _status = status);
  }

  void _retry() {
    setState(() => _status = null);
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final message = switch (_status) {
      null => 'Checking the server…',
      ServiceStatus.ready => 'Server and database are ready.',
      ServiceStatus.notReady => 'The server is running, but it cannot reach MongoDB.',
      ServiceStatus.unreachable => 'The server is not reachable.',
      ServiceStatus.notConfigured => 'This build has no valid API_URL.',
    };

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('LIFEVERSE', style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 8),
              const Text('The foundation is running. Sign-in, habits and tasks come next.'),
              const SizedBox(height: 24),
              Semantics(liveRegion: true, child: Text(message)),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: _status == null ? null : _retry,
                child: const Text('Check again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
