import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import 'web_bridge.dart';

/// The website, from inside the app or from a downloaded folder. `WebPage.kt` shows it.
class WebPage extends StatefulWidget {
  const WebPage({super.key, required this.bridge});

  final WebBridge bridge;

  @override
  State<WebPage> createState() => _WebPageState();
}

class _WebPageState extends State<WebPage> {
  static const _viewType = 'lifeverse/web_page';
  late final AppLifecycleListener _lifecycle;
  late final Future<String?> _folder;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: widget.bridge.resume);
    _folder = widget.bridge.openScreens();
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
        body: FutureBuilder(
          future: _folder,
          builder: (context, folder) =>
              defaultTargetPlatform == TargetPlatform.android &&
                  folder.connectionState == ConnectionState.done
              ? _page(folder.data)
              : const SizedBox.shrink(),
        ),
      ),
    );
  }

  // The phone draws the page itself instead of copying it, which keeps 3D and typing smooth.
  Widget _page(String? folder) => PlatformViewLink(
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
            creationParams: folder,
            creationParamsCodec: const StandardMessageCodec(),
            onFocus: () => params.onFocusChanged(true),
          )
          ..addOnPlatformViewCreatedListener(params.onPlatformViewCreated)
          ..create(),
  );
}
