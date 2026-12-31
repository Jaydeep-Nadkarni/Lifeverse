import 'package:flutter/material.dart';

import 'focus_alert.dart';

class AlertSwitch extends StatefulWidget {
  const AlertSwitch({super.key, required this.alert});

  final FocusAlert alert;

  @override
  State<AlertSwitch> createState() => _AlertSwitchState();
}

class _AlertSwitchState extends State<AlertSwitch> {
  late final AppLifecycleListener _lifecycle;
  AlertStatus? _status;

  @override
  void initState() {
    super.initState();
    // The user may come back from the phone's settings.
    _lifecycle = AppLifecycleListener(onResume: () => _show(widget.alert.status()));
    _show(widget.alert.status());
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _show(Future<AlertStatus?> change) async {
    final status = await change;
    if (mounted) setState(() => _status = status);
  }

  @override
  Widget build(BuildContext context) {
    final status = _status;
    if (status == null) return const SizedBox.shrink();
    final (:enabled, :allowed, :exact) = status;
    final alert = widget.alert;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Alert me when time is up'),
          subtitle: Text(switch (status) {
            (enabled: true, allowed: false, exact: _) =>
              'Notifications are off for LIFEVERSE, so there is no alert.',
            (enabled: true, allowed: true, exact: false) =>
              'The alert may come late. Allow alarms and reminders to get it on time.',
            _ => 'Also with the screen off or the app closed.',
          }),
          value: enabled && allowed,
          onChanged: (on) => _show(on ? alert.turnOn() : alert.turnOff()),
        ),
        if (enabled && !allowed)
          TextButton(
            onPressed: alert.openNotificationSettings,
            child: const Text('Open notification settings'),
          )
        else if (enabled && !exact)
          TextButton(
            onPressed: alert.openExactAlarmSettings,
            child: const Text('Allow alarms and reminders'),
          ),
      ],
    );
  }
}
