"""
KlikVoice Free Zero-Shot Voice Cloning Server (Indonesian & Multilingual)
------------------------------------------------------------------------
Supports:
1. Chatterbox Multilingual TTS (recommended - native Indonesian language_id='id')
2. Coqui XTTS-v2 fallback (if `TTS` package is installed instead of `chatterbox-tts`)

Run locally (Windows/Linux/Mac with Python 3.10+ & NVIDIA GPU recommended)
or in free Google Colab + cloudflared/ngrok tunnel.
"""

import io
import os
import subprocess
import tempfile
from pathlib import Path

import torch
import torchaudio as ta
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

app = FastAPI(title="KlikVoice Free Voice Clone Server", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
ENGINE_NAME = "unloaded"
_model = None


def load_model():
    global _model, ENGINE_NAME
    if _model is not None:
        return _model

    try:
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS

        _model = ChatterboxMultilingualTTS.from_pretrained(device=DEVICE)
        ENGINE_NAME = "chatterbox-multilingual"
        return _model
    except Exception as chatterbox_err:
        print(f"Chatterbox tidak tersedia ({chatterbox_err}), mencoba Coqui XTTS-v2...")

    try:
        from TTS.api import TTS

        _model = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(DEVICE)
        ENGINE_NAME = "coqui-xtts-v2"
        return _model
    except Exception as xtts_err:
        raise RuntimeError(
            "Tidak ada engine TTS terpasang. Instal `chatterbox-tts` atau `coqui-tts`."
        ) from xtts_err


def convert_to_wav(raw_bytes: bytes, suffix: str, out_wav_path: str) -> None:
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as src_tmp:
        src_tmp.write(raw_bytes)
        src_path = src_tmp.name

    try:
        # Try ffmpeg first because it handles .mp3, .webm, .m4a, .wav reliably
        res = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                src_path,
                "-ac",
                "1",
                "-ar",
                "24000",
                out_wav_path,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if res.returncode == 0 and Path(out_wav_path).exists():
            return

        waveform, sr = ta.load(src_path)
        if waveform.shape[0] > 1:
            waveform = waveform.mean(dim=0, keepdim=True)
        if sr != 24000:
            waveform = ta.functional.resample(waveform, sr, 24000)
        ta.save(out_wav_path, waveform, 24000)
    finally:
        if os.path.exists(src_path):
            os.remove(src_path)


@app.on_event("startup")
def on_startup():
    load_model()


@app.get("/health")
def health():
    load_model()
    return {"ok": True, "model": ENGINE_NAME, "device": DEVICE}


@app.post("/clone_and_tts")
async def clone_and_tts(
    speaker_audio: UploadFile = File(...),
    text: str = Form(...),
    language: str = Form("id"),
    speed: float = Form(1.0),
):
    cleaned = text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Naskah kosong.")

    model = load_model()
    raw_bytes = await speaker_audio.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File audio sampel kosong.")

    suffix = Path(speaker_audio.filename or "sample.mp3").suffix or ".mp3"
    with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as wav_prompt:
        prompt_wav_path = wav_prompt.name
    with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as wav_out:
        out_wav_path = wav_out.name

    try:
        convert_to_wav(raw_bytes, suffix, prompt_wav_path)

        if ENGINE_NAME == "chatterbox-multilingual":
            wav_tensor = model.generate(
                text=cleaned,
                audio_prompt_path=prompt_wav_path,
                language_id=language or "id",
            )
            tensor_cpu = wav_tensor.cpu()
            try:
                ta.save(out_wav_path, tensor_cpu, model.sr)
            except Exception:
                import soundfile as sf

                sf.write(out_wav_path, tensor_cpu.squeeze().numpy(), model.sr)
        else:
            # Coqui XTTS-v2 fallback (supports 17 languages; uses 'en' if 'id' unsupported)
            xtts_lang = (
                language
                if language
                in {
                    "en",
                    "es",
                    "fr",
                    "de",
                    "it",
                    "pt",
                    "pl",
                    "tr",
                    "ru",
                    "nl",
                    "cs",
                    "ar",
                    "zh-cn",
                    "ja",
                    "hu",
                    "ko",
                    "hi",
                }
                else "en"
            )
            model.tts_to_file(
                text=cleaned,
                speaker_wav=prompt_wav_path,
                language=xtts_lang,
                speed=max(0.5, min(2.0, float(speed))),
                file_path=out_wav_path,
            )

        data = Path(out_wav_path).read_bytes()
        return StreamingResponse(
            io.BytesIO(data),
            media_type="audio/wav",
            headers={"Content-Disposition": 'inline; filename="klikvoice_clone.wav"'},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        for p in (prompt_wav_path, out_wav_path):
            if os.path.exists(p):
                os.remove(p)


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8020"))
    uvicorn.run(app, host="0.0.0.0", port=port)
