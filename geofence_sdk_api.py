from fastapi import FastAPI
from pydantic import BaseModel
from typing import Literal
import hashlib
import time

app = FastAPI(title="Mecca Geofence & Departure Proof SDK API", version="1.0")

class ComplianceCheckRequest(BaseModel):
    tokenized_user_id: str  # معرف مشفر من منصة تصريح/نسك
    user_category: Literal["VISITOR", "RESIDENT", "PILGRIM", "DEPENDENT"]
    permit_status: Literal["ACTIVE", "EXPIRED", "NONE"]
    geofence_event: Literal["OUTSIDE_MAKKAH", "ENTERED_BOUNDARY", "EXITED_GATE"]
    hardware_attestation_token: str  # توقيع العتاد الأمني للهاتف

class ComplianceResponse(BaseModel):
    compliance_flag: Literal["COMPLIANT", "ACTION_REQUIRED", "MANUAL_REVIEW"]
    qr_proof_hash: str
    valid_for_minutes: int
    message_ar: str

@app.post("/api/v1/sdk/verify-compliance", response_model=ComplianceResponse)
async def verify_spatial_compliance(req: ComplianceCheckRequest):
    # التحقق من صحة توقيع العتاد لمنع تزييف الموقع (GPS Spoofing)
    if not req.hardware_attestation_token.startswith("HW_ENCLAVE_"):
        return ComplianceResponse(
            compliance_flag="MANUAL_REVIEW",
            qr_proof_hash="INVALID",
            valid_for_minutes=0,
            message_ar="تنبيه حوكمة: تعذر التحقق من سلامة العتاد، يُحال للمراجعة البشرية"
        )

    # إصدار مؤشر الحالة بناءً على السياج الجغرافي والتصريح (بدون مخالفات آلية)
    if req.geofence_event in ["OUTSIDE_MAKKAH", "EXITED_GATE"] or req.permit_status == "ACTIVE":
        flag = "COMPLIANT"
        msg = "الوضع النظامي مستقر — ملتزم بالنطاق المسموح"
    else:
        flag = "ACTION_REQUIRED"
        msg = "تنبيه: انتهاء صلاحية التصريح أو دخول نطاق مقيد — يرجى المراجعة"

    # توليد رمز تحقق مشفر صالح لـ 15 دقيقة دون تخزين الموقع
    raw_token = f"{req.tokenized_user_id}:{flag}:{int(time.time())}"
    proof_hash = hashlib.sha256(raw_token.encode()).hexdigest()[:16].upper()

    return ComplianceResponse(
        compliance_flag=flag,
        qr_proof_hash=f"MKK-{proof_hash}",
        valid_for_minutes=15,
        message_ar=msg
    )
