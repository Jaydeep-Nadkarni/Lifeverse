import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'config.dart';
import 'status_screen.dart';

void main() {
  runApp(LifeverseApp(client: http.Client()));
}

class LifeverseApp extends StatelessWidget {
  const LifeverseApp({super.key, required this.client});

  final http.Client client;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LIFEVERSE',
      theme: ThemeData(colorSchemeSeed: Colors.teal),
      home: StatusScreen(client: client, apiUrl: apiUrl),
    );
  }
}
