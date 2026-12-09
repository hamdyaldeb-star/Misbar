from fastapi import FastAPI
from pydantic import BaseModel
from typing import Literal
import time

app = FastAPI(title="Tadaffuq AI - Wasl Integration API", version="1.0")

# نموذج البيانات المستقبلة من بث منصة وصل (مجهول الهوية - PDPL Compliant)
class BusTelemetry(BaseModel):
    bus_anonymous_id: str
    corridor_id: str
    lat: float
    lon: float
    speed_kmh: float
    distance_to_checkpoint_km: float
    permit_valid: bool
    front_bus_headway_sec: int

# نموذج القرار اللحظي الصادر لغرفة العمليات وقائد الحافلة
class DispatchDecision(BaseModel):
    bus_id: str
    geofence_zone: str
    clearance_lane: Literal["FAST_TRACK", "INSPECTION_REQUIRED", "MONITORING"]
    driver_instruction: str
    latency_ms: float

@app.post("/api/v1/wasl/stream", response_model=DispatchDecision)
async def process_bus_telemetry(data: BusTelemetry):
    start_time = time.time()
    
    # 1. تطبيق السياج الجغرافي الديناميكي (Geofence Filter)
    if data.distance_to_checkpoint_km > 5.0:
        return DispatchDecision(
            bus_id=data.bus_anonymous_id,
            geofence_zone="OUTSIDE_5KM",
            clearance_lane="MONITORING",
            driver_instruction="استمر في المسار الطبيعي",
            latency_ms=round((time.time() - start_time) * 1000, 2)
        )

    # 2. منطق التخليص الرقمي المسبق قبل نقطة الفرز بـ 2 كم
    if data.distance_to_checkpoint_km <= 2.0:
        if not data.permit_valid:
            lane = "INSPECTION_REQUIRED"
            instruction = "تنبيه: التوجه لمسار الفرز والتدقيق الميداني"
        else:
            lane = "FAST_TRACK"
            instruction = "التخليص السريع مفعّل — اعبر دون توقف"
    else:
        # 3. منطق التحكم بالفواصل الزمنية بين 2 كم و 5 كم لمنع التكتل
        lane = "MONITORING"
        if data.front_bus_headway_sec < 120:
            instruction = "خفف السرعة بمقدار 10 كم/س لتوسيع الفاصل الزمني"
        else:
            instruction = f"حافظ على السرعة الحالية ({data.speed_kmh} كم/س) — الفاصل مثالي"

    latency = round((time.time() - start_time) * 1000, 2)
    
    return DispatchDecision(
        bus_id=data.bus_anonymous_id,
        geofence_zone="ACTIVE_CORRIDOR_ZONE",
        clearance_lane=lane,
        driver_instruction=instruction,
        latency_ms=latency
    )
