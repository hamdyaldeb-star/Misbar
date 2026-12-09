package sa.tuwaiq.misbar.sdk

import android.annotation.SuppressLint
import android.content.Context
import android.app.PendingIntent
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices

class MakkaGeofenceManager(private val context: Context) {
    private val geofencingClient = LocationServices.getGeofencingClient(context)

    @SuppressLint("MissingPermission")
    fun registerMakkahGeofence(pendingIntent: PendingIntent) {
        val makkahGeofence = Geofence.Builder()
            .setRequestId("MAKKAH_RESTRICTED_ZONE")
            .setCircularRegion(21.4225, 39.8262, 25000f)
            .setExpirationDuration(Geofence.NEVER_EXPIRE)
            .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER or Geofence.GEOFENCE_TRANSITION_EXIT)
            .build()

        val request = GeofencingRequest.Builder()
            .setInitialTrigger(GeofencingRequest.INITIAL_TRIGGER_ENTER)
            .addGeofence(makkahGeofence)
            .build()

        geofencingClient.addGeofences(request, pendingIntent)
    }
}
