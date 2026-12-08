"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { LogOut, UserCheck, Trash2 } from "lucide-react";
import type { UserProfile } from "@/types/serain";
import { ModalSheet, SPRING_TACTILE } from "./MotionPrimitives";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onAuthChanged: () => Promise<void>;
}

export function AuthModal({
  open,
  onClose,
  currentUser,
  onAuthChanged,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [stream, setStream] = useState<"bio_ip" | "math_ip" | "math_bio">("math_ip");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [streamSaved, setStreamSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          username,
          password,
          ...(mode === "register" ? { stream } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Authentication failed.");
      } else {
        setUsername("");
        setPassword("");
        await onAuthChanged();
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    await onAuthChanged();
    setLoading(false);
    onClose();
  };

  const handleChangeStream = async (nextStream: "bio_ip" | "math_ip" | "math_bio") => {
    setStream(nextStream);
    setLoading(true);
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change_stream", stream: nextStream }),
    });
    await onAuthChanged();
    setLoading(false);
    setStreamSaved(true);
    setTimeout(() => setStreamSaved(false), 1800);
  };

  const handleDeleteAccount = async () => {
    setLoading(true);
    await fetch("/api/auth", { method: "DELETE" });
    await onAuthChanged();
    setConfirmDelete(false);
    setLoading(false);
    onClose();
  };

  return (
    <ModalSheet open={open} onClose={onClose} maxWidth="max-w-sm">
      <div className="p-6 space-y-5">
        {currentUser ? (
          <>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-serif text-xl text-[#111110]"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.username[0].toUpperCase()}
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B9E78] flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Signed In
                </p>
                <h2 className="font-serif text-2xl text-[#F3EFE6]">
                  @{currentUser.username}
                </h2>
              </div>
            </div>
            <p className="text-xs text-[#9E988E]">
              Your syllabus &amp; chapter progress is synced to the leaderboard under this account.
            </p>

            {/* Change Subject Combination */}
            <div className="space-y-2 pt-2 hairline-t">
              <div className="flex items-center justify-between pt-2">
                <label className="font-mono text-[10px] uppercase text-[#9E988E]">
                  Change Subject Combination
                </label>
                {streamSaved && (
                  <span className="font-mono text-[10px] text-[#6B9E78]">
                    Updated ✓
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "bio_ip", label: "Bio + IP" },
                    { id: "math_ip", label: "Math + IP" },
                    { id: "math_bio", label: "Math + Bio" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleChangeStream(opt.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-medium hairline-all transition-colors cursor-pointer ${
                      stream === opt.id
                        ? "bg-[#D99B38]/20 text-[#D99B38] border-[#D99B38]/50"
                        : "bg-[#111110] text-[#9E988E] hover:text-[#F3EFE6]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[10px] text-[#6E6961]">
                Switches electives while keeping your core subjects &amp; progress.
              </p>
            </div>

            {/* Delete Account */}
            <div className="pt-3 hairline-t flex items-center justify-between gap-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#6E6961] hover:text-[#E05A47] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Account
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleDeleteAccount}
                    className="px-3 py-1.5 rounded-lg bg-[#E05A47] text-[#111110] text-xs font-semibold cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-[#9E988E] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 text-xs text-[#9E988E] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#22201D] text-[#F3EFE6] hover:bg-[#2C2925] text-xs font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-3xl text-[#F3EFE6]">
                {mode === "login" ? "Sign In" : "Create Account"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError("");
                }}
                className="font-mono text-[10px] uppercase text-[#D99B38] hover:underline cursor-pointer"
              >
                {mode === "login" ? "Register →" : "Sign In →"}
              </button>
            </div>

            <p className="text-xs text-[#9E988E]">
              Compete with friends on syllabus &amp; chapter progress.
            </p>

            {error && (
              <p className="px-3 py-2 rounded-lg bg-[#E05A47]/15 text-[#E05A47] text-xs">
                {error}
              </p>
            )}

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Username
              </label>
              <input
                autoFocus
                required
                minLength={2}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., umar"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none focus:border-[#D99B38]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Password
              </label>
              <input
                required
                type="password"
                minLength={3}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none focus:border-[#D99B38]"
              />
            </div>

            {mode === "register" && (
              <div className="space-y-2 pt-1">
                <label className="block font-mono text-[10px] uppercase text-[#9E988E]">
                  Subject Combination
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "bio_ip", label: "Bio + IP" },
                      { id: "math_ip", label: "Math + IP" },
                      { id: "math_bio", label: "Math + Bio" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStream(opt.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-medium hairline-all transition-colors cursor-pointer ${
                        stream === opt.id
                          ? "bg-[#D99B38]/20 text-[#D99B38] border-[#D99B38]/50"
                          : "bg-[#111110] text-[#9E988E] hover:text-[#F3EFE6]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="font-mono text-[10px] text-[#6E6961]">
                  Includes Physics, Chemistry, English &amp; AI + your 2 chosen subjects.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs text-[#9E988E] cursor-pointer"
              >
                Cancel
              </button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                disabled={loading}
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold cursor-pointer"
              >
                {loading
                  ? "..."
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </motion.button>
            </div>
          </form>
        )}
      </div>
    </ModalSheet>
  );
}
