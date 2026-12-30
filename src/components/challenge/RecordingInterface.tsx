"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  ChevronDown,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Square,
  X,
} from "lucide-react";
import type { ChallengeRecordingData } from "@/lib/challenge-config";

interface RecordingInterfaceProps {
  onRecordingComplete: (data: ChallengeRecordingData) => void;
  onInteractionStateChange?: (interacting: boolean) => void;
  onRecorderStateChange?: (state: RecorderState) => void;
  onMicMenuOpenChange?: (open: boolean) => void;
}

type RecorderState = "idle" | "recording" | "paused";
type CameraStatus = "requesting" | "ready" | "audio-only" | "mock";

interface MediaDeviceOption {
  deviceId: string;
  label: string;
}

const BAR_COUNT = 18;
const PREFERRED_MIC_STORAGE_KEY = "scrolio_preferred_mic_id";
const PREFERRED_CAM_STORAGE_KEY = "scrolio_preferred_cam_id";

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

function describeMediaError(err: unknown, target: "camera" | "mic"): string {
  const name =
    err && typeof err === "object" && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";

  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return target === "camera"
      ? "Izin kamera ditolak browser. Kamu tetap bisa melanjutkan dengan mikrofon."
      : "Izin mikrofon ditolak browser. Izinkan akses mikrofon pada pengaturan situs lalu coba lagi.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return target === "camera"
      ? "Kamera sedang digunakan aplikasi lain."
      : "Mikrofon sedang digunakan aplikasi lain. Pilih perangkat mikrofon berbeda.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return target === "camera"
      ? "Perangkat kamera tidak ditemukan."
      : "Perangkat mikrofon tidak ditemukan.";
  }
  return target === "camera"
    ? "Kamera tidak dapat dibuka otomatis."
    : "Mikrofon belum aktif. Klik segarkan atau pilih perangkat lain.";
}

function getIdealVideoDimensions(): {
  width: ConstrainULong;
  height: ConstrainULong;
} {
  if (typeof window !== "undefined" && window.innerWidth < 640) {
    return { width: { ideal: 720 }, height: { ideal: 960 } };
  }
  return { width: { ideal: 1280 }, height: { ideal: 720 } };
}

function stopStreamTracks(stream: MediaStream | null) {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {}
  });
}

/**
 * Stage 3 Speaking Interface:
 * - Video is strictly LIVE PREVIEW ONLY (never recorded or saved).
 * - Top-left Camera icon button toggles live camera preview ON / OFF at any time.
 * - Single Microphone icon button opens a clean popover for microphone selection & live level.
 * - No "Suara Terdeteksi" notification banner.
 * - Audio-only MediaRecorder produces clean compact audio for AI Speech-to-Text evaluation.
 */
export function RecordingInterface({
  onRecordingComplete,
  onInteractionStateChange,
  onRecorderStateChange,
  onMicMenuOpenChange,
}: RecordingInterfaceProps) {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("requesting");
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [status, setStatus] = useState<RecorderState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [bars, setBars] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, () => 18)
  );

  // Audio input devices + popover settings state
  const [audioDevices, setAudioDevices] = useState<MediaDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [selectedVideoId, setSelectedVideoId] = useState<string>("");
  const [switchingDevice, setSwitchingDevice] = useState(false);
  const [micMenuOpen, setMicMenuOpen] = useState(false);

  const [micLevel, setMicLevel] = useState(0); // 0..100 live RMS meter
  const [audioTrackMuted, setAudioTrackMuted] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const micMenuContainerRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamReqIdRef = useRef<number>(0);

  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const rafMeterRef = useRef<number | null>(null);

  const elapsedRef = useRef<number>(0);
  const hadVoiceDuringRecordingRef = useRef<boolean>(false);
  const statusRef = useRef<RecorderState>("idle");
  const cameraEnabledRef = useRef<boolean>(true);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    statusRef.current = status;
    onInteractionStateChange?.(status === "recording");
    onRecorderStateChange?.(status);
  }, [status, onInteractionStateChange, onRecorderStateChange]);

  useEffect(() => {
    onMicMenuOpenChange?.(micMenuOpen);
  }, [micMenuOpen, onMicMenuOpenChange]);

  useEffect(() => {
    cameraEnabledRef.current = cameraEnabled;
  }, [cameraEnabled]);

  useEffect(() => {
    return () => {
      onInteractionStateChange?.(false);
    };
  }, [onInteractionStateChange]);

  // Close microphone settings popover on outside click
  useEffect(() => {
    if (!micMenuOpen) return;
    function handleOutside(e: PointerEvent) {
      if (
        micMenuContainerRef.current &&
        !micMenuContainerRef.current.contains(e.target as Node)
      ) {
        setMicMenuOpen(false);
      }
    }
    window.addEventListener("pointerdown", handleOutside);
    return () => window.removeEventListener("pointerdown", handleOutside);
  }, [micMenuOpen]);

  const resumeAudioContext = useCallback(async () => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state === "closed") return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {}
    }
  }, []);

  useEffect(() => {
    const handleGesture = () => {
      void resumeAudioContext();
    };
    window.addEventListener("pointerdown", handleGesture, { passive: true });
    window.addEventListener("keydown", handleGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, [resumeAudioContext]);

  const attachVideoElement = useCallback((stream: MediaStream | null) => {
    const video = videoRef.current;
    if (!video) return;

    if (!stream || stream.getVideoTracks().length === 0) {
      video.srcObject = null;
      return;
    }

    video.muted = true;
    video.playsInline = true;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  }, []);

  const attachAnalyser = useCallback((stream: MediaStream) => {
    try {
      const audioTracks = stream
        .getAudioTracks()
        .filter((t) => t.readyState === "live");
      if (audioTracks.length === 0) {
        analyserRef.current = null;
        return;
      }

      const primaryTrack = audioTracks[0];
      primaryTrack.enabled = true;
      setAudioTrackMuted(Boolean(primaryTrack.muted));

      primaryTrack.onmute = () => {
        if (mountedRef.current) setAudioTrackMuted(true);
      };
      primaryTrack.onunmute = () => {
        if (mountedRef.current) setAudioTrackMuted(false);
      };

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
        sourceNodeRef.current = null;
      }
      if (analyserRef.current) {
        try {
          analyserRef.current.disconnect();
        } catch {}
        analyserRef.current = null;
      }
      if (silentGainRef.current) {
        try {
          silentGainRef.current.disconnect();
        } catch {}
        silentGainRef.current = null;
      }

      const audioOnlyStream = new MediaStream(audioTracks);
      const source = ctx.createMediaStreamSource(audioOnlyStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.35;

      // Silent 0-gain sink keeps Chromium WebAudio pulling live mic frames cleanly
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      source.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(ctx.destination);

      sourceNodeRef.current = source;
      analyserRef.current = analyser;
      silentGainRef.current = silentGain;

      ctx.resume().catch(() => {});
    } catch {}
  }, []);

  const refreshMediaDevices = useCallback(
    async (activeAudioId?: string, activeVideoId?: string) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.enumerateDevices
      ) {
        return;
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!mountedRef.current) return;

        const audioInputs = devices
          .filter((d) => d.kind === "audioinput")
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label?.trim() || `Mikrofon ${idx + 1}`,
          }));

        setAudioDevices(audioInputs);

        if (
          activeAudioId &&
          audioInputs.some((d) => d.deviceId === activeAudioId)
        ) {
          setSelectedDeviceId(activeAudioId);
        } else if (audioInputs.length > 0) {
          setSelectedDeviceId((prev) =>
            prev && audioInputs.some((d) => d.deviceId === prev)
              ? prev
              : audioInputs[0].deviceId
          );
        }

        if (activeVideoId) {
          setSelectedVideoId(activeVideoId);
        }
      } catch {}
    },
    []
  );

  const openMediaStream = useCallback(
    async (opts?: {
      audioDeviceId?: string;
      videoDeviceId?: string;
      includeVideo?: boolean;
      retryOnBusy?: boolean;
    }) => {
      const reqId = ++streamReqIdRef.current;
      const wantVideo = opts?.includeVideo ?? cameraEnabledRef.current;

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraStatus("mock");
        setMicError("Browser ini tidak mendukung akses kamera/mikrofon.");
        return;
      }

      setMicError(null);

      const hadLiveVideo = Boolean(
        streamRef.current
          ?.getVideoTracks()
          .some((t) => t.readyState === "live")
      );
      if (streamRef.current) {
        stopStreamTracks(streamRef.current);
        streamRef.current = null;
        attachVideoElement(null);
        if (hadLiveVideo) {
          await new Promise((resolve) => window.setTimeout(resolve, 100));
        }
      }

      if (reqId !== streamReqIdRef.current || !mountedRef.current) return;

      const audioConstraint: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(opts?.audioDeviceId
          ? { deviceId: { ideal: opts.audioDeviceId } }
          : {}),
      };

      const videoConstraint: MediaTrackConstraints = {
        ...getIdealVideoDimensions(),
        ...(opts?.videoDeviceId
          ? { deviceId: { ideal: opts.videoDeviceId } }
          : { facingMode: "user" }),
      };

      let acquiredStream: MediaStream | null = null;
      let lastMicErr: unknown = null;

      if (!wantVideo) {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraint,
          });
        } catch {
          try {
            acquiredStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
            });
          } catch (eAudio) {
            lastMicErr = eAudio;
          }
        }
      } else {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: audioConstraint,
          });
        } catch (err1) {
          const errName =
            err1 && typeof err1 === "object" && "name" in err1
              ? String((err1 as { name?: unknown }).name)
              : "";
          if (
            (errName === "NotReadableError" || errName === "AbortError") &&
            opts?.retryOnBusy !== false
          ) {
            await new Promise((resolve) => window.setTimeout(resolve, 350));
            if (reqId !== streamReqIdRef.current || !mountedRef.current) return;
            try {
              acquiredStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true,
              });
            } catch {}
          }

          if (!acquiredStream) {
            let sepAudio: MediaStream | null = null;
            let sepVideo: MediaStream | null = null;
            try {
              sepAudio = await navigator.mediaDevices.getUserMedia({
                audio: audioConstraint,
              });
            } catch {
              try {
                sepAudio = await navigator.mediaDevices.getUserMedia({
                  audio: true,
                });
              } catch (eAudio) {
                lastMicErr = eAudio;
              }
            }
            try {
              sepVideo = await navigator.mediaDevices.getUserMedia({
                video: true,
              });
            } catch {}
            const combined = [
              ...(sepVideo ? sepVideo.getVideoTracks() : []),
              ...(sepAudio ? sepAudio.getAudioTracks() : []),
            ];
            if (combined.length > 0) {
              acquiredStream = new MediaStream(combined);
            }
          }
        }
      }

      if (reqId !== streamReqIdRef.current || !mountedRef.current) {
        stopStreamTracks(acquiredStream);
        return;
      }

      if (!acquiredStream) {
        setCameraStatus("mock");
        setMicError(describeMediaError(lastMicErr, "mic"));
        await refreshMediaDevices();
        return;
      }

      const liveVideoTracks = acquiredStream
        .getVideoTracks()
        .filter((t) => t.readyState === "live");
      const liveAudioTracks = acquiredStream
        .getAudioTracks()
        .filter((t) => t.readyState === "live");

      streamRef.current = acquiredStream;

      if (liveAudioTracks.length > 0) {
        attachAnalyser(acquiredStream);
      } else {
        setMicError(describeMediaError(lastMicErr, "mic"));
      }

      if (wantVideo && liveVideoTracks.length > 0) {
        setCameraStatus("ready");
        attachVideoElement(acquiredStream);
      } else {
        setCameraStatus("audio-only");
        attachVideoElement(null);
      }

      const activeAudioId = liveAudioTracks[0]?.getSettings()?.deviceId;
      const activeVideoId = liveVideoTracks[0]?.getSettings()?.deviceId;
      await refreshMediaDevices(activeAudioId, activeVideoId);
    },
    [attachAnalyser, attachVideoElement, refreshMediaDevices]
  );

  // Initial open on mount
  useEffect(() => {
    mountedRef.current = true;
    let savedMicId = "";
    let savedCamId = "";
    try {
      savedMicId = window.localStorage.getItem(PREFERRED_MIC_STORAGE_KEY) || "";
      savedCamId = window.localStorage.getItem(PREFERRED_CAM_STORAGE_KEY) || "";
    } catch {}

    void openMediaStream({
      audioDeviceId: savedMicId || undefined,
      videoDeviceId: savedCamId || undefined,
      includeVideo: true,
    });

    function handleDeviceChange() {
      const activeAudioId =
        streamRef.current?.getAudioTracks()[0]?.getSettings()?.deviceId;
      const activeVideoId =
        streamRef.current?.getVideoTracks()[0]?.getSettings()?.deviceId;
      void refreshMediaDevices(activeAudioId, activeVideoId);
    }

    navigator.mediaDevices?.addEventListener?.(
      "devicechange",
      handleDeviceChange
    );

    return () => {
      mountedRef.current = false;
      streamReqIdRef.current += 1;
      navigator.mediaDevices?.removeEventListener?.(
        "devicechange",
        handleDeviceChange
      );
      if (rafMeterRef.current !== null) {
        window.cancelAnimationFrame(rafMeterRef.current);
        rafMeterRef.current = null;
      }
      if (
        audioRecorderRef.current &&
        audioRecorderRef.current.state !== "inactive"
      ) {
        try {
          audioRecorderRef.current.stop();
        } catch {}
      }
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
      sourceNodeRef.current = null;
      silentGainRef.current = null;
    };
  }, [openMediaStream, refreshMediaDevices]);

  useEffect(() => {
    if (cameraStatus === "ready" && cameraEnabled && streamRef.current) {
      attachVideoElement(streamRef.current);
    }
  }, [cameraStatus, cameraEnabled, attachVideoElement]);

  // Toggle live camera preview ON / OFF cleanly without interrupting microphone or audio recording!
  async function handleToggleCamera() {
    if (switchingDevice) return;

    if (cameraEnabled && cameraStatus === "ready") {
      // Turn camera preview OFF (stop only video tracks; keep audio live!)
      setCameraEnabled(false);
      if (streamRef.current) {
        streamRef.current.getVideoTracks().forEach((t) => {
          streamRef.current?.removeTrack(t);
          try {
            t.stop();
          } catch {}
        });
      }
      attachVideoElement(null);
      setCameraStatus(
        streamRef.current && streamRef.current.getAudioTracks().length > 0
          ? "audio-only"
          : "mock"
      );
      return;
    }

    // Turn camera preview ON (acquire video track cleanly and attach to live preview)
    setCameraEnabled(true);
    setSwitchingDevice(true);
    try {
      const newVideoStream = await navigator.mediaDevices.getUserMedia({
        video: selectedVideoId
          ? { deviceId: { ideal: selectedVideoId }, ...getIdealVideoDimensions() }
          : { facingMode: "user", ...getIdealVideoDimensions() },
      });
      const videoTracks = newVideoStream.getVideoTracks();
      const existingAudioTracks = streamRef.current
        ? streamRef.current.getAudioTracks().filter((t) => t.readyState === "live")
        : [];
      const combined = new MediaStream([...videoTracks, ...existingAudioTracks]);
      streamRef.current = combined;
      setCameraStatus("ready");
      attachVideoElement(combined);
    } catch {
      setCameraEnabled(false);
      setCameraStatus(
        streamRef.current && streamRef.current.getAudioTracks().length > 0
          ? "audio-only"
          : "mock"
      );
    } finally {
      setSwitchingDevice(false);
    }
  }

  // Switch microphone device cleanly (keeps live video preview untouched!)
  async function handleSelectAudioDevice(nextDeviceId: string) {
    if (status !== "idle" || switchingDevice || !nextDeviceId) return;
    setSwitchingDevice(true);
    setMicError(null);
    setSelectedDeviceId(nextDeviceId);

    try {
      window.localStorage.setItem(PREFERRED_MIC_STORAGE_KEY, nextDeviceId);
    } catch {}

    await resumeAudioContext();

    try {
      const currentStream = streamRef.current;
      const existingVideoTracks = currentStream
        ? currentStream.getVideoTracks().filter((t) => t.readyState === "live")
        : [];

      let newAudioStream: MediaStream;
      try {
        newAudioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: nextDeviceId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        newAudioStream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { ideal: nextDeviceId } },
        });
      }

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

      if (cameraEnabled && existingVideoTracks.length > 0) {
        attachVideoElement(combined);
        setCameraStatus("ready");
      } else {
        setCameraStatus("audio-only");
      }

      attachAnalyser(combined);
    } catch (err) {
      setMicError(describeMediaError(err, "mic"));
    } finally {
      setSwitchingDevice(false);
    }
  }

  // Live 32-bit Float RMS meter + recording waveform
  useEffect(() => {
    if (cameraStatus === "requesting" || cameraStatus === "mock") {
      setMicLevel(0);
      return;
    }

    let phase = 0;
    let floatBuf = new Float32Array(2048);
    let byteBuf = new Uint8Array(2048);

    function tick() {
      phase += 0.16;
      const analyser = analyserRef.current;
      const ctx = audioCtxRef.current;

      if (analyser && ctx && ctx.state === "running") {
        if (floatBuf.length !== analyser.fftSize) {
          floatBuf = new Float32Array(analyser.fftSize);
          byteBuf = new Uint8Array(analyser.fftSize);
        }

        let sumSq = 0;
        let peak = 0;

        if (typeof analyser.getFloatTimeDomainData === "function") {
          analyser.getFloatTimeDomainData(floatBuf);
          for (let i = 0; i < floatBuf.length; i++) {
            const v = floatBuf[i];
            const abs = v < 0 ? -v : v;
            if (abs > peak) peak = abs;
            sumSq += v * v;
          }
        } else {
          analyser.getByteTimeDomainData(byteBuf);
          for (let i = 0; i < byteBuf.length; i++) {
            const v = (byteBuf[i] - 128) / 128;
            const abs = v < 0 ? -v : v;
            if (abs > peak) peak = abs;
            sumSq += v * v;
          }
        }

        const rms = Math.sqrt(sumSq / floatBuf.length);
        const levelPct =
          rms < 0.0012
            ? 0
            : Math.min(
                100,
                Math.round(Math.pow(Math.min(1, rms * 14), 0.72) * 100)
              );

        setMicLevel(levelPct);

        if ((rms > 0.0035 || peak > 0.018) && statusRef.current === "recording") {
          hadVoiceDuringRecordingRef.current = true;
        }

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

  // Recording timer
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

  // AUDIO-ONLY Recording (video is strictly live preview and NEVER saved!)
  async function handleStartRecording() {
    await resumeAudioContext();
    setMicMenuOpen(false);
    setMicError(null);
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    hadVoiceDuringRecordingRef.current = false;
    audioChunksRef.current = [];

    let stream = streamRef.current;
    let audioTracks = stream
      ? stream.getAudioTracks().filter((t) => t.readyState === "live")
      : [];

    if (audioTracks.length === 0) {
      await openMediaStream({
        audioDeviceId: selectedDeviceId || undefined,
        videoDeviceId: selectedVideoId || undefined,
        includeVideo: cameraEnabled,
      });
      await resumeAudioContext();
      stream = streamRef.current;
      audioTracks = stream
        ? stream.getAudioTracks().filter((t) => t.readyState === "live")
        : [];
    }

    if (
      stream &&
      audioTracks.length > 0 &&
      typeof MediaRecorder !== "undefined"
    ) {
      try {
        audioTracks.forEach((t) => {
          t.enabled = true;
        });

        const selectedLabel =
          audioDevices.find((d) => d.deviceId === selectedDeviceId)?.label ||
          audioTracks[0]?.label ||
          "Mikrofon";

        // Strictly audio-only MediaRecorder (no video recorded or saved)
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

        audioRec.onstop = () => {
          const audioMime =
            audioRec.mimeType || preferredAudioMime || "audio/webm";
          const audioBlob = new Blob(audioChunksRef.current, {
            type: audioMime,
          });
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
        setStatus("recording");
        return;
      } catch {
        setMicError(
          "Gagal memulai perekaman mikrofon. Pilih perangkat mikrofon lain lalu coba lagi."
        );
      }
    }

    setStatus("recording");
  }

  function handlePause() {
    if (status !== "recording") return;
    if (audioRecorderRef.current?.state === "recording") {
      audioRecorderRef.current.pause();
    }
    setStatus("paused");
  }

  function handleResume() {
    if (status !== "paused") return;
    void resumeAudioContext();
    if (audioRecorderRef.current?.state === "paused") {
      audioRecorderRef.current.resume();
    }
    setStatus("recording");
  }

  function handleStop() {
    if (status === "idle") return;
    setStatus("idle");

    if (
      audioRecorderRef.current &&
      audioRecorderRef.current.state !== "inactive"
    ) {
      audioRecorderRef.current.stop();
      return;
    }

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
  const isCameraShowing = cameraEnabled && cameraStatus === "ready";

  return (
    <div
      onPointerDown={() => {
        void resumeAudioContext();
      }}
      className="flex-1 min-h-0 rounded-[22px] sm:rounded-[24px] border border-border-gray bg-pure-white shadow-card p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4"
    >
      {/* Live Camera Preview Viewport (Preview ONLY — video is never saved; vertical flex-fill on mobile, 16:9 on desktop) */}
      <div className="relative flex-1 min-h-0 w-full max-w-[340px] mx-auto sm:flex-none sm:max-w-none sm:aspect-video rounded-[18px] sm:rounded-[20px] overflow-hidden bg-deep-charcoal flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={(e) => {
            e.currentTarget.play().catch(() => {});
          }}
          className={`w-full h-full object-cover -scale-x-100 ${
            isCameraShowing ? "block" : "hidden"
          }`}
        />

        {/* Top-Left Camera ON/OFF Toggle Button */}
        <button
          type="button"
          disabled={switchingDevice}
          onClick={() => void handleToggleCamera()}
          aria-label={isCameraShowing ? "Matikan kamera" : "Nyalakan kamera"}
          title={isCameraShowing ? "Matikan kamera" : "Nyalakan kamera"}
          className={`absolute top-3.5 left-3.5 z-20 w-10 h-10 rounded-full backdrop-blur-sm border flex items-center justify-center transition-all ${
            isCameraShowing
              ? "bg-deep-charcoal/65 border-pure-white/20 text-pure-white hover:bg-deep-charcoal/85"
              : "bg-secondary-coral border-secondary-coral text-deep-charcoal hover:brightness-95"
          }`}
        >
          {isCameraShowing ? (
            <Camera className="w-4 h-4" />
          ) : (
            <CameraOff className="w-4 h-4" />
          )}
        </button>

        {/* Top-Right Recording Timer Overlay */}
        {status !== "idle" && (
          <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-deep-charcoal/80 backdrop-blur-sm border border-pure-white/15 text-pure-white font-mono text-sm font-semibold tabular-nums">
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

        {cameraStatus === "requesting" && (
          <div className="flex flex-col items-center gap-3 text-pure-white/80">
            <Camera className="w-10 h-10 animate-pulse text-mint-accent" />
          </div>
        )}

        {!isCameraShowing && cameraStatus !== "requesting" && (
          <div className="flex flex-col items-center gap-3 px-4 text-center">
            <div className="w-24 h-24 rounded-full bg-pure-white p-4 border-2 border-secondary-soft flex items-center justify-center shadow-sm">
              <img
                src="/images/bibi.svg"
                alt="Bibi — Speaking"
                width={64}
                height={42}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        )}

        {/* Live Audio Waveform Overlay while Recording */}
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

      {/* Inline Critical Mic Error Only (no "Suara Terdeteksi" banner!) */}
      {(micError || (audioTrackMuted && hasLiveMic)) && (
        <div className="rounded-[12px] border border-secondary-coral/40 bg-secondary-soft px-3 py-2 flex items-start gap-2 text-xs font-medium text-secondary-coral-dark">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {micError ||
              "Mikrofon sedang dalam kondisi mute di sistem. Buka pengaturan mikrofon untuk memilih input lain."}
          </span>
        </div>
      )}

      {/* Clean Controls Bar: Single Mic Settings Icon Button + Start / Pause / Stop */}
      <div
        data-tour="recording-controls-bar"
        className="relative shrink-0 flex items-center justify-center gap-3"
      >
        {/* Single Microphone Settings Icon Button + Popover */}
        <div ref={micMenuContainerRef} className="relative">
          <button
            type="button"
            data-tour="recording-mic-btn"
            onClick={() => {
              void resumeAudioContext();
              setMicMenuOpen((o) => !o);
            }}
            aria-expanded={micMenuOpen}
            aria-label="Pengaturan Mikrofon"
            title="Pengaturan Mikrofon"
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all ${
              micMenuOpen
                ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                : !hasLiveMic || audioTrackMuted
                ? "border-secondary-coral/60 bg-secondary-soft text-secondary-coral-dark"
                : "border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal"
            }`}
          >
            {hasLiveMic && !audioTrackMuted ? (
              <Mic className="w-5 h-5" />
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </button>

          {/* Popover Mic Settings Panel (opens when Mic icon is clicked) */}
          {micMenuOpen && (
            <div className="absolute bottom-14 -left-4 sm:left-1/2 sm:-translate-x-1/2 z-40 w-[min(18rem,calc(100vw-3rem))] sm:w-72 rounded-[18px] border border-border-gray bg-pure-white shadow-xl p-3.5 flex flex-col gap-3 animate-reward-pop">
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline font-extrabold text-xs text-deep-charcoal">
                  Pengaturan Mikrofon
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={status !== "idle" || switchingDevice}
                    onClick={() => {
                      void resumeAudioContext();
                      void openMediaStream({
                        audioDeviceId: selectedDeviceId || undefined,
                        videoDeviceId: selectedVideoId || undefined,
                        includeVideo: cameraEnabled,
                      });
                    }}
                    title="Segarkan mikrofon"
                    aria-label="Segarkan mikrofon"
                    className="w-7 h-7 rounded-[8px] border border-border-gray hover:bg-light-gray text-muted-ink flex items-center justify-center disabled:opacity-45"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        switchingDevice ? "animate-spin" : ""
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMicMenuOpen(false)}
                    aria-label="Tutup pengaturan mikrofon"
                    className="w-7 h-7 rounded-[8px] hover:bg-light-gray text-muted-ink flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative w-full">
                <Mic className="w-3.5 h-3.5 text-primary-indigo absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Pilih perangkat input mikrofon"
                  disabled={
                    status !== "idle" ||
                    switchingDevice ||
                    audioDevices.length === 0
                  }
                  value={selectedDeviceId}
                  onChange={(e) => void handleSelectAudioDevice(e.target.value)}
                  className="w-full appearance-none pl-8 pr-7 py-2 rounded-[10px] border border-border-gray bg-light-gray/40 font-headline font-bold text-xs text-deep-charcoal truncate focus:outline-none focus:border-primary-indigo disabled:opacity-60 cursor-pointer"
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

              {/* Clean Live Input Level Bar (without "Suara Terdeteksi" notification) */}
              {hasLiveMic ? (
                <div className="flex items-center gap-2">
                  <div
                    aria-label="Level input mikrofon"
                    className="flex-1 h-2 rounded-full bg-light-gray border border-border-gray/80 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-primary-indigo transition-[width] duration-75"
                      style={{ width: `${Math.max(micLevel, 3)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-bold text-muted-ink tabular-nums w-7 text-right">
                    {micLevel}%
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void resumeAudioContext();
                    void openMediaStream({ includeVideo: cameraEnabled });
                  }}
                  className="w-full py-2 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors"
                >
                  Aktifkan Mikrofon
                </button>
              )}
            </div>
          )}
        </div>

        {/* Main Record / Pause / Stop Controls */}
        {status === "idle" ? (
          <button
            type="button"
            data-tour="recording-start-btn"
            onClick={() => void handleStartRecording()}
            disabled={switchingDevice}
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
              data-tour="recording-stop-btn"
              onClick={handleStop}
              aria-label="Hentikan rekaman"
              title="Hentikan rekaman"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-secondary-coral hover:bg-secondary-coral-dark text-deep-charcoal font-headline font-extrabold text-sm border-b-4 border-secondary-coral-dark active:translate-y-0.5 transition-all"
            >
              <Square className="w-4 h-4 fill-deep-charcoal" />
              <span>Selesai</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
