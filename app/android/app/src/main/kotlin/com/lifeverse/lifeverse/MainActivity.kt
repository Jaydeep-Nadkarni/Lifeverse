package com.lifeverse.lifeverse

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.IOException
import java.util.TimeZone

private const val NOTIFICATION_REQUEST = 1
private const val CAMERA_REQUEST = 2
private const val FILE_REQUEST = 3
private const val PICTURE_REQUEST = 4
private const val PLACE_REQUEST = 5

class MainActivity : FlutterActivity() {
    private val focusAlert by lazy { FocusAlert(applicationContext) }
    private val reminders by lazy { Reminders(applicationContext) }
    private val wakeTime by lazy { WakeTime(this) }
    private val phonePlace by lazy { PhonePlace(applicationContext) }

    // The call that made the system ask, and what to answer it with.
    private var waitingForPermission: Pair<MethodChannel.Result, () -> Any>? = null
    private var waitingForPlace: MethodChannel.Result? = null
    private var waitingForCamera: PermissionRequest? = null
    private var waitingForPicture: ValueCallback<Array<Uri>>? = null
    private var fileToSave: Pair<String, MethodChannel.Result>? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        MethodChannel(messenger, "lifeverse/device").setMethodCallHandler { call, result ->
            when (call.method) {
                "timezone" -> result.success(TimeZone.getDefault().id)
                "openedPath" -> result.success(OpenApp.takePath(intent))
                "packedScreens" -> result.success(packedScreens(this))
                "wake" -> result.success(wakeTime.answer(call.arguments as String))
                "location" -> findPlace(ask = call.arguments as Boolean, result)
                else -> result.notImplemented()
            }
        }
        MethodChannel(messenger, "lifeverse/focus_alert").setMethodCallHandler(::onFocusAlertCall)
        MethodChannel(messenger, "lifeverse/reminders").setMethodCallHandler(::onRemindersCall)
        flutterEngine.platformViewsController.registry
            .registerViewFactory("lifeverse/web_page", WebPageFactory(this, messenger))
        MethodChannel(messenger, "lifeverse/reels").setMethodCallHandler(ReelsChannel(this))
    }

    private fun onFocusAlertCall(call: MethodCall, result: MethodChannel.Result) {
        fun run(action: () -> Unit) {
            action()
            result.success(null)
        }
        when (call.method) {
            "status" -> result.success(focusAlert.status())
            "turnOn" -> {
                focusAlert.enabled = true
                askForNotifications(result, focusAlert::status)
            }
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
            else -> result.notImplemented()
        }
    }

    private fun onRemindersCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "status" -> result.success(reminders.status())
            "set" -> {
                val kind = ReminderKind.entries.first { it.key == call.argument<String>("kind") }
                val on = call.argument<Boolean>("on")!!
                reminders.set(kind, on, call.argument("minutes"))
                if (on) askForNotifications(result, reminders::status)
                else result.success(reminders.status())
            }
            "followTasks" -> {
                reminders.followTasks(call.arguments()!!)
                result.success(null)
            }
            "followDay" -> {
                reminders.followDay(
                    call.argument("day")!!,
                    call.argument("wakeMinutes"),
                    isUp = call.argument("isUp")!!,
                    isDone = call.argument("isDone")!!,
                )
                result.success(null)
            }
            "clear" -> {
                reminders.clear()
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    /** Answers with the status once the user has decided. */
    private fun askForNotifications(result: MethodChannel.Result, status: () -> Any) {
        val permission = Manifest.permission.POST_NOTIFICATIONS
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
        ) {
            result.success(status())
            return
        }
        answerPermission()
        waitingForPermission = result to status
        requestPermissions(arrayOf(permission), NOTIFICATION_REQUEST)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == CAMERA_REQUEST) {
            val isAllowed = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
            waitingForCamera?.let { if (isAllowed) grantCamera(it) else it.deny() }
            waitingForCamera = null
        }
        if (requestCode == NOTIFICATION_REQUEST) answerPermission()
        if (requestCode == PLACE_REQUEST) {
            waitingForPlace?.let { phonePlace.find(it::success) }
            waitingForPlace = null
        }
    }

    private fun answerPermission() {
        waitingForPermission?.let { (result, status) -> result.success(status()) }
        waitingForPermission = null
    }

    /** Asks the user only when they pressed the button for it. */
    private fun findPlace(ask: Boolean, result: MethodChannel.Result) {
        if (!ask || phonePlace.isAllowed) return phonePlace.find(result::success)
        waitingForPlace?.success(mapOf("status" to "denied"))
        waitingForPlace = result
        requestPermissions(arrayOf(PhonePlace.PERMISSION), PLACE_REQUEST)
    }

    override fun onResume() {
        super.onResume()
        Reminders.isAppInFront = true
    }

    override fun onPause() {
        Reminders.isAppInFront = false
        super.onPause()
    }

    /** The page wants to count exercises. It gets the camera only, and only if the user says yes. */
    fun allowCamera(request: PermissionRequest, page: String) {
        val wantsCamera = PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources
        if (request.origin.toString() != page || !wantsCamera) return request.deny()
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            return grantCamera(request)
        }
        waitingForCamera?.deny()
        waitingForCamera = request
        requestPermissions(arrayOf(Manifest.permission.CAMERA), CAMERA_REQUEST)
    }

    private fun grantCamera(request: PermissionRequest) =
        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))

    /** The user chooses the place. Answers whether the file was saved. */
    fun saveFile(name: String, text: String, result: MethodChannel.Result) {
        fileToSave?.second?.success(false)
        fileToSave = text to result
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, name)
        try {
            startActivityForResult(intent, FILE_REQUEST)
        } catch (_: ActivityNotFoundException) {
            onFileChosen(null)
        }
    }

    /** The user picks a picture for the profile. The page gets that one file and no other. */
    fun choosePicture(callback: ValueCallback<Array<Uri>>) {
        waitingForPicture?.onReceiveValue(null)
        waitingForPicture = callback
        val intent = Intent(Intent.ACTION_GET_CONTENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/*")
        try {
            startActivityForResult(intent, PICTURE_REQUEST)
        } catch (_: ActivityNotFoundException) {
            onPictureChosen(null)
        }
    }

    private fun onPictureChosen(picture: Uri?) {
        // The page waits for an answer, also when nothing was chosen.
        waitingForPicture?.onReceiveValue(picture?.let { arrayOf(it) })
        waitingForPicture = null
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        val chosen = data?.data.takeIf { resultCode == Activity.RESULT_OK }
        if (requestCode == FILE_REQUEST) onFileChosen(chosen)
        if (requestCode == PICTURE_REQUEST) onPictureChosen(chosen)
    }

    private fun onFileChosen(place: Uri?) {
        val (text, result) = fileToSave ?: return
        fileToSave = null
        try {
            val file = place?.let { contentResolver.openOutputStream(it, "wt") }
            file?.use { it.write(text.toByteArray()) }
            result.success(file != null)
        } catch (_: IOException) {
            result.error("STORAGE", "The file could not be saved.", null)
        }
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
}
