/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { ArrowRight, Truck } from 'lucide-react';

interface SplashScreenProps {
  formattedDate: string;
  shift: string;
  onComplete: () => void;
}

const AMBULANCE_SPLASH_URL = new URL(
  '../assets/images/mecc_ambulance_splash_1793795973807.jpg',
  import.meta.url
).href;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  formattedDate,
  shift,
  onComplete,
}) => {
  const [isExiting, setIsExiting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const triggerExit = useCallback(() => {
    setIsExiting((prev) => {
      if (prev) return prev;
      setTimeout(() => {
        onComplete();
      }, 520);
      return true;
    });
  }, [onComplete]);

  useEffect(() => {
    const autoTimer = setTimeout(() => {
      triggerExit();
    }, 3400);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
        triggerExit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(autoTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [triggerExit]);

  return (
    <div
      role="dialog"
      aria-label="MECC Management Board Pembukaan Sistem"
      className={`fixed inset-0 z-[100] bg-slate-950 text-white overflow-hidden select-none transition-all duration-500 ease-out ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Full-Viewport Locked 16:9 Stage so Beacon Coordinates Stay Pinned to the Ambulance */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="relative shrink-0 w-[max(100vw,177.78vh)] h-[max(100vh,56.25vw)] animate-ambulance-approach">
          {!imgFailed ? (
            <img
              src={AMBULANCE_SPLASH_URL}
              alt="Ambulans kecemasan bergerak masuk dengan lampu beacon aktif"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            /* Resilient Zero-Broken-Image Fallback */
            <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
              <Truck className="w-28 h-28 text-slate-700" strokeWidth={1.25} />
            </div>
          )}

          {/* =============================================================== */}
          {/* REALISTIC ANIMATED EMERGENCY BEACON & HEADLIGHT OVERLAYS        */}
          {/* =============================================================== */}

          {/* 1. Primary Roof Lightbar — RED Strobe (Left Bar + Atmospheric Cast) */}
          <div className="pointer-events-none absolute left-[49%] top-[15.5%] w-[26%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.98)_0%,rgba(254,202,202,0.92)_12%,rgba(239,68,68,0.72)_30%,rgba(220,38,38,0.25)_55%,transparent_75%)] mix-blend-screen animate-beacon-red" />
          <div className="pointer-events-none absolute left-[49%] top-[15.5%] w-[7%] h-[3.2%] rounded-full bg-white blur-[2px] mix-blend-screen animate-beacon-red" />

          {/* Rear Roof Corner RED Strobe */}
          <div className="pointer-events-none absolute left-[74%] top-[20.2%] w-[10%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,rgba(239,68,68,0.75)_28%,transparent_70%)] mix-blend-screen animate-beacon-red" />

          {/* 2. Primary Roof Lightbar — BLUE Strobe (Right Bar + Atmospheric Cast) */}
          <div className="pointer-events-none absolute left-[58%] top-[14.6%] w-[28%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.98)_0%,rgba(191,219,254,0.95)_13%,rgba(59,130,246,0.78)_32%,rgba(37,99,235,0.28)_56%,transparent_76%)] mix-blend-screen animate-beacon-blue" />
          <div className="pointer-events-none absolute left-[58%] top-[14.6%] w-[8%] h-[3.4%] rounded-full bg-white blur-[2px] mix-blend-screen animate-beacon-blue" />

          {/* 3. Front Grille Secondary Red/Blue Emergency Strobes */}
          <div className="pointer-events-none absolute left-[31.2%] top-[59.2%] w-[8%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.9)_0%,rgba(239,68,68,0.65)_32%,transparent_70%)] mix-blend-screen animate-beacon-red" />
          <div className="pointer-events-none absolute left-[37.4%] top-[59.8%] w-[8%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.9)_0%,rgba(59,130,246,0.65)_32%,transparent_70%)] mix-blend-screen animate-beacon-blue" />

          {/* 4. Crisp Forward LED Headlight High-Beams */}
          <div className="pointer-events-none absolute left-[27.4%] top-[56.6%] w-[13%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,rgba(224,242,254,0.55)_32%,transparent_70%)] mix-blend-screen animate-headlight-pulse" />
          <div className="pointer-events-none absolute left-[45.8%] top-[58.2%] w-[18%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.98)_0%,rgba(224,242,254,0.62)_34%,transparent_72%)] mix-blend-screen animate-headlight-pulse" />

          {/* 5. Synchronized Wet-Asphalt Strobe Reflections */}
          <div className="pointer-events-none absolute left-[27%] top-[87%] w-[34%] h-[22%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.55)_0%,rgba(220,38,38,0.22)_45%,transparent_75%)] mix-blend-screen animate-beacon-red" />
          <div className="pointer-events-none absolute left-[65%] top-[90%] w-[34%] h-[22%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.58)_0%,rgba(37,99,235,0.24)_45%,transparent_75%)] mix-blend-screen animate-beacon-blue" />
        </div>
      </div>

      {/* Measured Contrast Scrims for Legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/65 via-transparent to-transparent" />

      {/* Top Subtle Institutional Context Line (Unboxed Clean Metadata) */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4 text-xs text-slate-300 tracking-wide">
        <span className="font-semibold text-white/90 truncate">
          Hospital Tengku Ampuan Rahimah Klang
        </span>
        <span className="font-mono tabular-nums text-slate-300 shrink-0">
          {formattedDate} · Syif {shift}
        </span>
      </div>

      {/* Bottom Focal Lockup & Direct Entry Control */}
      <div className=" absolute inset-x-0 bottom-0 z-10 max-w-6xl mx-auto px-6 sm:px-10 pb-8 sm:pb-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs sm:text-sm font-medium text-slate-300 tracking-wide">
              Pusat Koordinasi Kecemasan Perubatan · Klang · Banting · Shah Alam · HASA
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
              MECC Management Board
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={triggerExit}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 text-white text-xs sm:text-sm font-semibold shadow-lg transition-colors duration-150 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Terus ke Log Masuk</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Compositor-Only Progress Line */}
        <div className="mt-6 h-1 w-full bg-white/15 rounded-full overflow-hidden">
          <div className="h-full w-full bg-gradient-to-r from-rose-500 via-white to-blue-500 animate-splash-progress" />
        </div>
      </div>
    </div>
  );
};
