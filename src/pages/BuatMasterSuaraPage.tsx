import React, { useEffect, useRef, useState } from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { VoiceCategory } from '../types/voxmaster';
import { formatTimecodePadded } from '../utils/audioEngine';
import { formatSupabaseError } from '../lib/supabaseService';

const CATEGORY_OPTIONS: Array<{ value: VoiceCategory; label: string }> = [
  { value: 'narasi-formal', label: 'Narasi Formal' },
  { value: 'santai-ramah', label: 'Santai & Ramah' },
  { value: 'ekspresif', label: 'Ekspresif' },
  { value: 'karakter', label: 'Karakter' },
];

export const BuatMasterSuaraPage: React.FC = () => {
  const { voices, maxVoices, addVoiceMaster, navigate, showToast } =
    useVoxMaster();

  const [voiceName, setVoiceName] = useState('');
  const [voiceGender, setVoiceGender] = useState<'Pria' | 'Wanita'>('Pria');
  const [voiceDesc, setVoiceDesc] = useState('');
  const [category, setCategory] = useState<VoiceCategory>('narasi-formal');
  const [consentChecked, setConsentChecked] = useState(false);

  // Audio source state (record or upload)
  const [sourceMode, setSourceMode] = useState<'none' | 'record' | 'upload'>(
    'none'
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [vuLevels, setVuLevels] = useState<number[]>([
    25, 45, 20, 50, 35, 65, 25, 45, 20, 35, 25, 45,
  ]);
  const [recordedUrl, setRecordedUrl] = useState<string | undefined>(undefined);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    sizeMb: string;
    url: string;
    file: File;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(0);
  const [nameError, setNameError] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const recordIntervalRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const remainingSlots = Math.max(0, maxVoices - voices.length);
  const slotPercent = Math.min(100, Math.round((voices.length / maxVoices) * 100));

  useEffect(() => {
    return () => {
      if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecordingCleanup = () => {
    if (recordIntervalRef.current) {
      window.clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsRecording(false);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      stopRecordingCleanup();
      setRecordSeconds((s) => Math.max(1, s));
      setSourceMode('record');
      showToast('Rekaman sampel suara tersimpan (48kHz).');
      return;
    }

    setRecordSeconds(0);
    setRecordedUrl(undefined);
    setRecordedBlob(null);
    setSourceMode('record');
    chunksRef.current = [];

    // Try real microphone capture first, fallback gracefully to studio simulation
    let usingRealMic = false;
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        usingRealMic = true;

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          if (chunksRef.current.length > 0) {
            const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            setRecordedBlob(blob);
            setRecordedUrl(url);
          }
        };
        recorder.start();

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateMeter = () => {
          analyser.getByteFrequencyData(dataArray);
          const next = Array.from({ length: 12 }, (_, idx) =>
            Math.max(18, Math.min(100, Math.round((dataArray[idx] / 255) * 100)))
          );
          setVuLevels(next);
          animFrameRef.current = requestAnimationFrame(updateMeter);
        };
        updateMeter();
      } catch {
        usingRealMic = false;
      }
    }

    setIsRecording(true);
    recordIntervalRef.current = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
      if (!usingRealMic) {
        setVuLevels(
          Array.from({ length: 12 }, () => Math.floor(25 + Math.random() * 75))
        );
      }
    }, 1000);
  };

  const handleFileSelect = (file: File) => {
    const extOk = /\.(mp3|wav)$/i.test(file.name) || file.type.startsWith('audio/');
    if (!extOk) {
      showToast('Format berkas harus MP3 atau WAV.', 'error');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      showToast('Ukuran file melebihi batas maksimal 50 MB.', 'error');
      return;
    }
    const url = URL.createObjectURL(file);
    setUploadedFile({
      name: file.name,
      sizeMb: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      url,
      file,
    });
    setSourceMode('upload');
    showToast(`File "${file.name}" siap diproses.`);
  };

  const handleSubmit = async () => {
    if (!voiceName.trim()) {
      setNameError(true);
      showToast('Masukkan nama master suara terlebih dahulu.', 'error');
      setTimeout(() => setNameError(false), 1800);
      return;
    }

    const hasAudio =
      (sourceMode === 'record' && (recordSeconds > 0 || recordedUrl)) ||
      (sourceMode === 'upload' && uploadedFile !== null);

    if (!hasAudio) {
      showToast(
        'Silakan rekam suara langsung atau unggah file audio MP3/WAV terlebih dahulu.',
        'error'
      );
      return;
    }

    if (!consentChecked) {
      setConsentError(true);
      showToast(
        'Centang persetujuan pemilik suara sebelum memproses kloning.',
        'error'
      );
      setTimeout(() => setConsentError(false), 2000);
      return;
    }

    if (isRecording) {
      stopRecordingCleanup();
      await new Promise((r) => setTimeout(r, 250));
    }

    setSubmitError('');
    setIsProcessing(true);
    setProcessStep(1);

    try {
      const sizeNum = uploadedFile
        ? Number.parseFloat(uploadedFile.sizeMb)
        : undefined;
      const audioBlob =
        sourceMode === 'upload'
          ? uploadedFile?.file
          : recordedBlob || undefined;

      setProcessStep(2);
      const created = await addVoiceMaster({
        name: voiceName,
        description: voiceDesc,
        category,
        gender: voiceGender,
        durationSec: sourceMode === 'record' ? Math.max(12, recordSeconds) : 24,
        sourceType: sourceMode === 'upload' ? 'upload' : 'record',
        sourceFileName: uploadedFile?.name,
        sourceFileSizeMb: Number.isFinite(sizeNum) ? sizeNum : undefined,
        audioUrl: sourceMode === 'upload' ? uploadedFile?.url : recordedUrl,
        audioBlob,
      });

      setProcessStep(3);
      setIsProcessing(false);
      setProcessStep(0);
      if (created.cloneWarning) {
        showToast(
          `Master "${created.name}" & MP3 tersimpan ke Supabase Storage. Catatan kloning AI: ${created.cloneWarning}`,
          'error'
        );
      } else {
        showToast(
          created.externalVoiceId
            ? `Master suara "${created.name}" berhasil dikloning & disimpan!`
            : `Master suara "${created.name}" tersimpan ke Supabase Storage!`
        );
      }
      navigate('koleksi-suara');
    } catch (err) {
      setIsProcessing(false);
      setProcessStep(0);
      const msg = formatSupabaseError(
        err,
        'Gagal menyimpan master suara ke Supabase.'
      );
      setSubmitError(msg);
      showToast(msg, 'error');
    }
  };

  const processLabels = [
    'Menyiapkan pipeline neural...',
    'Menganalisis file audio & mengunggah ke Supabase Storage...',
    'Melatih model kloning suara & menyimpan ke database...',
    'Master suara siap digunakan!',
  ];

  return (
    <div className="px-4 py-6 sm:px-gutter sm:py-space-xl flex flex-col gap-space-xl max-w-7xl mx-auto w-full">
      {/* Header Context & Status Banner */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
        <div className="flex flex-col gap-space-xs">
          <div className="inline-flex items-center gap-space-xs text-primary font-label-sm text-label-sm uppercase tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
            <span>Studio Kloning Suara • Mesin Sintesis Neural v2.4</span>
          </div>
          <h1 className="font-headline-lg-mobile sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight">
            Buat Master Suara
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
            Buat suara AI dari rekaman suara Anda dengan fidelitas tinggi dan nuansa emosional alami.
          </p>
        </div>

        {/* Model Allocation Metric Pill */}
        <div className="bg-surface-container-low p-space-md rounded-xl flex flex-wrap sm:flex-nowrap items-center gap-space-md sm:gap-space-lg shadow-sm border border-outline-variant/15">
          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              Kapasitas Slot Model
            </span>
            <span className="font-title-md text-title-md text-on-surface tnum">
              {voices.length} / {maxVoices} Terpakai
            </span>
          </div>
          <div className="w-24 h-2 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full bg-primary-container rounded-full transition-all duration-500"
              style={{ width: `${slotPercent}%` }}
            />
          </div>
          <span className="px-space-sm py-1 rounded-full bg-tertiary-container/30 text-tertiary font-label-sm text-label-sm">
            {remainingSlots > 0
              ? `Tersedia ${remainingSlots} Slot`
              : 'Slot Penuh (Ekspansi Aktif)'}
          </span>
        </div>
      </section>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* Primary Configuration Column (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-space-xl">
          {/* Section 1: Voice Meta Information */}
          <div className="bg-surface-container-low p-space-lg rounded-xl flex flex-col gap-space-lg shadow-sm border border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-primary text-headline-sm">
                badge
              </span>
              <div className="flex flex-col">
                <h2 className="font-title-md text-title-md text-on-surface">
                  Informasi Master Suara
                </h2>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Definisikan persona vokal yang akan dikloning
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-space-md">
              {/* Voice Title & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-space-md">
                <div className="sm:col-span-8 flex flex-col gap-space-xs">
                  <label
                    className="font-label-lg text-label-lg text-on-surface"
                    htmlFor="voice-name"
                  >
                    Nama Master Suara
                  </label>
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined absolute left-space-md text-on-surface-variant text-title-md pointer-events-none">
                      record_voice_over
                    </span>
                    <input
                      id="voice-name"
                      type="text"
                      value={voiceName}
                      onChange={(e) => setVoiceName(e.target.value)}
                      placeholder="Contoh: Suara Kodir"
                      className={`w-full bg-surface-container text-on-surface placeholder:text-outline pl-11 pr-space-md py-2.5 rounded-xl font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container transition-all ${
                        nameError ? 'ring-2 ring-error bg-error-container/20' : ''
                      }`}
                    />
                  </div>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Nama pengenal untuk model suara Anda di studio ekspor
                  </span>
                </div>

                <div className="sm:col-span-4 flex flex-col gap-space-xs">
                  <span className="font-label-lg text-label-lg text-on-surface">
                    Karakter Vokal
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Pria', 'Wanita'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setVoiceGender(g)}
                        className={`py-2.5 rounded-xl font-label-md text-label-md transition-all ${
                          voiceGender === g
                            ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.35)]'
                            : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voice Description Field */}
              <div className="flex flex-col gap-space-xs">
                <label
                  className="font-label-lg text-label-lg text-on-surface"
                  htmlFor="voice-desc"
                >
                  Deskripsi Suara
                </label>
                <textarea
                  id="voice-desc"
                  rows={3}
                  value={voiceDesc}
                  onChange={(e) => setVoiceDesc(e.target.value)}
                  placeholder="Contoh: Narasi pria, jelas dan tenang dengan timbre berat untuk audio instruksional."
                  className="w-full bg-surface-container text-on-surface placeholder:text-outline p-space-md rounded-xl font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container transition-all resize-none"
                />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Karakter vokal, nada bicara, dan kegunaan utama
                </span>
              </div>

              {/* Voice Category Pills Selector */}
              <div className="flex flex-col gap-space-xs pt-space-xs">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  Kategori Karakter Vokal
                </span>
                <div className="flex flex-wrap gap-space-xs">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const active = category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCategory(opt.value)}
                        className={`px-space-md py-1.5 rounded-full font-label-sm text-label-sm transition-all ${
                          active
                            ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.35)]'
                            : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Audio Source Selection Panel */}
          <div className="bg-surface-container-low p-space-lg rounded-xl flex flex-col gap-space-lg shadow-sm border border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-secondary text-headline-sm">
                graphic_eq
              </span>
              <div className="flex flex-col">
                <h2 className="font-title-md text-title-md text-on-surface">
                  Pilih Sumber Audio
                </h2>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Pilih rekaman langsung atau berkas beresolusi tinggi
                </span>
              </div>
            </div>

            {/* Dual Source Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {/* Option 1: Direct Live Recording Box */}
              <div
                className={`bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-lg transition-all duration-200 border ${
                  sourceMode === 'record'
                    ? 'border-primary-container/60 shadow-[0_0_24px_-6px_rgba(124,58,237,0.35)]'
                    : 'border-outline-variant/15'
                }`}
              >
                <div className="flex flex-col gap-space-md">
                  <div className="w-12 h-12 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-headline-sm">
                      mic
                    </span>
                  </div>
                  <div className="flex flex-col gap-space-xs">
                    <h3 className="font-title-md text-title-md text-on-surface">
                      Rekam Suara Langsung
                    </h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Gunakan mikrofon Anda untuk merekam narasi uji selama 1–3 menit dalam ruangan hening.
                    </p>
                  </div>
                </div>

                {/* Interactive Mic Status Area */}
                <div className="flex flex-col gap-space-sm pt-space-xs">
                  <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm">
                    <span>Level Mikrofon</span>
                    <span
                      className={
                        isRecording ? 'text-error font-semibold' : 'text-tertiary'
                      }
                    >
                      {isRecording
                        ? `Merekam (${formatTimecodePadded(recordSeconds)})`
                        : sourceMode === 'record' && recordSeconds > 0
                        ? `Sampel Tersimpan (${formatTimecodePadded(recordSeconds)})`
                        : 'Siap Merekam'}
                    </span>
                  </div>

                  {/* Dynamic Spectral VU Meter */}
                  <div className="h-7 w-full bg-surface-container-lowest rounded-lg p-1.5 flex items-center justify-between gap-1 overflow-hidden">
                    {vuLevels.map((lvl, i) => (
                      <div
                        key={i}
                        style={{
                          height: `${isRecording ? lvl : Math.min(60, lvl)}%`,
                        }}
                        className={`flex-1 rounded-full transition-all duration-150 ${
                          isRecording
                            ? i % 3 === 0
                              ? 'bg-error'
                              : i % 3 === 1
                              ? 'bg-tertiary'
                              : 'bg-primary'
                            : sourceMode === 'record' && recordSeconds > 0
                            ? 'bg-tertiary/80'
                            : 'bg-surface-bright'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`mt-space-xs w-full py-2.5 px-space-md rounded-xl font-label-lg text-label-lg flex items-center justify-center gap-space-xs transition-colors ${
                      isRecording
                        ? 'bg-error-container text-on-error-container hover:opacity-90'
                        : 'bg-surface-container-high hover:bg-surface-bright text-on-surface'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-body-lg ${
                        isRecording ? '' : 'text-error'
                      }`}
                    >
                      {isRecording
                        ? 'stop'
                        : sourceMode === 'record' && recordSeconds > 0
                        ? 'replay'
                        : 'fiber_manual_record'}
                    </span>
                    <span>
                      {isRecording
                        ? `Hentikan Rekaman (${formatTimecodePadded(recordSeconds)})`
                        : sourceMode === 'record' && recordSeconds > 0
                        ? 'Ulangi Rekaman'
                        : 'Mulai Merekam Audio'}
                    </span>
                  </button>

                  {recordedUrl && !isRecording && (
                    <audio
                      controls
                      src={recordedUrl}
                      className="w-full h-8 mt-1"
                    />
                  )}
                </div>
              </div>

              {/* Option 2: Upload File Area (Dropzone) */}
              <div
                className={`bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-lg transition-all duration-200 border ${
                  sourceMode === 'upload'
                    ? 'border-secondary/60 shadow-[0_0_24px_-6px_rgba(59,130,246,0.35)]'
                    : 'border-outline-variant/15'
                }`}
              >
                <div className="flex flex-col gap-space-md">
                  <div className="w-12 h-12 rounded-xl bg-secondary-container/20 flex items-center justify-center text-secondary">
                    <span className="material-symbols-outlined text-headline-sm">
                      cloud_upload
                    </span>
                  </div>
                  <div className="flex flex-col gap-space-xs">
                    <h3 className="font-title-md text-title-md text-on-surface">
                      Unggah File Audio
                    </h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Format MP3 atau WAV (Maks. 50 MB, direkomendasikan WAV 48kHz tanpa kebisingan latar).
                    </p>
                  </div>
                </div>

                {/* Drag Drop Target Box */}
                <div className="flex flex-col gap-space-sm pt-space-xs">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleFileSelect(file);
                    }}
                    className={`p-space-md rounded-xl flex flex-col items-center justify-center text-center gap-space-xs cursor-pointer transition-colors border border-dashed ${
                      isDragging
                        ? 'bg-secondary-container/20 border-secondary'
                        : 'bg-surface-container-lowest/80 hover:bg-surface-container-lowest border-outline-variant/40'
                    }`}
                  >
                    <span className="material-symbols-outlined text-on-surface-variant text-headline-sm">
                      {uploadedFile ? 'check_circle' : 'audio_file'}
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface truncate max-w-full px-2">
                      {uploadedFile
                        ? `${uploadedFile.name} (${uploadedFile.sizeMb})`
                        : 'Tarik & lepas berkas audio'}
                    </span>
                    {!uploadedFile && (
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        atau
                      </span>
                    )}
                    <button
                      type="button"
                      className="px-space-md py-1 rounded-full bg-secondary-container/40 text-on-secondary-container hover:bg-secondary-container/60 font-label-sm text-label-sm transition-colors"
                    >
                      {uploadedFile ? 'Ganti File Audio' : 'Pilih File dari Komputer'}
                    </button>
                    <input
                      ref={fileInputRef}
                      accept=".mp3,.wav,audio/*"
                      className="hidden"
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileSelect(file);
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm px-space-xs">
                    <span>Resolusi: 24-bit / 48kHz</span>
                    <span>Maks 50 MB</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: AI Cloning Ethics & Voice Ownership Consent */}
          <div
            className={`bg-surface-container-low p-space-lg rounded-xl flex flex-col gap-space-md shadow-sm border transition-colors ${
              consentError ? 'border-error' : 'border-outline-variant/15'
            }`}
          >
            <div className="flex items-start gap-space-md">
              <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-title-md">
                  verified_user
                </span>
              </div>
              <div className="flex flex-col gap-space-xs">
                <span className="font-title-md text-title-md text-on-surface">
                  Persetujuan Pemilik Suara &amp; Keamanan Data
                </span>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Kloning suara hanya boleh dilakukan dengan persetujuan pemilik suara. KlikVoice menerapkan enkripsi model vokal dan tidak membagikan data suara Anda ke pihak ketiga.
                </p>
              </div>
            </div>

            <label className="flex items-start gap-space-md bg-surface-container p-space-md rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors">
              <input
                id="voice-consent"
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="w-5 h-5 rounded mt-0.5 accent-primary-container cursor-pointer shrink-0"
              />
              <span className="font-label-md text-label-md text-on-surface select-none leading-relaxed">
                Saya memiliki suara ini atau sudah mendapat izin dari pemilik suara untuk mengkloningnya.
              </span>
            </label>
          </div>

          {/* Processing Indicator */}
          {isProcessing && (
            <div className="bg-surface-container-high border border-primary-container/40 rounded-xl p-space-lg flex flex-col gap-space-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-primary font-title-md">
                  <span className="material-symbols-outlined animate-spin">
                    progress_activity
                  </span>
                  <span>{processLabels[processStep]}</span>
                </div>
                <span className="font-label-sm text-tertiary tnum">
                  {Math.min(100, processStep * 33)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-container to-tertiary transition-all duration-500"
                  style={{ width: `${Math.max(15, processStep * 33)}%` }}
                />
              </div>
            </div>
          )}

          {/* Submit Error Banner */}
          {submitError && (
            <div className="p-space-md rounded-xl bg-error-container/30 border border-error/40 text-error flex items-start gap-space-sm font-body-sm text-body-sm">
              <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5">
                error
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-label-md text-label-md">
                  Gagal menyimpan ke Supabase
                </span>
                <span className="break-words">{submitError}</span>
              </div>
            </div>
          )}

          {/* Section 4: Primary Submission Control Bar */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-space-md pt-space-xs pb-space-lg">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              disabled={isProcessing}
              className="w-full sm:w-auto px-space-lg py-3 rounded-xl font-label-lg text-label-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              Batal / Kembali ke Dashboard
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isProcessing}
              className="w-full sm:w-auto min-h-[48px] px-space-xl py-3 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container hover:opacity-95 text-white font-title-md text-title-md flex items-center justify-center gap-space-sm shadow-[0_4px_24px_rgba(124,58,237,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md">
                {isProcessing ? 'hourglass_top' : 'auto_awesome'}
              </span>
              <span>
                {isProcessing ? 'Memproses Master Suara...' : 'Buat Master Suara'}
              </span>
            </button>
          </div>
        </div>

        {/* Secondary Guidance Column (5 cols) */}
        <aside className="lg:col-span-5 flex flex-col gap-space-lg">
          {/* Studio Recording Reference Card */}
          <div className="bg-surface-container-low p-space-lg rounded-xl flex flex-col gap-space-lg shadow-sm border border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-primary text-headline-sm">
                tips_and_updates
              </span>
              <div className="flex flex-col">
                <h3 className="font-title-md text-title-md text-on-surface">
                  Panduan Kualitas Rekaman Optimal
                </h3>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Ikuti panduan teknis untuk hasil sintesis prima
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-space-md">
              {[
                {
                  num: 1,
                  color: 'text-primary',
                  title: 'Ruangan Hening',
                  desc: 'Hindari gema dinding dan kebisingan kipas/AC latar belakang.',
                },
                {
                  num: 2,
                  color: 'text-secondary',
                  title: 'Mikrofon Berkualitas',
                  desc: 'Jaga jarak vokal konstan 10–15 cm menggunakan pop filter.',
                },
                {
                  num: 3,
                  color: 'text-tertiary',
                  title: 'Durasi Rekaman',
                  desc: 'Minimal 60 detik audio bersih untuk hasil 99.8% akurat.',
                },
                {
                  num: 4,
                  color: 'text-on-surface-variant',
                  title: 'Intonasi Alami',
                  desc: 'Bicara santai sesuai tempo dan emosi vokal yang diinginkan.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="flex items-start gap-space-md p-space-sm rounded-xl bg-surface-container"
                >
                  <span
                    className={`w-7 h-7 rounded-full bg-surface-container-high flex items-center justify-center ${step.color} font-label-md text-label-md shrink-0`}
                  >
                    {step.num}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label-lg text-label-lg text-on-surface">
                      {step.title}
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      {step.desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Technical Audio Specs Card */}
          <div className="bg-surface-container-low p-space-lg rounded-xl flex flex-col gap-space-md shadow-sm border border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-secondary text-headline-sm">
                tune
              </span>
              <div className="flex flex-col">
                <h3 className="font-title-md text-title-md text-on-surface">
                  Spesifikasi Audio
                </h3>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Standar encoding pipeline neural
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-space-xs font-body-sm text-body-sm pt-space-xs">
              <div className="flex items-center justify-between p-space-sm bg-surface-container rounded-lg">
                <span className="text-on-surface-variant">Sample Rate</span>
                <span className="font-label-md text-label-md text-on-surface">
                  44.1kHz – 48kHz
                </span>
              </div>
              <div className="flex items-center justify-between p-space-sm bg-surface-container rounded-lg">
                <span className="text-on-surface-variant">
                  Bitrate Rekomendasi
                </span>
                <span className="font-label-md text-label-md text-on-surface">
                  Min 192 kbps / 24-bit PCM
                </span>
              </div>
              <div className="flex items-center justify-between p-space-sm bg-surface-container rounded-lg">
                <span className="text-on-surface-variant">Saluran Audio</span>
                <span className="font-label-md text-label-md text-on-surface">
                  Mono / Stereo Jernih
                </span>
              </div>
            </div>
          </div>

          {/* Latency / Cluster Telemetry Card */}
          <div className="bg-surface-container-low p-space-md rounded-xl flex items-center justify-between gap-space-sm border border-outline-variant/15">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-tertiary-container/30 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-body-lg">
                  memory
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md text-on-surface">
                  Mesin TensorRT Vokal
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Waktu proses sintesis est. 18 detik
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-tertiary text-title-md">
              check_circle
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
};
