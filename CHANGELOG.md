# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).

## [2.1.0] - 2026-12-18

### Added
- **Fullscreen Game Stage Framework (`web/src/games/`)**:
  - Added `gameRegistry.ts`, `GameStageContext.tsx`, `GameStageOverlay.tsx`, and `GameLaunchBar.tsx` supporting portal fullscreen overlay, native Fullscreen API, `ESC` exit with scroll-position restoration, URL hash deep-linking (`#game=border|story|hearing`), sound/reset controls, and `localStorage` completion persistence.
  - Added collaborator & AI onboarding kit: `web/src/games/GAME_INTEGRATION_GUIDE.md` and type-checked starter template `web/src/games/_template/ExampleGameTemplate.tsx`.
- **Standalone Local Backend (`backend_web/`, FastAPI)**:
  - **Multi-format AIGC Watermark Closed-Loop (`/api/v1/watermark/*`)**: Supports uploading JPG, JPEG, PNG, WebP, BMP, TIFF photos; writes explicit corner compliance badges and implicit `AIGC` JSON metadata into PNG (`iTXt/tEXt` + pixel SHA-256), JPEG (`EXIF + COM`), and WebP (`EXIF`) with HMAC-SHA256 integrity verification, plus a live Lijiang sample generator.
  - **Mandarin Broadcast TTS (`/api/v1/tts/speak`)**: Powered by `edge-tts` with SHA-256 local audio cache and automatic browser `speechSynthesis` offline fallback (`web/src/hooks/useMandarinTTS.ts`).
  - **Complaint Document Generator & Word Export (`/api/v1/tools/complaint-doc*`)**: Interactive 3-step form for 5 digital-rights/AI violation scenarios, formal A4 red-header preview, checkable evidence checklist, print/PDF view, and real `.docx` download via `python-docx`.
  - **GXU Campus AI Academic Traffic Light (`/api/v1/tools/academic-check`)**: Real-time Red/Yellow/Green integrity evaluation with statutory citations and copyable usage declaration templates.
- **Repository & GitHub Hygiene**:
  - Added `docs/PROGRESS_LOG.md`, `CHANGELOG.md`, `backend_web/.env.example`, `backend_web/.gitignore`, `backend_web/README.md`, and `web/.env.example`.

### Changed
- Simplified the three upcoming game entry sections on Channels 2, 3, and 4 into uniform gilded icon + clean title (`边境检察官`, `互动情景剧场`, `AI 治理听证法庭`) + launch bar + uncluttered placeholder panels until gameplay modules are registered.
- Configured Vite `preview.proxy` alongside `server.proxy` in `web/vite.config.ts` to route `/api/*` seamlessly to `http://127.0.0.1:8000`.
- Connected live Mandarin TTS controls across `HistoryPage.tsx`, `HomePage.tsx`, and `GlobalPage.tsx`.

## [2.0.0] - Initial V2.0 Web Prototype
- Built full-width dual-theme (`朱砂鎏金` / `浅金宣纸`) React 19 + TypeScript + Tailwind CSS 4 + Three.js + ECharts visual prototype across Homepage and Channels 1–4.
