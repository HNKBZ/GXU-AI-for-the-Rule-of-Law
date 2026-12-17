# 桂法智鉴 · 本地独立后端（`backend_web`）

> 为避免与协作者 `upstream/master` 的 `backend/` 目录冲突，前端配套后端暂独立存放于 `backend_web/` 目录中。

## 已实现零 Key 真实工程接口（`/api/v1`）

| 模块 | 接口路径 | 说明 |
| :--- | :--- | :--- |
| 健康检查 | `GET /api/v1/health` | 返回服务状态与可用模块清单 |
| 国标水印签发 | `POST /api/v1/watermark/sign` | 为图片绘制右下角显式合规角标 + 写入 PNG `tEXt` 隐式元数据与像素 SHA-256 摘要，返回可下载 PNG |
| 国标水印核验 | `POST /api/v1/watermark/verify` | 100% 确定性解析 PNG 隐式元数据并校验像素完整性，附科学边界声明 |
| 漓江示范样图 | `GET /api/v1/watermark/sample-lijiang` | 实时生成并签发带真实国标双标识的漓江青绿山水 PNG 样本 |
| 普通话语音导读 | `POST /api/v1/tts/speak` | 播音级普通话 TTS（`edge-tts` + 哈希缓存），返回 MP3 音频流 |
| 维权文书生成 | `POST /api/v1/tools/complaint-doc` | 按 3 步填报自动生成规范《投诉举报书与电子固证清单》 |
| 维权文书导出 | `POST /api/v1/tools/complaint-doc/export` | 导出标准 A4 排版 `.docx` Word 文档 |
| 西大 AI 学术红绿灯 | `POST /api/v1/tools/academic-check` | 判定作业/论文 AI 使用场景红/黄/绿灯并生成规范声明模板 |

## 本地启动方式（Windows PowerShell）

```powershell
cd C:\Users\15923\Desktop\GXU-AI-for-the-Rule-of-Law\backend_web
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
