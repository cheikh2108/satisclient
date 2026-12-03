"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Volume2 } from "lucide-react";
import { apiError, publicQueueApi, type QueueDisplay } from "@/lib/api/queue";
import { BrandMark } from "@/components/brand-logo";

const POLL_MS = 3000;

function ding() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [659, 880, 1047].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.start(t);
      o.stop(t + 1);
    });
  } catch {
    /* pas de son disponible */
  }
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);
  if (!now) return null;
  return <span className="tabular-nums">{now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>;
}

function Display() {
  const site = useSearchParams().get("site") || "";
  const [data, setData] = useState<QueueDisplay | null>(null);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const lastKey = useRef<string | null>(null);
  const soundRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!site) {
      setError("Lien invalide : établissement manquant.");
      return;
    }
    try {
      const d = await publicQueueApi.display(site);
      setData(d);
      setError("");
      const top = d.calls[0];
      const key = top ? `${top.label}-${top.calledAt}-${top.recallCount}` : "";
      // Nouvel appel ou rappel : l'écran clignote (et sonne si le son est activé).
      if (lastKey.current !== null && key && key !== lastKey.current) {
        setFlash(true);
        setTimeout(() => setFlash(false), 2400);
        if (soundRef.current) ding();
      }
      lastKey.current = key;
    } catch (err) {
      setError(apiError(err, "Écran indisponible"));
    }
  }, [site]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Les navigateurs bloquent le son tant que personne n'a touché l'écran : un clic l'active.
  function enableSound() {
    soundRef.current = true;
    setSoundOn(true);
    ding();
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1220] text-white">
        {error ? <p className="text-2xl">{error}</p> : <Loader2 className="h-12 w-12 animate-spin opacity-60" />}
      </div>
    );
  }

  const accent = data.organization.primaryColor || "#3a5a40";
  const [current, ...previous] = data.calls;

  return (
    <div className="flex min-h-screen flex-col bg-[#0b1220] text-white" onClick={soundOn ? undefined : enableSound}>
      <header className="flex items-center justify-between px-10 py-6">
        <div className="flex items-center gap-4">
          {data.organization.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.organization.logoUrl} alt="" className="h-14 w-14 rounded-2xl bg-white object-contain" />
          ) : (
            <BrandMark size={56} />
          )}
          <div>
            <p className="text-2xl font-bold">{data.organization.name}</p>
            <p className="text-lg text-white/60">{data.site.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-6 text-4xl font-semibold text-white/80">
          {!soundOn && (
            <span className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-base font-medium text-white/70">
              <Volume2 className="h-5 w-5" /> Touchez l’écran pour activer le son
            </span>
          )}
          <Clock />
        </div>
      </header>

      <main className="grid flex-1 grid-cols-1 gap-8 px-10 pb-10 lg:grid-cols-[1.5fr_1fr]">
        <section
          className="flex flex-col items-center justify-center rounded-[2.5rem] p-10 text-center transition-colors duration-500"
          style={{ backgroundColor: flash ? accent : "rgba(255,255,255,0.06)" }}
          aria-live="assertive"
        >
          {current ? (
            <>
              <p className="text-3xl font-medium uppercase tracking-[0.3em] text-white/70">Ticket</p>
              <p className="mt-2 whitespace-nowrap font-black leading-none tracking-tight" style={{ fontSize: "clamp(4.5rem, 11vw, 13rem)" }}>
                {current.label}
              </p>
              <p className="mt-6 text-3xl text-white/70">est attendu au</p>
              <p className="mt-2 text-7xl font-bold" style={{ color: flash ? "#fff" : `color-mix(in srgb, ${accent} 55%, white)` }}>
                {current.counter}
              </p>
            </>
          ) : (
            <p className="text-4xl text-white/60">Bienvenue. Prenez votre ticket en scannant le QR code.</p>
          )}
        </section>

        <section className="flex flex-col gap-8">
          <div className="rounded-[2rem] bg-white/5 p-8">
            <p className="mb-4 text-xl font-semibold uppercase tracking-widest text-white/50">Derniers appels</p>
            <ul className="space-y-3">
              {previous.slice(0, 5).map((c) => (
                <li key={`${c.label}-${c.calledAt}`} className="flex items-center justify-between rounded-2xl bg-white/5 px-6 py-4 text-3xl">
                  <span className="font-bold">{c.label}</span>
                  <span className="text-white/70">{c.counter}</span>
                </li>
              ))}
              {!previous.length && <li className="text-2xl text-white/40">—</li>}
            </ul>
          </div>
          <div className="rounded-[2rem] bg-white/5 p-8">
            <p className="mb-4 text-xl font-semibold uppercase tracking-widest text-white/50">En attente</p>
            <ul className="space-y-3">
              {data.services.map((s) => (
                <li key={s.prefix} className="flex items-center justify-between text-2xl">
                  <span>
                    <span className="mr-3 inline-flex h-10 w-10 items-center justify-center rounded-xl font-bold" style={{ backgroundColor: accent }}>
                      {s.prefix}
                    </span>
                    {s.name}
                  </span>
                  <span className="text-3xl font-bold tabular-nums">{s.waiting}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function QueueDisplayPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0b1220]" />}>
      <Display />
    </Suspense>
  );
}
