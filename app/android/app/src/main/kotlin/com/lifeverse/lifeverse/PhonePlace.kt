package com.lifeverse.lifeverse

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat

/** Roughly where the phone is, for the weather. Only while the app is open and when it is asked. */
class PhonePlace(private val context: Context) {
    private val manager = context.getSystemService(LocationManager::class.java)

    val isAllowed
        get() = context.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    fun find(answer: (Map<String, Any>) -> Unit) {
        if (!isAllowed) return answer(mapOf("status" to "denied"))
        if (!LocationManagerCompat.isLocationEnabled(manager)) return answer(mapOf("status" to "off"))
        val providers = PROVIDERS.filter { it in manager.allProviders && manager.isProviderEnabled(it) }
        if (providers.isEmpty()) return answer(mapOf("status" to "unknown"))

        // All at once, because some phones have only one that works. The first answer counts, and
        // each gives up by itself after half a minute.
        val others = CancellationSignal()
        var waiting = providers.size
        for (provider in providers) {
            LocationManagerCompat.getCurrentLocation(
                manager,
                provider,
                others,
                ContextCompat.getMainExecutor(context),
            ) { found ->
                waiting -= 1
                if (others.isCanceled || (found == null && waiting > 0)) return@getCurrentLocation
                others.cancel()
                answer(
                    if (found == null) mapOf("status" to "unknown")
                    else mapOf(
                        "status" to "found",
                        "latitude" to found.latitude,
                        "longitude" to found.longitude,
                    ),
                )
            }
        }
    }

    companion object {
        const val PERMISSION = Manifest.permission.ACCESS_COARSE_LOCATION

        // Before Android 12, satellites need the permission for the exact place, which is not asked for.
        private val PROVIDERS =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                listOf(
                    LocationManager.FUSED_PROVIDER,
                    LocationManager.NETWORK_PROVIDER,
                    LocationManager.GPS_PROVIDER,
                )
            } else {
                listOf(LocationManager.NETWORK_PROVIDER)
            }
    }
}
