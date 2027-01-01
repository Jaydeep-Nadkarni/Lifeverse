import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'web/web_bridge.dart';
import 'web/web_page.dart';

class LifeverseApp extends StatelessWidget {
  const LifeverseApp({super.key, required this.bridge});

  final WebBridge bridge;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LIFEVERSE',
      theme: ThemeData(brightness: Brightness.dark),
      home: AnnotatedRegion(
        // The page is dark up to the edges of the screen.
        value: SystemUiOverlayStyle.light.copyWith(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: Colors.transparent,
          systemNavigationBarIconBrightness: Brightness.light,
          systemNavigationBarContrastEnforced: false,
        ),
        child: WebPage(bridge: bridge),
      ),
    );
  }
}
