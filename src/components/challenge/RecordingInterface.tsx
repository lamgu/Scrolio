"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Square,
  Video,
} from "lucide-react";
import type { ChallengeRecordingData } from "@/lib/challenge-config";

interface RecordingInterfaceProps {
  onRecordingComplete: (data: ChallengeRecordingData) => void;
  onInteractionStateChange?: (interacting: boolean) => void;
}

type RecorderState = "idle" | "recording" | "paused";
type CameraStatus = "requesting" | "ready" | "audio-only" | "mock";

interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

const BAR_COUNT = 18;
const PREFERRED_MIC_STORAGE_KEY = "scrolio_preferred_mic_id";

function formatElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

function pickSupportedVideoMime(): string {
  if (typeof MediaRecorder === "undefined") return "video/webm";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

export function RecordingInterface({
  onRecordingComplete,
  onInteractionStateChange,
}: RecordingInterfaceProps) {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("requesting");
  const [status, setStatus] = useState<RecorderState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [bars, setBars] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, () => 18)
  );

  // Microphone device selection & live voice detection state
  const [audioDevices, setAudioDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [switchingMic, setSwitchingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0); // 0..100 live RMS meter
  const [voiceActive, setVoiceActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const previewChunksRef = useRef<Blob[]>([]);
  const audioChunksRef = useRef<Blob[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafMeterRef = useRef<number | null>(null);

  const elapsedRef = useRef<number>(0);
  const lastVoiceDetectedMsRef = useRef<number>(0);
  const hadVoiceDuringRecordingRef = useRef<boolean>(false);
  const statusRef = useRef<RecorderState>("idle");

  useEffect(() => {
    statusRef.current = status;
    onInteractionStateChange?.(status === "recording");
  }, [status, onInteractionStateChange]);

  useEffect(() => {
    return () => {
      onInteractionStateChange?.(false);
    };
  }, [onInteractionStateChange]);

  const attachAnalyser = useCallback((stream: MediaStream) => {
    try {
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }

      const ctx = audioCtxRef.current;
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {}
      }

      const audioOnlyStream = new MediaStream(audioTracks);
      const source = ctx.createMediaStreamSource(audioOnlyStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.45;
      source.connect(analyser);

      sourceNodeRef.current = source;
      analyserRef.current = analyser;
      ctx.resume().catch(() => {});
    } catch {
      // AudioContext might need user gesture; will resume on first click
    }
  }, []);

  const refreshAudioDevices = useCallback(async (activeTrackDeviceId?: string) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === "audioinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label?.trim() || `Mikrofon ${idx + 1}`,
        }));

      setAudioDevices(inputs);

      if (activeTrackDeviceId && inputs.some((d) => d.deviceId === activeTrackDeviceId)) {
        setSelectedDeviceId(activeTrackDeviceId);
      } else if (inputs.length > 0) {
        setSelectedDeviceId((prev) =>
          prev && inputs.some((d) => d.deviceId === prev)
            ? prev
            : inputs[0].deviceId
        );
      }
    } catch {
      // Ignore enumeration errors
    }
  }, []);

  const openMediaStream = useCallback(
    async (requestedAudioDeviceId?: string) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraStatus("mock");
        setMicError("Browser ini tidak mendukung akses mikrofon.");
        return;
      }

      setMicError(null);

      const audioConstraint: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(requestedAudioDeviceId
          ? { deviceId: { exact: requestedAudioDeviceId } }
          : {}),
      };

      // Stop old tracks cleanly before re-opening
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: audioConstraint,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        attachAnalyser(stream);
        setCameraStatus("ready");

        const activeAudioId = stream.getAudioTracks()[0]?.getSettings()?.deviceId;
        await refreshAudioDevices(activeAudioId);
      } catch {
        // Fallback: try audio-only with selected device, then generic audio: true
        try {
          let audioStream: MediaStream;
          try {
            audioStream = await navigator.mediaDevices.getUserMedia({
              audio: audioConstraint,
            });
          } catch {
            audioStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
            });
          }

          streamRef.current = audioStream;
          attachAnalyser(audioStream);
          setCameraStatus("audio-only");

          const activeAudioId =
            audioStream.getAudioTracks()[0]?.getSettings()?.deviceId;
          await refreshAudioDevices(activeAudioId);
        } catch {
          setCameraStatus("mock");
          setMicError(
            "Mikrofon belum diizinkan atau tidak terdeteksi. Izinkan akses mikrofon di browser lalu coba lagi."
          );
          await refreshAudioDevices();
        }
      }
    },
    [attachAnalyser, refreshAudioDevices]
  );

  // Initial open using saved preferred mic (if still connected)
  useEffect(() => {
    let cancelled = false;
    let savedMicId = "";
    try {
      savedMicId = window.localStorage.getItem(PREFERRED_MIC_STORAGE_KEY) || "";
    } catch {}

    openMediaStream(savedMicId || undefined).then(() => {
      if (cancelled && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    });

    function handleDeviceChange() {
      const activeId =
        streamRef.current?.getAudioTracks()[0]?.getSettings()?.deviceId;
      refreshAudioDevices(activeId);
    }

    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);

    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener?.(
        "devicechange",
        handleDeviceChange
      );
      if (rafMeterRef.current !== null) {
        window.cancelAnimationFrame(rafMeterRef.current);
      }
      if (
        previewRecorderRef.current &&
        previewRecorderRef.current.state !== "inactive"
      ) {
        try {
          previewRecorderRef.current.stop();
        } catch {}
      }
      if (
        audioRecorderRef.current &&
        audioRecorderRef.current.state !== "inactive"
      ) {
        try {
          audioRecorderRef.current.stop();
        } catch {}
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    };
  }, [openMediaStream, refreshAudioDevices]);

  // Re-attach video stream whenever video element mounts
  useEffect(() => {
    if (cameraStatus === "ready" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStatus]);

  // Switch microphone device cleanly (keeps video running if already active!)
  async function handleSelectDevice(nextDeviceId: string) {
    if (status !== "idle" || switchingMic || !nextDeviceId) return;
    setSwitchingMic(true);
    setMicError(null);
    setSelectedDeviceId(nextDeviceId);

    try {
      window.localStorage.setItem(PREFERRED_MIC_STORAGE_KEY, nextDeviceId);
    } catch {}

    audioCtxRef.current?.resume().catch(() => {});

    try {
      const currentStream = streamRef.current;
      const existingVideoTracks = currentStream
        ? currentStream.getVideoTracks().filter((t) => t.readyState === "live")
        : [];

      const newAudioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: { exact: nextDeviceId },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const newAudioTracks = newAudioStream.getAudioTracks();
      if (currentStream) {
        currentStream.getAudioTracks().forEach((t) => {
          currentStream.removeTrack(t);
          t.stop();
        });
      }

      const combined = new MediaStream([
        ...existingVideoTracks,
        ...newAudioTracks,
      ]);
      streamRef.current = combined;

      if (existingVideoTracks.length > 0 && videoRef.current) {
        videoRef.current.srcObject = combined;
        videoRef.current.play().catch(() => {});
        setCameraStatus("ready");
      } else {
        setCameraStatus("audio-only");
      }

      attachAnalyser(combined);
      lastVoiceDetectedMsRef.current = 0;
      setVoiceActive(false);
    } catch {
      setMicError(
        "Perangkat mikrofon yang dipilih tidak bisa dibuka. Coba pilih perangkat lain."
      );
    } finally {
      setSwitchingMic(false);
    }
  }

  // Always-on real-time RMS voice level meter + recording waveform!
  useEffect(() => {
    if (cameraStatus === "requesting" || cameraStatus === "mock") {
      setMicLevel(0);
      setVoiceActive(false);
      return;
    }

    let phase = 0;
    const timeData = new Uint8Array(1024);

    function tick() {
      phase += 0.16;
      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteTimeDomainData(timeData);

        // Compute RMS amplitude (0..1) — accurate real-time voice detection
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const normalized = (timeData[i] - 128) / 128;
          sumSq += normalized * normalized;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        // Scale human speech cleanly to 0..100
        const levelPct = Math.min(100, Math.round(rms * 380));
        setMicLevel(levelPct);

        const nowMs = Date.now();
        if (rms > 0.015) {
          lastVoiceDetectedMsRef.current = nowMs;
          if (statusRef.current === "recording") {
            hadVoiceDuringRecordingRef.current = true;
          }
        }
        setVoiceActive(nowMs - lastVoiceDetectedMsRef.current < 1400);

        if (statusRef.current === "recording") {
          setBars(
            Array.from({ length: BAR_COUNT }, (_, i) => {
              const envelope = Math.sin(((i + 0.5) / BAR_COUNT) * Math.PI);
              const jitter = 0.78 + 0.22 * Math.sin(phase + i * 0.7);
              const val = Math.round(18 + levelPct * 0.85 * envelope * jitter);
              return Math.max(16, Math.min(100, val));
            })
          );
        }
      }

      rafMeterRef.current = window.requestAnimationFrame(tick);
    }

    rafMeterRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafMeterRef.current !== null) {
        window.cancelAnimationFrame(rafMeterRef.current);
        rafMeterRef.current = null;
      }
    };
  }, [cameraStatus]);

  // Camera recording timer (runs when user presses Mulai)
  useEffect(() => {
    if (status !== "recording") return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        elapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  function unlockAudioAnalyser() {
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
  }

  function handleStartRecording() {
    unlockAudioAnalyser();
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    hadVoiceDuringRecordingRef.current = false;
    previewChunksRef.current = [];
    audioChunksRef.current = [];

    const stream = streamRef.current;
    const audioTracks = stream ? stream.getAudioTracks().filter((t) => t.readyState === "live") : [];

    if (
      stream &&
      audioTracks.length > 0 &&
      cameraStatus !== "mock" &&
      typeof MediaRecorder !== "undefined"
    ) {
      try {
        const hasVideo = cameraStatus === "ready" && stream.getVideoTracks().length > 0;
        const selectedLabel =
          audioDevices.find((d) => d.deviceId === selectedDeviceId)?.label ||
          audioTracks[0]?.label ||
          "Mikrofon";

        // 1. Dedicated pure audio-only MediaRecorder (compact, 100% compatible with Groq Whisper STT)
        const audioOnlyStream = new MediaStream(audioTracks);
        const preferredAudioMime = pickSupportedAudioMime();
        const audioRec = preferredAudioMime
          ? new MediaRecorder(audioOnlyStream, { mimeType: preferredAudioMime })
          : new MediaRecorder(audioOnlyStream);
        audioRecorderRef.current = audioRec;
        audioRec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        // 2. Preview MediaRecorder (video+audio when camera active, otherwise reuse audioRec!)
        if (hasVideo) {
          const preferredVideoMime = pickSupportedVideoMime();
          const previewRec = preferredVideoMime
            ? new MediaRecorder(stream, { mimeType: preferredVideoMime })
            : new MediaRecorder(stream);
          previewRecorderRef.current = previewRec;
          previewRec.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              previewChunksRef.current.push(ev.data);
            }
          };

          let previewDone = false;
          let audioDone = false;
          const tryFinalize = () => {
            if (!previewDone || !audioDone) return;
            const previewMime = previewRec.mimeType || preferredVideoMime || "video/webm";
            const audioMime = audioRec.mimeType || preferredAudioMime || "audio/webm";
            const previewBlob = new Blob(previewChunksRef.current, { type: previewMime });
            const audioBlob = new Blob(audioChunksRef.current, { type: audioMime });
            const mediaUrl = URL.createObjectURL(previewBlob);

            onRecordingComplete({
              mediaUrl,
              blob: previewBlob,
              mimeType: previewMime,
              audioBlob,
              audioMimeType: audioMime,
              voiceDetected: hadVoiceDuringRecordingRef.current,
              selectedMicLabel: selectedLabel,
              hasVideo: true,
              durationSeconds: Math.max(1, elapsedRef.current),
              isMock: false,
            });
          };

          previewRec.onstop = () => {
            previewDone = true;
            tryFinalize();
          };
          audioRec.onstop = () => {
            audioDone = true;
            tryFinalize();
          };

          previewRec.start(250);
          audioRec.start(250);
        } else {
          previewRecorderRef.current = null;
          audioRec.onstop = () => {
            const audioMime = audioRec.mimeType || preferredAudioMime || "audio/webm";
            const audioBlob = new Blob(audioChunksRef.current, { type: audioMime });
            const mediaUrl = URL.createObjectURL(audioBlob);

            onRecordingComplete({
              mediaUrl,
              blob: audioBlob,
              mimeType: audioMime,
              audioBlob,
              audioMimeType: audioMime,
              voiceDetected: hadVoiceDuringRecordingRef.current,
              selectedMicLabel: selectedLabel,
              hasVideo: false,
              durationSeconds: Math.max(1, elapsedRef.current),
              isMock: false,
            });
          };
          audioRec.start(250);
        }

        setStatus("recording");
        return;
      } catch {
        setMicError("Gagal memulai perekaman mikrofon. Coba pilih perangkat lain.");
      }
    }

    setStatus("recording");
  }

  function handlePause() {
    if (status !== "recording") return;
    if (previewRecorderRef.current?.state === "recording") {
      previewRecorderRef.current.pause();
    }
    if (audioRecorderRef.current?.state === "recording") {
      audioRecorderRef.current.pause();
    }
    setStatus("paused");
  }

  function handleResume() {
    if (status !== "paused") return;
    unlockAudioAnalyser();
    if (previewRecorderRef.current?.state === "paused") {
      previewRecorderRef.current.resume();
    }
    if (audioRecorderRef.current?.state === "paused") {
      audioRecorderRef.current.resume();
    }
    setStatus("recording");
  }

  function handleStop() {
    if (status === "idle") return;
    setStatus("idle");

    let stoppedReal = false;
    if (
      previewRecorderRef.current &&
      previewRecorderRef.current.state !== "inactive"
    ) {
      previewRecorderRef.current.stop();
      stoppedReal = true;
    }
    if (
      audioRecorderRef.current &&
      audioRecorderRef.current.state !== "inactive"
    ) {
      audioRecorderRef.current.stop();
      stoppedReal = true;
    }

    if (stoppedReal) return;

    onRecordingComplete({
      mediaUrl: null,
      mimeType: "audio/webm",
      voiceDetected: false,
      hasVideo: false,
      durationSeconds: Math.max(1, elapsedRef.current),
      isMock: true,
    });
  }

  const hasLiveMic = cameraStatus === "ready" || cameraStatus === "audio-only";

  return (
    <div
      onPointerDown={unlockAudioAnalyser}
      className="rounded-[24px] border border-border-gray bg-pure-white shadow-card p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Live Auto-Opened Camera Viewport */}
      <div className="relative w-full aspect-video rounded-[20px] overflow-hidden bg-deep-charcoal flex items-center justify-center">
        {cameraStatus === "ready" ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
        ) : cameraStatus === "requesting" ? (
          <div className="flex flex-col items-center gap-3 text-pure-white/80">
            <Camera className="w-10 h-10 animate-pulse text-mint-accent" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-24 h-24 rounded-full bg-pure-white p-4 border-2 border-primary-soft flex items-center justify-center shadow-sm">
              <img
                src="/images/Jupi.svg"
                alt="Jupi — Speaking"
                width={52}
                height={61}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pure-white/10 text-pure-white/85 text-xs font-headline font-bold">
              {cameraStatus === "audio-only" ? (
                <>
                  <Mic className="w-3.5 h-3.5 text-mint-accent" />
                  <span>Audio Aktif</span>
                </>
              ) : (
                <>
                  <CameraOff className="w-3.5 h-3.5 text-secondary-coral" />
                  <span>Mikrofon Tidak Aktif</span>
                </>
              )}
            </span>
          </div>
        )}

        {/* Camera Recording Timer Overlay */}
        {status !== "idle" && (
          <div className="absolute top-3.5 left-3.5 z-20 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-deep-charcoal/80 backdrop-blur-sm border border-pure-white/15 text-pure-white font-mono text-sm font-semibold tabular-nums">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                status === "recording"
                  ? "bg-secondary-coral animate-pulse"
                  : "bg-soft-yellow"
              }`}
            />
            <span>{status === "recording" ? "REC" : "PAUSED"}</span>
            <span>{formatElapsed(elapsedSeconds)}</span>
          </div>
        )}

        {/* Live Camera Status Icon Badge */}
        {cameraStatus === "ready" && (
          <div className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-deep-charcoal/65 backdrop-blur-sm text-mint-accent flex items-center justify-center">
            <Video className="w-4 h-4" />
          </div>
        )}

        {/* Live Audio Waveform Overlay at Bottom of Camera while Recording */}
        {status === "recording" && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-deep-charcoal/75 to-transparent flex items-end justify-center gap-1.5 pb-3.5 px-6"
          >
            {bars.map((h, i) => (
              <span
                key={i}
                className="w-1.5 rounded-full bg-mint-accent transition-all duration-100"
                style={{ height: `${Math.max(18, Math.round(h * 0.45))}%` }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Microphone Input Device Selector + Live Voice Detection Meter */}
      <div className="rounded-[16px] border border-border-gray bg-warm-cream/65 p-3 flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {/* Device Selector */}
          <div className="relative flex-1 min-w-0">
            {hasLiveMic ? (
              <Mic className="w-4 h-4 text-primary-indigo absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            ) : (
              <MicOff className="w-4 h-4 text-secondary-coral-dark absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}

            <select
              aria-label="Pilih perangkat input mikrofon"
              disabled={status !== "idle" || switchingMic || audioDevices.length === 0}
              value={selectedDeviceId}
              onChange={(e) => handleSelectDevice(e.target.value)}
              className="w-full appearance-none pl-9 pr-8 py-2 rounded-[12px] border border-border-gray bg-pure-white font-headline font-bold text-xs text-deep-charcoal truncate focus:outline-none focus:border-primary-indigo disabled:opacity-65 cursor-pointer"
            >
              {audioDevices.length === 0 ? (
                <option value="">Mikrofon belum terdeteksi</option>
              ) : (
                audioDevices.map((dev) => (
                  <option key={dev.deviceId} value={dev.deviceId}>
                    {dev.label}
                  </option>
                ))
              )}
            </select>

            <ChevronDown className="w-3.5 h-3.5 text-muted-ink absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Live Voice Status Badge or Retry Mic Access */}
          {hasLiveMic ? (
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-headline font-bold text-[11px] transition-colors ${
                  voiceActive
                    ? "bg-tertiary-soft text-mint-dark border border-mint-accent"
                    : "bg-pure-white text-muted-ink border border-border-gray"
                }`}
              >
                {voiceActive ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-mint-dark" />
                    <span>Suara Terdeteksi</span>
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-primary-indigo/60" />
                    <span>Coba Bicara</span>
                  </>
                )}
              </span>

              <button
                type="button"
                disabled={status !== "idle" || switchingMic}
                onClick={() => openMediaStream(selectedDeviceId || undefined)}
                title="Segarkan daftar mikrofon"
                aria-label="Segarkan daftar mikrofon"
                className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-primary-soft text-muted-ink hover:text-primary-indigo flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${switchingMic ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openMediaStream()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs shrink-0 transition-colors"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Aktifkan Mikrofon</span>
            </button>
          )}
        </div>

        {/* Live RMS Audio Level Bar (moves immediately when you speak!) */}
        {hasLiveMic && (
          <div className="flex items-center gap-2.5">
            <div
              aria-label="Level suara mikrofon"
              className="flex-1 h-2 rounded-full bg-pure-white border border-border-gray overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-75 ${
                  voiceActive ? "bg-mint-accent" : "bg-primary-indigo/40"
                }`}
                style={{ width: `${Math.max(micLevel, 3)}%` }}
              />
            </div>
            <span className="font-mono text-[10px] font-bold text-muted-ink tabular-nums w-8 text-right">
              {micLevel}%
            </span>
          </div>
        )}

        {micError && (
          <div className="flex items-start gap-2 text-[11px] font-medium text-secondary-coral-dark">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{micError}</span>
          </div>
        )}
      </div>

      {/* Clean Icon-Forward Camera Controls */}
      <div className="flex items-center justify-center gap-3">
        {status === "idle" ? (
          <button
            type="button"
            onClick={handleStartRecording}
            disabled={switchingMic}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all disabled:opacity-60"
          >
            <Play className="w-5 h-5 fill-pure-white" />
            <span>Mulai</span>
          </button>
        ) : (
          <>
            {status === "recording" ? (
              <button
                type="button"
                onClick={handlePause}
                aria-label="Jeda"
                title="Jeda"
                className="w-[52px] h-[52px] rounded-full border-2 border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal flex items-center justify-center transition-colors"
              >
                <Pause className="w-5 h-5 text-primary-indigo" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResume}
                aria-label="Lanjutkan"
                title="Lanjutkan"
                className="w-[52px] h-[52px] rounded-full bg-mint-accent hover:brightness-95 text-deep-charcoal border-b-4 border-mint-dark/30 flex items-center justify-center transition-all"
              >
                <Play className="w-5 h-5 fill-deep-charcoal ml-0.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleStop}
              aria-label="Hentikan rekaman"
              title="Hentikan rekaman"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal font-headline font-extrabold text-sm border-b-4 border-secondary-coral-dark active:translate-y-0.5 transition-all"
            >
              <Square className="w-4 h-4 fill-deep-charcoal" />
              <span>Stop</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
