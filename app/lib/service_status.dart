import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

enum ServiceStatus { ready, notReady, unreachable, notConfigured }

Future<ServiceStatus> fetchServiceStatus(http.Client client, String apiUrl) async {
  final base = Uri.tryParse(apiUrl);
  if (base == null || !(base.isScheme('http') || base.isScheme('https'))) {
    return ServiceStatus.notConfigured;
  }

  try {
    final response = await client
        .get(base.replace(path: '/api/v1/ready'))
        .timeout(const Duration(seconds: 10));
    return switch (jsonDecode(response.body)) {
      {'data': {'status': 'ready'}} => ServiceStatus.ready,
      {'data': {'status': 'not_ready'}} => ServiceStatus.notReady,
      _ => ServiceStatus.unreachable,
    };
  } on Exception {
    return ServiceStatus.unreachable;
  }
}
