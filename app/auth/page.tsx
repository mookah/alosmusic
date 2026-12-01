"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

function getAuthErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "";
  }

  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

export default function AuthPage() {
  const [mode, setMode] = useState<"signup" | "login">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setSuccess("");

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (!cleanEmail) {
      setMessage("Email is required.");
      return;
    }

    if (!password.trim()) {
      setMessage("Password is required.");
      return;
    }

    if (mode === "signup" && !cleanName) {
      setMessage("Full name is required.");
      return;
    }

    try {
      setLoading(true);

      if (mode === "signup") {
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

        if (cleanName) {
          await updateProfile(cred.user, {
            displayName: cleanName,
          });
        }

        setSuccess("Account created successfully.");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        setSuccess("Logged in successfully.");
      }

      window.location.href = "/";
    } catch (error: unknown) {
      const code = getAuthErrorCode(error);

      if (code === "auth/email-already-in-use") {
        setMode("login");
        setMessage("This email already has an account. Please log in.");
      } else if (code === "auth/invalid-credential") {
        setMessage("Invalid email or password.");
      } else if (code === "auth/user-not-found") {
        setMessage("No account found with this email.");
      } else if (code === "auth/wrong-password") {
        setMessage("Incorrect password.");
      } else if (code === "auth/weak-password") {
        setMessage("Password should be at least 6 characters.");
      } else if (code === "auth/invalid-email") {
        setMessage("Please enter a valid email address.");
      } else if (code === "auth/missing-password") {
        setMessage("Password is required.");
      } else if (code === "auth/too-many-requests") {
        setMessage("Too many attempts. Please wait a bit and try again.");
      } else if (code === "auth/network-request-failed") {
        setMessage("Network error. Please check your internet connection.");
      } else {
        setMessage("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setMessage("");
    setSuccess("");

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setMessage("Enter your email first, then tap Forgot password.");
      return;
    }

    try {
      setResetLoading(true);
      await sendPasswordResetEmail(auth, cleanEmail);
      setSuccess("Password reset email sent. Check your inbox.");
    } catch (error: unknown) {
      const code = getAuthErrorCode(error);

      if (code === "auth/invalid-email") {
        setMessage("Please enter a valid email address.");
      } else if (code === "auth/user-not-found") {
        setMessage("No account found with that email.");
      } else if (code === "auth/too-many-requests") {
        setMessage("Too many attempts. Please wait and try again.");
      } else if (code === "auth/network-request-failed") {
        setMessage("Network error. Please check your internet connection.");
      } else {
        setMessage("Could not send reset email right now.");
      }
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-black px-4 py-8 text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(96,225,193,0.12),transparent_34%)]" />

      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-[520px] items-center justify-center">
        <div className="w-full">
          <div className="mb-7 text-center">
            <Link href="/" className="inline-flex items-center justify-center gap-3.5">
              <span className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/75 p-1.5 shadow-[0_0_30px_rgba(96,225,193,0.2)]">
                <Image
                  src="/logo.png"
                  alt="ALOSMusic"
                  width={54}
                  height={54}
                  className="h-full w-full object-contain"
                  priority
                />
              </span>
              <span className="text-xl font-black tracking-[0.18em] text-white">
                ALOSMUSIC
              </span>
            </Link>

            <h1 className="mt-6 text-3xl font-bold tracking-tight text-white md:text-4xl">
              {mode === "login" ? "Welcome back" : "Create account"}
            </h1>

            <p className="mt-3 text-sm text-white/55">
              {mode === "login"
                ? "Sign in to continue listening, uploading, and managing music."
                : "Join ALOSMusic and start building your music profile."}
            </p>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-[#111713] px-5 py-6 shadow-[0_24px_90px_rgba(0,0,0,0.5)] sm:px-6">
            <div className="mb-6 grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-black/35 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setMessage("");
                  setSuccess("");
                }}
                className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
                  mode === "signup"
                    ? "bg-[#60e1c1] text-[#081b15]"
                    : "text-white/65 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                Register
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setMessage("");
                  setSuccess("");
                }}
                className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
                  mode === "login"
                    ? "bg-[#60e1c1] text-[#081b15]"
                    : "text-white/65 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                Sign in
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-white/80">
                    Full name
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#151a17] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[#60e1c1] focus:ring-4 focus:ring-[#60e1c1]/10"
                  />
                </label>
              )}

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-white/80">
                  Email
                </span>
                <input
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#151a17] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[#60e1c1] focus:ring-4 focus:ring-[#60e1c1]/10"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-white/80">
                  Password
                </span>
                <span className="relative block">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#151a17] px-4 py-3 pr-12 text-sm text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[#60e1c1] focus:ring-4 focus:ring-[#60e1c1]/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-white/55 transition hover:bg-white/[0.06] hover:text-white"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              {mode === "login" && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                    className="text-sm font-medium text-[#60e1c1] transition hover:text-[#80f0d5] disabled:opacity-60"
                  >
                    {resetLoading ? "Sending reset link..." : "Forgot password?"}
                  </button>
                </div>
              )}

              {message && (
                <div className="flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  {message}
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2 rounded-lg border border-[#60e1c1]/20 bg-[#60e1c1]/10 px-4 py-3 text-sm text-emerald-100">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#60e1c1] py-3 text-sm font-bold text-[#081b15] transition hover:bg-[#80f0d5] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading && <Loader2 size={17} className="animate-spin" />}
                {loading ? "Please wait..." : mode === "signup" ? "Create account" : "Sign In"}
              </button>

              <div className="text-center text-sm text-white/55">
                {mode === "login" ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  className="font-medium text-[#60e1c1] transition hover:text-[#80f0d5]"
                  onClick={() => {
                    setMode(mode === "login" ? "signup" : "login");
                    setMessage("");
                    setSuccess("");
                  }}
                >
                  {mode === "login" ? "Create account" : "Sign in"}
                </button>
              </div>

              <div className="text-center text-xs text-white/40">
                <Link href="/" className="transition hover:text-white/70">
                  Back to home
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
