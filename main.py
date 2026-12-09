from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import tadaffuq_backend
import geofence_sdk_api

app = FastAPI(title="Misbar Tuwaiq Enterprise API Gateway")

# السماح لواجهات GitHub Pages بالاتصال بالخادم
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://github.io", "*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/tadaffuq", tadaffuq_backend.app)
app.mount("/sdk", geofence_sdk_api.app)

@app.get("/")
def health_check():
    return {"status": "online", "system": "Misbar Tuwaiq AI & Geofence Engine"}
