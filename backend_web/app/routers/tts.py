from __future__ import annotations

import asyncio
import hashlib
from pathlib import Path

import edge_tts
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

router = APIRouter()

CACHE_DIR = Path(__file__).resolve().parents[2] / ".cache" / "tts"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_VOICES = {
    "zh-CN-YunxiNeural": "云希 · 沉稳播音男声（推荐）",
    "zh-CN-XiaoxiaoNeural": "晓晓 · 端庄播音女声",
    "zh-CN-YunjianNeural": "云健 · 新闻专题男声",
}


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200, description="需要朗读的中文文本")
    voice: str = Field(default="zh-CN-YunxiNeural", description="普通话音色 ID")
    rate: str = Field(default="+0%", description="语速，例如 +0% / +10% / -5%")


@router.get("/voices")
def list_voices():
    return {
        "voices": [
            {"id": vid, "label": label}
            for vid, label in ALLOWED_VOICES.items()
        ]
    }


@router.post("/speak")
async def speak_mandarin(req: SpeakRequest):
    clean_text = " ".join(req.text.strip().split())
    if not clean_text:
        raise HTTPException(status_code=400, detail="朗读内容不能为空")

    voice = req.voice if req.voice in ALLOWED_VOICES else "zh-CN-YunxiNeural"
    rate = req.rate if req.rate in ("-10%", "-5%", "+0%", "+5%", "+10%", "+15%") else "+0%"

    cache_key = hashlib.sha256(f"{voice}|{rate}|{clean_text}".encode("utf-8")).hexdigest()[:24]
    cache_file = CACHE_DIR / f"{cache_key}.mp3"

    if cache_file.exists() and cache_file.stat().st_size > 0:
        return Response(
            content=cache_file.read_bytes(),
            media_type="audio/mpeg",
            headers={"X-Guifa-TTS-Cache": "hit"},
        )

    try:
        communicate = edge_tts.Communicate(clean_text, voice=voice, rate=rate)
        audio_chunks: list[bytes] = []

        async def _collect():
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio":
                    audio_chunks.append(chunk["data"])

        await asyncio.wait_for(_collect(), timeout=14.0)
        audio_bytes = b"".join(audio_chunks)
        if not audio_bytes:
            raise RuntimeError("语音服务返回空音频流")

        cache_file.write_bytes(audio_bytes)
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={"X-Guifa-TTS-Cache": "miss"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "fallback": "browser_speech",
                "message": f"在线播音语音暂时不可用，已提示前端切换浏览器本地普通话朗读：{exc}",
            },
        )
