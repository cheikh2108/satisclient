"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ChevronRight, Clock, Loader2, Users } from "lucide-react";
import { apiError, publicQueueApi, type PublicQueueContext } from "@/lib/api/queue";
import { Card, DEFAULT_ACCENT, QueueShell, readStoredTicket, storeTicket } from "@/components/queue/public-shell";

function waitLabel(minutes: number, waiting: number) {
  if (!waiting) return "Pas d’attente";
  if (minutes <= 1) return "≈ 1 min";
  return `≈ ${minutes} min`;
}

function Loading() {
  return (
    <QueueShell>
      <Card>
        <div className="flex flex-col items-center gap-3 py-10">
          <Loader2 className="h-8 w-8 animate-spin text-[#3a5a40]" />
          <p className="text-sm text-[#6a6a6a]">Chargement…</p>
        </div>
      </Card>
    </QueueShell>
  );
}

function TakeTicket() {
  const router = useRouter();
  const site = useSearchParams().get("site") || "";
  const [ctx, setCtx] = useState<PublicQueueContext | null>(null);
  const [error, setError] = useState("");
  const [taking, setTaking] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!site) {
        setError("Lien invalide : établissement manquant.");
        return;
      }
      // Ticket déjà pris sur ce téléphone ? On le rouvre au lieu d'en créer un autre.
      const stored = readStoredTicket(site);
      if (stored) {
        try {
          const t = await publicQueueApi.ticket(stored.token);
          if (t.status === "waiting" || t.status === "called" || t.status === "serving") {
            router.replace(`/public/queue/ticket?t=${encodeURIComponent(stored.token)}`);
            return;
          }
        } catch {
          /* ticket introuvable : on en propose un nouveau */
        }
        storeTicket(site, null);
      }
      try {
        const c = await publicQueueApi.context(site);
        if (!cancelled) setCtx(c);
      } catch (err) {
        if (!cancelled) setError(apiError(err, "Impossible d’ouvrir la file d’attente."));
      }
    }
    load();
    const id = setInterval(() => {
      if (site) publicQueueApi.context(site).then((c) => !cancelled && setCtx(c)).catch(() => undefined);
    }, 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [site, router]);

  const accent = ctx?.organization.primaryColor || DEFAULT_ACCENT;

  async function take(serviceId: string) {
    setTaking(serviceId);
    setError("");
    try {
      const t = await publicQueueApi.take(site, serviceId);
      storeTicket(site, t);
      router.push(`/public/queue/ticket?t=${encodeURIComponent(t.token)}`);
    } catch (err) {
      setError(apiError(err, "Impossible de prendre un ticket, réessayez."));
      setTaking(null);
    }
  }

  if (!ctx) {
    if (!error) return <Loading />;
    return (
      <QueueShell>
        <Card>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <AlertCircle className="h-10 w-10 text-[#c2410c]" />
            <p className="font-medium">{error}</p>
          </div>
        </Card>
      </QueueShell>
    );
  }

  return (
    <QueueShell accent={accent} orgName={ctx.organization.name} logoUrl={ctx.organization.logoUrl}>
      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-[#6a6a6a]">{ctx.organization.name}</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">{ctx.site.name}</h1>
        <p className="mt-2 text-[15px] text-[#4a4a4a]">
          Prenez votre ticket : attendez où vous voulez, ce téléphone vous prévient quand c’est votre tour.
        </p>

        <h2 className="mb-3 mt-6 text-sm font-semibold">Pour quel service ?</h2>
        <div className="space-y-3">
          {ctx.services.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={!!taking}
              onClick={() => take(s.id)}
              className="group flex w-full items-center gap-4 rounded-2xl border border-[#ebe5d8] bg-[#fbf9f5] p-4 text-left transition hover:border-[#d8cfbd] active:scale-[0.99] disabled:opacity-60"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white" style={{ backgroundColor: accent }}>
                {s.prefix}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{s.name}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-[#6a6a6a]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {s.waiting} en attente
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {waitLabel(s.estimatedMinutes, s.waiting)}
                  </span>
                </span>
              </span>
              {taking === s.id ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#6a6a6a]" />
              ) : (
                <ChevronRight className="h-5 w-5 text-[#9a9a9a] transition group-hover:translate-x-0.5" />
              )}
            </button>
          ))}
        </div>
        {error && <p className="mt-4 rounded-xl bg-[#fff1ec] px-4 py-3 text-sm text-[#c2410c]">{error}</p>}
        <p className="mt-5 text-xs text-[#8a8a8a]">Aucun compte ni application nécessaire. Vous pourrez donner votre avis après votre passage.</p>
      </Card>
    </QueueShell>
  );
}

export default function PublicQueuePage() {
  return (
    <Suspense fallback={<Loading />}>
      <TakeTicket />
    </Suspense>
  );
}
