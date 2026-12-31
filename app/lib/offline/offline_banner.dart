import 'dart:async';

import 'package:flutter/material.dart';

import '../shared/options.dart';
import 'offline_sync.dart';

/// Says when saved data is shown or changes are waiting, and keeps trying to send them.
class OfflineBanner extends StatefulWidget {
  const OfflineBanner({super.key, required this.sync});

  final OfflineSync sync;

  @override
  State<OfflineBanner> createState() => _OfflineBannerState();
}

class _OfflineBannerState extends State<OfflineBanner> {
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    widget.sync.addListener(_showNotice);
    _timer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (widget.sync.waiting > 0) widget.sync.sync();
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    widget.sync.removeListener(_showNotice);
    super.dispose();
  }

  void _showNotice() {
    if (widget.sync.takeNotice() case final notice?) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(notice)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.sync,
      builder: (context, _) {
        final OfflineSync(:isOffline, :waiting, :sync) = widget.sync;
        // Without an outage, changes are on their way and need no message.
        if (!isOffline) return const SizedBox.shrink();
        final colors = Theme.of(context).colorScheme;
        return Material(
          color: colors.secondaryContainer,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Row(
              children: [
                Expanded(
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      waiting == 0
                          ? 'You are offline.'
                          : 'You are offline. ${plural(waiting, 'change')} saved on this phone.',
                    ),
                  ),
                ),
                if (waiting > 0)
                  TextButton(onPressed: sync, child: const Text('Send now'))
                else
                  const SizedBox(height: 48),
              ],
            ),
          ),
        );
      },
    );
  }
}
