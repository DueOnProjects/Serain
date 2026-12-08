"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  X,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Task } from "@/types/serain";
import { SPRING_TACTILE } from "./MotionPrimitives";

interface FocusOverlayProps {
  open: boolean;
  task: Task | null;
  totalStudiedSeconds: number;
  onClose: () => void;
  onLogStudyTime: (seconds: number, taskId?: string) => Promise<void>;
}

export function formatStudyDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function FocusOverlay({
  open,
  task,
  totalStudiedSeconds,
  onClose,
  onLogStudyTime,
}: FocusOverlayProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopAmbient = () => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAmbientOn(false);
  };

  const toggleAmbient = () => {
    if (ambientOn) {
      stopAmbient();
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.8;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;

      const gain = ctx.createGain();
      gain.gain.value = 0.14;

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      whiteNoise.start(0);

      audioCtxRef.current = ctx;
      setAmbientOn(true);
    } catch {
      setAmbientOn(false);
    }
  };

  useEffect(() => {
    if (open) {
      setElapsedSeconds(0);
      setRunning(false);
    } else {
      stopAmbient();
    }
    return () => {
      if (!open) stopAmbient();
    };
  }, [open, task]);

  useEffect(() => {
    if (!running || !open) return;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running, open]);

  const hrs = Math.floor(elapsedSeconds / 3600);
  const mins = Math.floor((elapsedSeconds % 3600) / 60);
  const secs = elapsedSeconds % 60;
  const minuteProgress = (elapsedSeconds % 60) / 60;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;

  const handleFinish = async () => {
    if (elapsedSeconds <= 0) {
      stopAmbient();
      onClose();
      return;
    }
    setSaving(true);
    setRunning(false);
    try {
      await onLogStudyTime(elapsedSeconds, task?.id);
      stopAmbient();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 bg-[#0D0D0C]/95 backdrop-blur-md flex flex-col items-center justify-center p-6"
        >
          <div className="absolute top-6 right-6 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAmbient}
              className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-xl hairline-all text-xs font-mono transition-colors cursor-pointer ${
                ambientOn
                  ? "bg-[#D99B38]/20 text-[#D99B38] border-[#D99B38]/40"
                  : "bg-[#1C1B18] text-[#9E988E] hover:text-[#F3EFE6]"
              }`}
              title="Toggle warm brown-noise ambient sound"
            >
              {ambientOn ? (
                <>
                  <Volume2 className="w-4 h-4" /> Warm Noise On
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" /> Ambient
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAmbient();
                onClose();
              }}
              className="p-2.5 rounded-xl bg-[#1C1B18] hairline-all text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D99B38] mb-3">
            Study Stopwatch
          </p>
          <h2 className="font-serif text-3xl md:text-4xl text-[#F3EFE6] text-center max-w-xl mb-10">
            {task ? task.title : "Deep Study Session"}
          </h2>

          {/* Circular Stopwatch Ring */}
          <div className="relative w-64 h-64 flex items-center justify-center mb-8">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 256 256">
              <circle
                cx="128"
                cy="128"
                r={radius}
                stroke="rgba(243,239,230,0.08)"
                strokeWidth="4"
                fill="none"
              />
              <motion.circle
                cx="128"
                cy="128"
                r={radius}
                stroke="#D99B38"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                animate={{ strokeDashoffset: circumference * (1 - minuteProgress) }}
                transition={{ duration: 0.35, ease: "linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-4xl md:text-5xl text-[#F3EFE6] tabular-nums tracking-tight">
                {hrs > 0 ? `${String(hrs).padStart(2, "0")}:` : ""}
                {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
              </span>
              <span className="font-mono text-[11px] text-[#9E988E] mt-2 uppercase tracking-widest">
                {running ? "Studying" : elapsedSeconds > 0 ? "Paused" : "Ready"}
              </span>
            </div>
          </div>

          <p className="font-mono text-xs text-[#6E6961] mb-8">
            Total Account Studied:{" "}
            <span className="text-[#A8A298]">
              {formatStudyDuration(totalStudiedSeconds + elapsedSeconds)}
            </span>
          </p>

          {/* Controls */}
          <div className="flex items-center gap-3">
            <motion.button
              whileTap={{ scale: 0.94 }}
              transition={SPRING_TACTILE}
              onClick={() => setRunning(!running)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#D99B38] text-[#111110] font-semibold text-sm cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4 fill-current" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />{" "}
                  {elapsedSeconds > 0 ? "Resume" : "Start"}
                </>
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsedSeconds(0);
              }}
              className="p-3 rounded-2xl bg-[#181715] hairline-all text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
              title="Reset Stopwatch"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={elapsedSeconds <= 0 || saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#6B9E78]/20 text-[#6B9E78] hover:bg-[#6B9E78]/30 disabled:opacity-40 text-xs font-medium cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />{" "}
              {saving ? "Saving..." : "Log Studied Time"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
