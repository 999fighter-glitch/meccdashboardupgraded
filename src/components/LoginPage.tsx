/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Activity,
  ShieldCheck,
  Radio,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { AuthSession, MeccCredentials } from '../types.ts';
import {
  signInAdminWithGoogle,
  signOutFirebaseAdmin,
  verifyAndProvisionGoogleAdmin,
} from '../firebase.ts';

interface LoginPageProps {
  meccCredentials: MeccCredentials;
  onLoginSuccess: (session: AuthSession) => void;
  formattedDate: string;
  shift: string;
  onReplaySplash?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  meccCredentials,
  onLoginSuccess,
  formattedDate,
  shift,
  onReplaySplash,
}) => {
  const [loginMode, setLoginMode] = useState<'mecc' | 'admin'>('mecc');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  const handleMeccSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setUnauthorizedDomainHost(null);

    const normalizedInputId = userId.trim().toLowerCase();
    const expectedId = meccCredentials.userId.trim().toLowerCase();

    if (normalizedInputId === expectedId && password === meccCredentials.password) {
      const session: AuthSession = {
        role: 'MECC',
        displayName: 'STAF OPERASI MECC',
        identifier: meccCredentials.userId,
        authMethod: 'credentials',
        loginAt: new Date().toISOString(),
      };
      onLoginSuccess(session);
      return;
    }

    setErrorMsg('ID Pengguna atau Kata Laluan MECC tidak tepat. Sila semak semula.');
  };

  const handleGoogleAdminLogin = async () => {
    setErrorMsg(null);
    setUnauthorizedDomainHost(null);
    setLoadingGoogle(true);

    try {
      const firebaseUser = await signInAdminWithGoogle();
      const verification = await verifyAndProvisionGoogleAdmin(firebaseUser);

      if (!verification.authorized) {
        await signOutFirebaseAdmin();
        setErrorMsg(
          verification.reason ||
            'Akaun Google ini tidak dibenarkan untuk akses Pentadbir (Admin).'
        );
        setLoadingGoogle(false);
        return;
      }

      const session: AuthSession = {
        role: 'ADMIN',
        displayName: firebaseUser.displayName || 'ADMIN MECC',
        identifier: firebaseUser.email || 'Admin Google',
        uid: firebaseUser.uid,
        photoURL: firebaseUser.photoURL || undefined,
        authMethod: 'google',
        loginAt: new Date().toISOString(),
      };
      onLoginSuccess(session);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      const msg = err instanceof Error ? err.message : String(err);

      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Tingkap log masuk Google ditutup sebelum selesai.');
      } else if (
        code === 'auth/unauthorized-domain' ||
        msg.includes('auth/unauthorized-domain')
      ) {
        const host = window.location.hostname;
        setUnauthorizedDomainHost(host);
        setErrorMsg(
          `Domain "${host}" perlu ditambah ke senarai Authorized Domains dalam Firebase Console untuk membenarkan log masuk Google.`
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Pop-up log masuk Google disekat oleh pelayar. Sila benarkan pop-up untuk laman ini.'
        );
      } else {
        setErrorMsg(`Log masuk Google gagal: ${msg}`);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleCopyHostname = async () => {
    if (!unauthorizedDomainHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedDomainHost);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between relative overflow-hidden">
      {/* Subtle tactical grid & glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(225,29,72,0.16),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.12),transparent_45%)]" />

      {/* Top Status Strip */}
      <div className="relative z-10 border-b border-slate-800/80 bg-slate-900/80 backdrop-blur px-4 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200 truncate">
            Pusat Koordinasi Kecemasan Perubatan (MECC HTAR)
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono tabular-nums">
              {formattedDate} · Syif {shift}
            </span>
            {onReplaySplash && (
              <>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <button
                  type="button"
                  onClick={onReplaySplash}
                  className="text-slate-300 hover:text-white underline-offset-4 hover:underline font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ulang Intro
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Login Card */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-slate-900/95 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
          {/* Card Header */}
          <div className="p-6 sm:p-7 pb-5 border-b border-slate-800 bg-gradient-to-b from-slate-800/50 to-slate-900">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 via-red-500 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-950/50 shrink-0">
                <Activity className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-white uppercase leading-tight">
                  MECC MANAGEMENT BOARD
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sistem Kesiapsiagaan Ambulans • Klang, Banting, Shah Alam & HASA
                </p>
              </div>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 mt-5 bg-slate-950 rounded-2xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('mecc');
                  setErrorMsg(null);
                  setUnauthorizedDomainHost(null);
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                  loginMode === 'mecc'
                    ? 'bg-rose-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Radio size={14} />
                <span>Staf MECC</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginMode('admin');
                  setErrorMsg(null);
                  setUnauthorizedDomainHost(null);
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                  loginMode === 'admin'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck size={14} />
                <span>Admin (Google)</span>
              </button>
            </div>
          </div>

          {/* Card Body */}
          <div className="p-6 sm:p-7 space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{errorMsg}</span>
                </div>

                {unauthorizedDomainHost && (
                  <div className="pt-2 border-t border-rose-500/30 flex items-center justify-between gap-2">
                    <code className="text-[11px] bg-black/40 px-2 py-1 rounded text-amber-300 font-mono truncate">
                      {unauthorizedDomainHost}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyHostname}
                      className="px-2.5 py-1 rounded-lg bg-rose-800/70 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                    >
                      {copiedHost ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedHost ? 'Disalin' : 'Salin Domain'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {loginMode === 'mecc' ? (
              <form onSubmit={handleMeccSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    ID Pengguna MECC
                  </label>
                  <div className="relative">
                    <UserIcon
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      placeholder="Masukkan ID pengguna (cth: mecc)"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Kata Laluan
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata laluan operasi"
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Papar kata laluan'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-lg shadow-rose-950/50 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>Log Masuk Operasi MECC</span>
                  <ArrowRight size={16} />
                </button>

                <p className="text-[11px] text-slate-400 text-center leading-relaxed pt-1">
                  Akses penuh ke Dashboard, Case Log, Team Respond, Rollcall Klinik, POZ & MECC Updater.
                </p>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
                    <ShieldCheck size={16} className="text-indigo-400 shrink-0" />
                    <span>Pengesahan Google Account (Pentadbir)</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Log masuk menggunakan akaun Google Pentadbir yang didaftarkan untuk mengurus tetapan sistem, senarai pasukan, sandaran JSON, dan kawalan akses pengguna.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={loadingGoogle}
                  onClick={handleGoogleAdminLogin}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-bold text-sm shadow-lg flex items-center justify-center gap-3 transition-all cursor-pointer"
                >
                  {loadingGoogle ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-indigo-600" />
                      <span>Mengesahkan Akaun Google...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                      <span>Log Masuk dengan Google</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-900 py-4 text-center text-[11px] text-slate-500">
        MECC Management Board • Hospital Tengku Ampuan Rahimah (HTAR) Klang
      </footer>
    </div>
  );
};
