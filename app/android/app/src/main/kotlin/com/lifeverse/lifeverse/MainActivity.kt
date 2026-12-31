package com.lifeverse.lifeverse

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.util.TimeZone

private const val NOTIFICATION_REQUEST = 1

class MainActivity : FlutterActivity() {
    private val focusAlert by lazy { FocusAlert(applicationContext) }
    private var waitingForPermission: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        MethodChannel(messenger, "lifeverse/device").setMethodCallHandler { call, result ->
            when (call.method) {
                "timezone" -> result.success(TimeZone.getDefault().id)
                else -> result.notImplemented()
            }
        }
        MethodChannel(messenger, "lifeverse/focus_alert").setMethodCallHandler(::onFocusAlertCall)
    }

    private fun onFocusAlertCall(call: MethodCall, result: MethodChannel.Result) {
        fun run(action: () -> Unit) {
            action()
            result.success(null)
        }
        when (call.method) {
            "status" -> result.success(focusAlert.status())
            "turnOn" -> turnOn(result)
            "turnOff" -> {
                focusAlert.enabled = false
                result.success(focusAlert.status())
            }
            "follow" -> run {
                val remainingMs = call.argument<Number>("remainingMs")!!.toLong()
                focusAlert.follow(call.argument("session")!!, remainingMs)
            }
            "settle" -> run { focusAlert.settle() }
            "cancel" -> run { focusAlert.cancel() }
            "openNotificationSettings" -> run { openNotificationSettings() }
            "openExactAlarmSettings" -> run { openExactAlarmSettings() }
            "wasOpened" -> result.success(wasOpenedFromAlert())
            else -> result.notImplemented()
        }
    }

    private fun turnOn(result: MethodChannel.Result) {
        focusAlert.enabled = true
        val permission = Manifest.permission.POST_NOTIFICATIONS
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
        ) {
            result.success(focusAlert.status())
            return
        }
        waitingForPermission?.success(focusAlert.status())
        waitingForPermission = result
        requestPermissions(arrayOf(permission), NOTIFICATION_REQUEST)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != NOTIFICATION_REQUEST) return
        waitingForPermission?.success(focusAlert.status())
        waitingForPermission = null
    }

    private fun openNotificationSettings() {
        val app = Uri.fromParts("package", packageName, null)
        startActivity(
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
            },
        )
    }

    private fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        val app = Uri.fromParts("package", packageName, null)
        startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
    }

    /** True once after the alert was tapped, but not when the app is reopened from recent apps. */
    private fun wasOpenedFromAlert(): Boolean {
        val opened = intent.getBooleanExtra(FocusAlert.OPENED, false) &&
            intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0
        intent.removeExtra(FocusAlert.OPENED)
        return opened
    }
}
