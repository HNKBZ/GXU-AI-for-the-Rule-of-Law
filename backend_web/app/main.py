from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import legal_tools, tts, watermark

app = FastAPI(
    title="桂法智鉴 · 智慧法治实践平台后端",
    version="2.0.0",
    description="广西大学人工智能专业《法治建设与 AI 治理规范》实践平台独立后端（国标 AIGC 水印闭环、普通话 TTS、民权文书与学术红绿灯）",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "Content-Disposition",
        "X-Guifa-Produce-Id",
        "X-Guifa-Sha256",
        "X-Guifa-Signed-At",
        "X-Guifa-Entity",
        "X-Guifa-Model",
    ],
)

app.include_router(watermark.router, prefix="/api/v1/watermark", tags=["国标 AIGC 水印闭环"])
app.include_router(tts.router, prefix="/api/v1/tts", tags=["普通话语音导读"])
app.include_router(legal_tools.router, prefix="/api/v1/tools", tags=["数字民权工具箱"])


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "service": "guifa-zhijian-backend-web",
        "version": "2.0.0",
        "modules": {
            "watermark": True,
            "tts": True,
            "complaint_doc": True,
            "academic_check": True,
        },
    }
