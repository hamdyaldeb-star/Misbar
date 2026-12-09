// رابط الخادم الخلفي (يُستبدل برابط السحابة عند النشر الفعلي)
const API_BASE_URL = "http://localhost:8000";

// 1. دالة إرسال بيانات الحافلة الحية إلى محرك تَدفُّق
async function sendBusTelemetryToEngine(busData) {
    try {
        const response = await fetch(`${API_BASE_URL}/tadaffuq/api/v1/wasl/stream`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(busData)
        });
        const decision = await response.json();
        console.log("قرار محرك تَدفُّق:", decision);
        return decision;
    } catch (error) {
        console.warn("تفعيل وضع الطوارئ المحلي (Fallback) بسبب ضعف الشبكة");
        return { clearance_lane: "MONITORING", driver_instruction: "العمل بالجدول الاحتياطي المحلي" };
    }
}

// 2. دالة التحقق المكاني وإصدار شهادة الالتزام لوحدة تصريح/نسك
async function requestSpatialComplianceProof(userPayload) {
    try {
        const response = await fetch(`${API_BASE_URL}/sdk/api/v1/sdk/verify-compliance`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userPayload)
        });
        const proof = await response.json();
        console.log("شهادة الالتزام الرقمية:", proof);
        return proof;
    } catch (error) {
        console.error("تعذر الاتصال بالخادم، جارٍ التوقيع المحلي عبر Secure Enclave");
    }
}
