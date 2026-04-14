import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, EyeOff, ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!email || !password) {
      setFormError("Please enter your email and password.");
      return toast("Please fill in all fields", "warning");
    }
    setLoading(true);
    try {
      await login(email, password);
      toast("Welcome back!", "success");
      navigate("/");
    } catch (err) {
      const message = err.response?.data?.message || "Login failed. Please check your credentials.";
      setFormError(message);
      toast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-surface px-4 py-10">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-brand-500/10 blur-[120px]" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full bg-brand-500/8 blur-[100px]" />
      </div>
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.3) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-5xl"
      >
        <div className="grid overflow-hidden rounded-[2rem] border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl shadow-[0_28px_100px_rgba(0,0,0,0.45)] lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative hidden lg:flex flex-col justify-between p-10 xl:p-12 bg-gradient-to-br from-brand-500/20 via-surface-50 to-transparent border-r border-white/[0.08]">
            <div className="absolute inset-0 pointer-events-none opacity-60">
              <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-brand-500/20 blur-3xl" />
              <div className="absolute bottom-0 right-0 w-72 h-72 rounded-full bg-cyan-400/10 blur-3xl" />
            </div>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 p-2 shadow-glow overflow-hidden">
                  <img src="/Primary Logo.png" alt="HachiAi Logo" className="w-full h-full object-contain" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.28em] text-white/40">HachiAi</p>
                  <h1 className="font-display text-3xl font-bold text-white mt-1">Management Tool</h1>
                </div>
              </div>

              <p className="mt-8 max-w-md text-lg leading-8 text-white/70">
                A modern workspace for project delivery, task tracking, workload visibility, and support operations.
              </p>
            </div>

            <div className="relative z-10 grid gap-3 max-w-md">
              {[
                "Track tasks with a cleaner, calmer workflow",
                "See project status and workload at a glance",
                "Jump into the workspace without the clutter",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-sm text-white/70"
                >
                  <CheckCircle2 size={16} className="text-brand-300 flex-shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 p-6 sm:p-8 xl:p-10">
            <div className="mx-auto max-w-md">
              <div className="flex items-center justify-center mb-8 lg:hidden">
                <div className="inline-flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 p-2 shadow-glow overflow-hidden">
                    <img src="/Primary Logo.png" alt="HachiAi Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.25em] text-white/40">HachiAi</p>
                    <h2 className="font-display text-xl font-bold text-white">Management Tool</h2>
                  </div>
                </div>
              </div>

              <div className="text-left mb-8">
                <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-brand-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-brand-200">
                  <Sparkles size={12} />
                  Secure access
                </div>
                <h2 className="mt-4 font-display text-2xl sm:text-3xl font-bold text-white">Sign in to your workspace</h2>
                <p className="mt-2 text-sm text-white/45">Access your projects, tasks, and team dashboard.</p>
              </div>

              <div className="card p-6 sm:p-8">
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="label">Email address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setFormError("");
                      }}
                      placeholder="you@company.com"
                      className="input"
                      autoComplete="email"
                    />
                  </div>
                  <div>
                    <label className="label">Password</label>
                    <div className="relative">
                      <input
                        type={showPw ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setFormError("");
                        }}
                        placeholder="••••••••"
                        className="input pr-10"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                      >
                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  {formError && (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                      <strong className="font-semibold">Login issue:</strong> {formError}
                    </div>
                  )}
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    disabled={loading}
                    className="w-full bg-brand-500 hover:bg-brand-400 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-glow"
                  >
                    {loading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign in
                        <ArrowRight size={16} />
                      </>
                    )}
                  </motion.button>
                </form>
              </div>

              <p className="text-center text-xs text-white/20 mt-6">
                Contact Admin to get your password
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
