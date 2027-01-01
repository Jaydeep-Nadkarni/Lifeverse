package com.lifeverse.lifeverse

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/** What the Reels screen can ask for. Nothing else in the app can change these choices. */
class ReelsChannel(private val activity: Activity) : MethodChannel.MethodCallHandler {
    private val log = ReelsLog.of(activity)

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "status" -> Unit
            "agree" -> log.agreed = true
            "turnOff" -> {
                log.agreed = false
                ReelsService.turnOff()
            }
            "setLimit" ->
                log.setLimit(ReelsChoice(call.argument("on")!!, call.argument("perDay")!!))
            "setCounter" -> log.counter.set(call.arguments()!!)
            "setBought" -> log.setBought(call.argument("localDate")!!, call.argument("reels")!!)
            "deleteHistory" -> log.deleteHistory()
            "openAccessibilitySettings" ->
                activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            "openAppInfo" -> activity.startActivity(
                Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", activity.packageName, null),
                ),
            )
            else -> return result.notImplemented()
        }
        result.success(
            log.describe() + mapOf(
                "running" to ReelsService.isOn(activity),
                // Since Android 13, apps that did not come from a store need one more step.
                "mayBeRestricted" to (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU),
            ),
        )
    }
}
