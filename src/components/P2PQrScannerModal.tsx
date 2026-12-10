import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  X,
  Camera,
  SwitchCamera,
  ImagePlus,
  ScanLine,
  AlertCircle,
} from 'lucide-react';

export interface ParsedP2PQr {
  recipientQuery: string;
  amount?: string;
  note?: string;
}

export function buildP2PQrPayload(params: {
  userId: string;
  nickname?: string;
  amount?: string;
}): string {
  const url = new URL('nexa-p2p://pay');
  url.searchParams.set('uid', params.userId.trim());
  if (params.nickname?.trim()) {
    url.searchParams.set('name', params.nickname.trim().slice(0, 40));
  }
  const numAmt = parseFloat(String(params.amount || ''));
  if (Number.isFinite(numAmt) && numAmt > 0) {
    url.searchParams.set('amt', numAmt.toFixed(2));
  }
  return url.toString();
}

export function parseP2PQrPayload(rawText: string): ParsedP2PQr | null {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;

  // 1. Official Nexa P2P URI: nexa-p2p://pay?uid=...&amt=...
  if (trimmed.toLowerCase().startsWith('nexa-p2p://')) {
    try {
      const parsed = new URL(trimmed);
      const uid =
        parsed.searchParams.get('uid') ||
        parsed.searchParams.get('id') ||
        parsed.searchParams.get('phone') ||
        '';
      const amtRaw = parsed.searchParams.get('amt') || parsed.searchParams.get('amount') || '';
      const noteRaw = parsed.searchParams.get('note') || '';
      const cleanUid = uid.trim();
      if (cleanUid.length >= 3) {
        const amtNum = parseFloat(amtRaw);
        return {
          recipientQuery: cleanUid,
          amount: Number.isFinite(amtNum) && amtNum > 0 ? amtNum.toFixed(2) : undefined,
          note: noteRaw.trim() || undefined,
        };
      }
    } catch {}
  }

  // 2. JSON payload fallback
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      const candidate = String(obj?.uid || obj?.userId || obj?.phone || obj?.id || '').trim();
      if (candidate.length >= 3) {
        const amtNum = parseFloat(String(obj?.amt ?? obj?.amount ?? ''));
        return {
          recipientQuery: candidate,
          amount: Number.isFinite(amtNum) && amtNum > 0 ? amtNum.toFixed(2) : undefined,
          note: typeof obj?.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined,
        };
      }
    } catch {}
  }

  // 3. Plain User ID / 10-digit mobile / invite code fallback (reject unrelated web URLs)
  if (
    !/^https?:\/\//i.test(trimmed) &&
    !/^upi:\/\//i.test(trimmed) &&
    /^[a-zA-Z0-9_+-]{3,32}$/.test(trimmed)
  ) {
    return { recipientQuery: trimmed };
  }

  return null;
}

interface P2PQrScannerModalProps {
  onClose: () => void;
  onDecoded: (parsed: ParsedP2PQr) => void;
}

export const P2PQrScannerModal: React.FC<P2PQrScannerModalProps> = ({
  onClose,
  onDecoded,
}) => {
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [isStarting, setIsStarting] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanTsRef = useRef<number>(0);
  const hasDecodedRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {}
    }
  }, []);

  const handleDecodedRaw = useCallback(
    (raw: string): boolean => {
      const parsed = parseP2PQrPayload(raw);
      if (!parsed) {
        setScanFeedback('This is not a valid Nexa AI P2P QR code. Please scan a member P2P QR.');
        return false;
      }
      hasDecodedRef.current = true;
      stopCamera();
      onDecoded(parsed);
      return true;
    },
    [onDecoded, stopCamera]
  );

  const scanLoop = useCallback(
    (timestamp: number) => {
      if (hasDecodedRef.current) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        timestamp - lastScanTsRef.current >= 140
      ) {
        lastScanTsRef.current = timestamp;
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
        const width = Math.max(1, Math.round(video.videoWidth * scale));
        const height = Math.max(1, Math.round(video.videoHeight * scale));

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const result = jsQR(imageData.data, width, height, {
            inversionAttempts: 'attemptBoth',
          });
          if (result && result.data) {
            if (handleDecodedRaw(result.data)) {
              return;
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(scanLoop);
    },
    [handleDecodedRaw]
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      hasDecodedRef.current = false;
      setCameraError(null);
      setScanFeedback(null);
      setIsStarting(true);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setIsStarting(false);
        setCameraError(
          'Live camera is not available in this browser. You can upload a P2P QR image from your gallery below.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1080 },
              height: { ideal: 1080 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setIsStarting(false);
        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err: any) {
        stopCamera();
        setIsStarting(false);
        const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
        setCameraError(
          denied
            ? 'Camera permission was denied. Allow camera access in browser settings or upload a QR image below.'
            : 'Could not open camera. Please try again or upload a QR image from your gallery.'
        );
      }
    },
    [scanLoop, stopCamera]
  );

  useEffect(() => {
    startCamera(facing);
    return () => {
      stopCamera();
    };
  }, [facing, startCamera, stopCamera]);

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanFeedback(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setScanFeedback('Could not read the selected image.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, canvas.width, canvas.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (!result?.data) {
          setScanFeedback('No QR code detected in this image. Please choose a clear P2P QR screenshot.');
          return;
        }
        handleDecodedRaw(result.data);
      };
      img.onerror = () => {
        setScanFeedback('Invalid image file. Please select a valid PNG or JPG QR image.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700/80 text-white shadow-2xl overflow-hidden p-4 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/35 text-teal-300 flex items-center justify-center shrink-0">
              <ScanLine className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-extrabold truncate">Scan P2P QR Code</h4>
              <p className="text-[11px] text-slate-400 truncate">
                Point camera at receiver's Nexa AI QR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR Scanner"
            className="w-9 h-9 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden canvas used for real-time frame decoding */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Live Camera Viewfinder */}
        <div className="relative rounded-2xl overflow-hidden bg-black border border-teal-500/40 aspect-square">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${facing === 'user' ? 'scale-x-[-1]' : ''}`}
          />

          {/* QR Scan Frame Overlay */}
          {!cameraError && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative w-52 h-52 rounded-2xl shadow-[0_0_0_9999px_rgba(2,6,23,0.48)]">
                <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-teal-400 rounded-tl-xl" />
                <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-teal-400 rounded-tr-xl" />
                <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-teal-400 rounded-bl-xl" />
                <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-teal-400 rounded-br-xl" />
                <div className="absolute inset-x-3 top-1/2 h-0.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent animate-pulse" />
              </div>
            </div>
          )}

          {isStarting && !cameraError && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-2 text-xs text-slate-300 font-semibold">
              <Camera className="w-6 h-6 text-teal-400 animate-pulse" />
              <span>Opening camera...</span>
            </div>
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-slate-950/95 p-5 flex flex-col items-center justify-center text-center gap-2.5">
              <AlertCircle className="w-8 h-8 text-amber-400" />
              <p className="text-xs text-slate-300 leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => startCamera(facing)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
              >
                Retry Camera
              </button>
            </div>
          )}

          {!cameraError && (
            <button
              type="button"
              onClick={() => setFacing((prev) => (prev === 'environment' ? 'user' : 'environment'))}
              className="absolute top-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
              title="Switch camera"
            >
              <SwitchCamera className="w-3.5 h-3.5 text-teal-400" />
              <span>Flip</span>
            </button>
          )}
        </div>

        {scanFeedback && (
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{scanFeedback}</span>
          </div>
        )}

        {/* Upload QR Photo From Gallery Fallback */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUploadQrImage}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-teal-400 shrink-0" />
            <span>Gallery Upload</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="min-h-[44px] px-3 rounded-xl bg-slate-800/70 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
