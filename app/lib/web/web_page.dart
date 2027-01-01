import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import 'web_bridge.dart';

/// The website, which is packed inside the app. `WebPage.kt` shows it.
class WebPage extends StatefulWidget {
  const WebPage({super.key, required this.bridge});

  final WebBridge bridge;

  @override
  State<WebPage> createState() => _WebPageState();
}

class _WebPageState extends State<WebPage> {
  static const _viewType = 'lifeverse/web_page';
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: widget.bridge.resume);
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final MediaQueryData(:viewPadding, :viewInsets) = MediaQuery.of(context);
    final keyboard = viewInsets.bottom > 0;
    widget.bridge.setSpace(
      top: viewPadding.top,
      bottom: keyboard ? 0 : viewPadding.bottom,
      keyboard: keyboard,
    );
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) widget.bridge.goBack();
      },
      // Above the keyboard, so that the field being typed in stays visible.
      child: Scaffold(
        backgroundColor: const Color(0xFF152357),
        body: defaultTargetPlatform == TargetPlatform.android ? _page() : const SizedBox.shrink(),
      ),
    );
  }

  // The phone draws the page itself instead of copying it, which keeps 3D and typing smooth.
  Widget _page() => PlatformViewLink(
    viewType: _viewType,
    surfaceFactory: (context, controller) => AndroidViewSurface(
      controller: controller as AndroidViewController,
      gestureRecognizers: {Factory<OneSequenceGestureRecognizer>(EagerGestureRecognizer.new)},
      hitTestBehavior: PlatformViewHitTestBehavior.opaque,
    ),
    onCreatePlatformView: (params) =>
        PlatformViewsService.initExpensiveAndroidView(
            id: params.id,
            viewType: _viewType,
            layoutDirection: TextDirection.ltr,
            onFocus: () => params.onFocusChanged(true),
          )
          ..addOnPlatformViewCreatedListener(params.onPlatformViewCreated)
          ..create(),
  );
}
