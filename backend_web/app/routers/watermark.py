from __future__ import annotations

import hashlib
import hmac
import io
import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageDraw, ImageFont, ImageOps, PngImagePlugin

router = APIRouter()

BEIJING_TZ = timezone(timedelta(hours=8))
SIGNING_SECRET = os.environ.get("GUIFA_WATERMARK_SECRET", "GXU-GUIFA-ZHIJIAN-2026-AIGC-SIGN").encode("utf-8")
STANDARD_NAME = "《人工智能生成合成内容标识办法》（2025）"
EXIF_IMAGE_DESCRIPTION = 0x010E
EXIF_SOFTWARE = 0x0131
EXIF_ARTIST = 0x013B
EXIF_USER_COMMENT = 0x9286

SUPPORTED_OUTPUT_FORMATS = {"auto", "png", "jpeg", "webp"}

SCIENTIFIC_NOTICE = (
    "科学边界声明：本核验端对 PNG（iTXt/tEXt）、JPEG（EXIF/COM）、WebP（EXIF）中的国标隐式元数据及防篡改签名"
    "执行 100% 确定性工程解析（PNG 同步核验像素级 SHA-256 完整性）；若外部网图经社交平台二次压缩擦除元数据或本身无隐式标识，"
    "核验结果仅客观反映元数据缺失状态，绝不武断将真实照片误判为 AI 伪造。"
)


def _load_cn_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\STZHONGS.TTF",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _compute_meta_sig(payload: dict[str, Any]) -> str:
    canonical = json.dumps(
        {k: v for k, v in sorted(payload.items()) if k != "MetaSig"},
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")
    return hmac.new(SIGNING_SECRET, canonical, hashlib.sha256).hexdigest()[:32]


def _compute_pixel_sha256(img: Image.Image) -> str:
    rgba = img.convert("RGBA")
    return hashlib.sha256(rgba.tobytes()).hexdigest()


def _draw_explicit_badge(img: Image.Image, badge_text: str) -> Image.Image:
    base = img.convert("RGBA")
    w, h = base.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    font_size = max(14, min(30, int(min(w, h) * 0.034)))
    font = _load_cn_font(font_size)

    bbox = draw.textbbox((0, 0), badge_text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    pad_x = max(12, int(font_size * 0.72))
    pad_y = max(7, int(font_size * 0.42))
    margin = max(14, int(min(w, h) * 0.028))

    # 若文字宽于图片宽度则自动缩小字号
    if text_w + pad_x * 2 + margin * 2 > w and w > 120:
        scale = (w - margin * 2 - pad_x * 2) / max(1, text_w)
        font_size = max(11, int(font_size * scale))
        font = _load_cn_font(font_size)
        bbox = draw.textbbox((0, 0), badge_text, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]

    box_w = text_w + pad_x * 2
    box_h = text_h + pad_y * 2
    x1 = max(margin, w - margin - box_w)
    y1 = max(margin, h - margin - box_h)
    x2 = min(w - 4, x1 + box_w)
    y2 = min(h - 4, y1 + box_h)

    radius = max(6, int(box_h * 0.24))
    draw.rounded_rectangle(
        [x1, y1, x2, y2],
        radius=radius,
        fill=(18, 12, 14, 184),
        outline=(232, 194, 102, 230),
        width=max(1, int(font_size / 12)),
    )

    tx = x1 + pad_x - bbox[0]
    ty = y1 + pad_y - bbox[1]
    draw.text((tx, ty), badge_text, font=font, fill=(252, 232, 166, 255))

    return Image.alpha_composite(base, overlay)


def _resolve_target_format(requested: str, original_format: str | None) -> str:
    req = (requested or "auto").strip().lower()
    if req == "jpg":
        req = "jpeg"
    if req not in SUPPORTED_OUTPUT_FORMATS:
        raise HTTPException(status_code=400, detail=f"不支持的输出格式：{requested}，可选 auto/png/jpeg/webp")
    if req != "auto":
        return req
    orig = (original_format or "PNG").upper()
    if orig in ("JPEG", "JPG"):
        return "jpeg"
    if orig == "WEBP":
        return "webp"
    return "png"


def _sign_image_bytes(
    raw_bytes: bytes,
    model_name: str,
    entity_code: str,
    explicit_label: str,
    output_format: str = "auto",
) -> tuple[bytes, str, str, dict[str, Any]]:
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        original_format = img.format
        img = ImageOps.exif_transpose(img)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"无法解析图片文件，请上传 PNG/JPG/WebP/BMP/TIFF 等常见格式图片：{exc}")

    target_fmt = _resolve_target_format(output_format, original_format)
    signed_at = datetime.now(BEIJING_TZ).isoformat(timespec="seconds")
    produce_id = f"GXU-{datetime.now(BEIJING_TZ).strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

    clean_model = model_name.strip() or "DeepSeek / 合规多模态模型"
    clean_entity = entity_code.strip() or "GXU-AI-LAW-2026"
    badge_text = explicit_label.strip() or f"AI 生成合成 · {clean_entity}"

    stamped = _draw_explicit_badge(img, badge_text)
    pixel_sha256 = _compute_pixel_sha256(stamped)

    aigc_obj: dict[str, Any] = {
        "Label": "1",
        "ContentProducer": clean_entity,
        "ProduceID": produce_id,
        "ModelDeclaration": clean_model,
        "ExplicitLabel": badge_text,
        "Standard": STANDARD_NAME,
        "ContentPropagator": "桂法智鉴 · 广西大学 AI 法治合规平台",
        "SignedAt": signed_at,
        "ContainerFormat": target_fmt.upper(),
    }
    if target_fmt == "png":
        aigc_obj["PixelSHA256"] = pixel_sha256

    aigc_obj["MetaSig"] = _compute_meta_sig(aigc_obj)
    aigc_json = json.dumps(aigc_obj, ensure_ascii=False, separators=(",", ":"))
    aigc_json_ascii = json.dumps(aigc_obj, ensure_ascii=True, separators=(",", ":"))
    envelope_utf8 = f"GUIFA_AIGC_V2:{aigc_json}"
    envelope_ascii = f"GUIFA_AIGC_V2:{aigc_json_ascii}"

    out = io.BytesIO()
    if target_fmt == "png":
        pnginfo = PngImagePlugin.PngInfo()
        pnginfo.add_itxt("AIGC", aigc_json)
        pnginfo.add_itxt("Guifa_Standard", STANDARD_NAME)
        pnginfo.add_itxt("Guifa_Model", clean_model)
        pnginfo.add_itxt("Guifa_Entity", clean_entity)
        pnginfo.add_itxt("Guifa_ProduceID", produce_id)
        pnginfo.add_itxt("Guifa_ExplicitLabel", badge_text)
        pnginfo.add_itxt("Guifa_SignedAt", signed_at)
        pnginfo.add_itxt("Guifa_PixelSHA256", pixel_sha256)
        pnginfo.add_itxt("Guifa_MetaSig", aigc_obj["MetaSig"])
        stamped.save(out, format="PNG", pnginfo=pnginfo, optimize=True)
        mime = "image/png"
        ext = "png"
    elif target_fmt == "jpeg":
        rgb = stamped.convert("RGB")
        exif = Image.Exif()
        exif[EXIF_IMAGE_DESCRIPTION] = envelope_ascii
        exif[EXIF_SOFTWARE] = "GuifaZhijian-AIGC-Signer/2.0"
        exif[EXIF_ARTIST] = clean_entity.encode("ascii", errors="ignore").decode("ascii") or "GXU-AI-LAW-2026"
        rgb.save(
            out,
            format="JPEG",
            quality=94,
            subsampling=0,
            exif=exif.tobytes(),
            comment=envelope_utf8.encode("utf-8"),
        )
        mime = "image/jpeg"
        ext = "jpg"
    else:  # webp
        exif = Image.Exif()
        exif[EXIF_IMAGE_DESCRIPTION] = envelope_ascii
        exif[EXIF_SOFTWARE] = "GuifaZhijian-AIGC-Signer/2.0"
        exif[EXIF_ARTIST] = clean_entity.encode("ascii", errors="ignore").decode("ascii") or "GXU-AI-LAW-2026"
        stamped.save(out, format="WEBP", quality=92, exif=exif.tobytes())
        mime = "image/webp"
        ext = "webp"

    return out.getvalue(), mime, ext, aigc_obj


def _try_parse_aigc_json(raw_value: str | bytes | None) -> dict[str, Any] | None:
    if raw_value is None:
        return None
    if isinstance(raw_value, bytes):
        text = raw_value.decode("utf-8", errors="ignore").strip("\x00 ").strip()
    else:
        text = str(raw_value).strip("\x00 ").strip()
    if not text:
        return None
    if text.startswith("GUIFA_AIGC_V2:"):
        text = text[len("GUIFA_AIGC_V2:") :].strip()
    elif "GUIFA_AIGC_V2:" in text:
        text = text.split("GUIFA_AIGC_V2:", 1)[1].strip()
    if text.startswith("{") and text.endswith("}"):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            return None
    return None


def _generate_lijiang_canvas() -> bytes:
    """用 Pillow 绘制一幅高分辨率桂林漓江青绿喀斯特山水示范图（960×540）。"""
    w, h = 960, 540
    img = Image.new("RGBA", (w, h), (218, 236, 232, 255))
    draw = ImageDraw.Draw(img)

    # 天空青绿渐变
    for y in range(365):
        ratio = y / 365
        r = int(212 + (238 - 212) * ratio)
        g = int(235 + (246 - 235) * ratio)
        b = int(230 + (240 - 230) * ratio)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))

    # 旭日淡金光轮
    draw.ellipse([710, 72, 816, 178], fill=(247, 224, 162, 235))
    draw.ellipse([692, 54, 834, 196], outline=(247, 224, 162, 110), width=4)

    # 远山喀斯特青峰
    far_peaks = [
        (0, 365), (45, 250), (110, 295), (195, 190), (275, 280),
        (365, 210), (455, 300), (545, 178), (630, 285), (735, 205),
        (830, 285), (915, 225), (960, 275), (960, 365),
    ]
    draw.polygon(far_peaks, fill=(116, 168, 160, 255))

    # 近山墨玉峰峦
    near_left = [
        (0, 370), (95, 245), (185, 320), (295, 240), (395, 335),
        (480, 275), (565, 370),
    ]
    near_right = [
        (615, 370), (725, 245), (835, 315), (910, 268), (960, 310), (960, 370),
    ]
    draw.polygon(near_left, fill=(32, 92, 86, 245))
    draw.polygon(near_right, fill=(38, 102, 94, 240))

    # 漓江江面渐变
    for y in range(365, h):
        ratio = (y - 365) / (h - 365)
        r = int(146 - 58 * ratio)
        g = int(190 - 52 * ratio)
        b = int(183 - 48 * ratio)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))

    # 水波流光
    draw.line([(90, 412), (310, 412)], fill=(255, 255, 255, 120), width=3)
    draw.line([(520, 444), (790, 444)], fill=(248, 228, 168, 155), width=3)
    draw.line([(240, 478), (470, 478)], fill=(255, 255, 255, 95), width=2)

    # 竹筏轻舟剪影
    draw.polygon([(412, 428), (528, 428), (512, 442), (426, 442)], fill=(20, 52, 48, 255))
    draw.ellipse([454, 405, 468, 419], fill=(20, 52, 48, 255))
    draw.polygon([(442, 405), (480, 405), (461, 392)], fill=(202, 156, 62, 255))

    # 典雅题字
    title_font = _load_cn_font(34)
    sub_font = _load_cn_font(18)
    draw.text((42, 44), "秀甲天下 · 桂林青绿山水", font=title_font, fill=(22, 72, 66, 255))
    draw.text((44, 90), "广西智慧文旅 AIGC 合规示范样本", font=sub_font, fill=(64, 114, 108, 255))

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@router.get("/sample-lijiang")
def generate_lijiang_sample(
    output_format: str = Query(default="png", description="png / jpeg / webp"),
):
    raw = _generate_lijiang_canvas()
    signed_bytes, mime, ext, meta = _sign_image_bytes(
        raw_bytes=raw,
        model_name="桂法智鉴 · 合规 AIGC 示范引擎",
        entity_code="GXU-AI-LAW-2026",
        explicit_label="AI 生成合成 · 标识编码 GXU-AI-LAW-2026",
        output_format=output_format,
    )
    filename = f"guifa_lijiang_compliant_sample.{ext}"
    return Response(
        content=signed_bytes,
        media_type=mime,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}",
            "X-Guifa-Produce-Id": meta["ProduceID"],
            "X-Guifa-Sha256": meta.get("PixelSHA256", meta["MetaSig"]),
            "X-Guifa-Signed-At": meta["SignedAt"],
            "X-Guifa-Entity": quote(meta["ContentProducer"]),
            "X-Guifa-Model": quote(meta["ModelDeclaration"]),
        },
    )


@router.post("/sign")
async def sign_watermark(
    file: UploadFile = File(...),
    model_name: str = Form("DeepSeek / 合规多模态模型"),
    entity_code: str = Form("GXU-AI-LAW-2026"),
    explicit_label: str = Form(""),
    output_format: str = Form("auto"),
):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="上传图片为空")
    if len(raw_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="图片体积请控制在 20MB 以内")

    signed_bytes, mime, ext, meta = _sign_image_bytes(
        raw_bytes=raw_bytes,
        model_name=model_name,
        entity_code=entity_code,
        explicit_label=explicit_label,
        output_format=output_format,
    )

    stem = Path(file.filename or "image").stem[:40] or "image"
    out_name = f"{stem}_guifa_aigc.{ext}"
    return Response(
        content=signed_bytes,
        media_type=mime,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(out_name)}",
            "X-Guifa-Produce-Id": meta["ProduceID"],
            "X-Guifa-Sha256": meta.get("PixelSHA256", meta["MetaSig"]),
            "X-Guifa-Signed-At": meta["SignedAt"],
            "X-Guifa-Entity": quote(meta["ContentProducer"]),
            "X-Guifa-Model": quote(meta["ModelDeclaration"]),
        },
    )


@router.post("/verify")
async def verify_watermark(file: UploadFile = File(...)):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="上传图片为空")
    if len(raw_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="图片体积请控制在 20MB 以内")

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        fmt = (img.format or "UNKNOWN").upper()
        width, height = img.size
        info = dict(img.info or {})
        exif = img.getexif()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"无法解析图片文件，请上传 PNG/JPG/WebP/BMP/TIFF 等常见格式图片：{exc}")

    carrier = "未检出"
    parsed_aigc: dict[str, Any] | None = None

    # 1. 检查 PNG iTXt/tEXt 块
    if "AIGC" in info:
        parsed_aigc = _try_parse_aigc_json(info.get("AIGC"))
        if parsed_aigc:
            carrier = "PNG iTXt/tEXt 隐式元数据块"

    # 2. 检查 JPEG COM 注释段
    if parsed_aigc is None and "comment" in info:
        parsed_aigc = _try_parse_aigc_json(info.get("comment"))
        if parsed_aigc:
            carrier = "JPEG COM 注释段隐式元数据"

    # 3. 检查 EXIF ImageDescription / UserComment（支持 JPEG / WebP / TIFF / PNG）
    if parsed_aigc is None and exif:
        for tag_id, label in (
            (EXIF_IMAGE_DESCRIPTION, f"{fmt} EXIF ImageDescription"),
            (EXIF_USER_COMMENT, f"{fmt} EXIF UserComment"),
        ):
            val = exif.get(tag_id)
            candidate = _try_parse_aigc_json(val)
            if candidate:
                parsed_aigc = candidate
                carrier = label
                break

    # 4. 扫描第三方 AIGC 元数据线索（如 Stable Diffusion / ComfyUI / C2PA）
    third_party_hints: list[str] = []
    for key in ("parameters", "prompt", "workflow", "Software", "Description", "Comment"):
        if key in info and str(info[key]).strip():
            snippet = str(info[key]).strip()[:120]
            third_party_hints.append(f"{key}: {snippet}")
    if exif:
        sw = exif.get(EXIF_SOFTWARE)
        if sw and "GuifaZhijian" not in str(sw):
            third_party_hints.append(f"EXIF Software: {str(sw)[:100]}")
    if b"c2pa" in raw_bytes[:65536] or b"jumb" in raw_bytes[:65536]:
        third_party_hints.append("检测到 C2PA / JUMBF 内容凭证结构标记")

    if parsed_aigc:
        expected_sig = _compute_meta_sig(parsed_aigc)
        meta_sig_ok = bool(parsed_aigc.get("MetaSig")) and hmac.compare_digest(
            str(parsed_aigc.get("MetaSig")), expected_sig
        )

        computed_pixel_sha = _compute_pixel_sha256(img)
        recorded_pixel_sha = parsed_aigc.get("PixelSHA256")
        if recorded_pixel_sha:
            pixel_intact: bool | None = hmac.compare_digest(str(recorded_pixel_sha), computed_pixel_sha)
        else:
            # 有损格式（JPEG/WebP）以防篡改元数据签名作完整性判定
            pixel_intact = None

        is_intact = meta_sig_ok and (pixel_intact is not False)
        verdict = "compliant" if is_intact else "tampered"
        if is_intact:
            verdict_label = (
                "真实检出 · 符合《标识办法》且校验完整"
                if pixel_intact is True
                else f"真实检出 · {fmt} 国标隐式元数据与签名完整"
            )
        else:
            verdict_label = "检出隐式标识，但文件像素或元数据存在二次篡改痕迹"

        return {
            "detected": True,
            "verdict": verdict,
            "verdictLabel": verdict_label,
            "carrier": carrier,
            "format": fmt,
            "width": width,
            "height": height,
            "fileSizeBytes": len(raw_bytes),
            "metadata": {
                "standard": parsed_aigc.get("Standard", STANDARD_NAME),
                "produceId": parsed_aigc.get("ProduceID", ""),
                "model": parsed_aigc.get("ModelDeclaration", ""),
                "entity": parsed_aigc.get("ContentProducer", ""),
                "explicitLabel": parsed_aigc.get("ExplicitLabel", ""),
                "signedAt": parsed_aigc.get("SignedAt", ""),
                "propagator": parsed_aigc.get("ContentPropagator", ""),
                "metaSigValid": meta_sig_ok,
                "pixelIntact": pixel_intact,
                "pixelSha256": recorded_pixel_sha,
                "computedSha256": computed_pixel_sha if recorded_pixel_sha else None,
                "rawAigcJson": json.dumps(parsed_aigc, ensure_ascii=False),
            },
            "thirdPartyHints": third_party_hints,
            "scientificNotice": SCIENTIFIC_NOTICE,
        }

    if third_party_hints:
        return {
            "detected": False,
            "verdict": "third_party_aigc",
            "verdictLabel": f"未检出本平台国标隐式标识，但发现 {len(third_party_hints)} 项外部元数据线索",
            "carrier": f"{fmt} 外部元数据字段",
            "format": fmt,
            "width": width,
            "height": height,
            "fileSizeBytes": len(raw_bytes),
            "metadata": None,
            "thirdPartyHints": third_party_hints,
            "scientificNotice": SCIENTIFIC_NOTICE,
        }

    return {
        "detected": False,
        "verdict": "unmarked",
        "verdictLabel": f"未检出国标隐式元数据（{fmt} · {width}×{height}）",
        "carrier": "无隐式元数据字段",
        "format": fmt,
        "width": width,
        "height": height,
        "fileSizeBytes": len(raw_bytes),
        "metadata": None,
        "thirdPartyHints": [],
        "scientificNotice": SCIENTIFIC_NOTICE,
    }
