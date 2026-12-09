import CoreLocation
import LocalAuthentication

class MakkaGeofenceManager: NSObject, CLLocationManagerDelegate {
    private let locationManager = CLLocationManager()
    // إحداثيات مركز مكة المكرمة ونصف قطر النطاق (25 كم)
    private let makkahCenter = CLLocationCoordinate2D(latitude: 21.4225, longitude: 39.8262)
    private let geofenceRadius: CLLocationDistance = 25000.0

    override init() {
        super.init()
        locationManager.delegate = self
        locationManager.requestAlwaysAuthorization()
    }

    func startMonitoringMakkahBoundary() {
        guard CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self) else { return }
        let region = CLCircularRegion(center: makkahCenter, radius: geofenceRadius, identifier: "MAKKAH_RESTRICTED_ZONE")
        region.notifyOnEntry = true
        region.notifyOnExit = true
        locationManager.startMonitoring(for: region)
    }

    // يعمل فقط عند عبور السياج الجغرافي (بدون تتبع مستمر للحركة)
    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        triggerBiometricLivenessCheck(event: "ENTERED_BOUNDARY")
    }

    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
        sendEventToBackend(event: "EXITED_GATE")
    }

    private func triggerBiometricLivenessCheck(event: String) {
        let context = LAContext()
        context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: "التحقق الحيوي للالتزام المكاني") { success, _ in
            if success { self.sendEventToBackend(event: event) }
        }
    }

    private func sendEventToBackend(event: String) {
        // إرسال حدث العبور المشفر فقط إلى خادم API
    }
}
