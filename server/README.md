# Server Kloning Suara Gratis (Open-Source) untuk KlikVoice

File [`klikvoice_clone_server.py`](./klikvoice_clone_server.py) memungkinkan KlikVoice melakukan kloning suara **gratis tanpa langganan ElevenLabs**, dengan menerima file `.mp3` Master Suara Anda langsung dari Supabase Storage lalu membacakan naskah Bahasa Indonesia.

---

## Opsi A: Jalankan Gratis di Google Colab (Tanpa GPU di Laptop)

1. Buka [Google Colab](https://colab.research.google.com/) → **New Notebook** → menu **Runtime → Change runtime type → T4 GPU**.
2. Jalankan sel berikut di Colab:

```python
!pip install -q chatterbox-tts fastapi uvicorn python-multipart torchaudio
!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
!chmod +x /usr/local/bin/cloudflared
```

3. Salin isi [`klikvoice_clone_server.py`](./klikvoice_clone_server.py) ke sel berikutnya (tulis ke `server.py`), lalu jalankan server & tunnel publik HTTPS:

```python
import subprocess, time, re

subprocess.Popen(["python", "server.py"])
tunnel = subprocess.Popen(
    ["cloudflared", "tunnel", "--url", "http://localhost:8020"],
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
)
for line in tunnel.stdout:
    m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
    if m:
        print("URL SERVER KLIKVOICE:", m.group(0))
        break
```

4. Salin URL `https://....trycloudflare.com` yang muncul, buka aplikasi **KlikVoice → Pengaturan → Server Kloning Suara Gratis**, tempel URL tersebut, klik **Simpan URL** → **Uji Koneksi**.

---

## Opsi B: Jalankan Lokal di PC/Laptop Anda (NVIDIA GPU Disarankan)

```bash
pip install chatterbox-tts fastapi uvicorn python-multipart torchaudio
python server/klikvoice_clone_server.py
```

Setelah aktif di `http://localhost:8020`, buka **KlikVoice → Pengaturan → Server Kloning Suara Gratis**, masukkan `http://localhost:8020`, lalu klik **Simpan URL** & **Uji Koneksi**.
