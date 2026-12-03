"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, BellRing, CheckCircle2, Clock, Loader2, Send, Users, XCircle } from "lucide-react";
import { apiError, publicQueueApi, type PublicTicket } from "@/lib/api/queue";
import { Card, DEFAULT_ACCENT, QueueShell, StarRating } from "@/components/queue/public-shell";

const POLL_MS = 5000;

/** Petit signal sonore (deux notes) quand le client est appelé. */
function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.28;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.start(t);
      o.stop(t + 0.55);
    });
  } catch {
    /* son indisponible : la vibration et l'écran suffisent */
  }
}

function TicketView() {
  const token = useSearchParams().get("t") || "";
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const lastCall = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setError("Lien de ticket invalide.");
      return;
    }
    try {
      const t = await publicQueueApi.ticket(token);
      setTicket(t);
      setError("");
      // Nouvel appel (ou rappel) : on prévient le client.
      const callKey = t.status === "called" ? `${t.calledAt}-${t.recallCount}` : null;
      if (callKey && callKey !== lastCall.current) {
        if (lastCall.current !== null || Date.now() - new Date(t.calledAt ?? 0).getTime() < 60000) {
          chime();
          navigator.vibrate?.([300, 150, 300, 150, 300]);
        }
        lastCall.current = callKey;
      }
    } catch (err) {
      setError(apiError(err, "Impossible de charger votre ticket."));
    }
  }, [token]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!ticket) return;
    document.title = ticket.status === "called" ? `🔔 ${ticket.label} — C’est votre tour !` : `${ticket.label} · File d’attente`;
  }, [ticket]);

  async function cancel() {
    if (!confirm("Annuler votre ticket ? Vous perdrez votre place.")) return;
    setCancelling(true);
    try {
      await publicQueueApi.cancel(token);
      await refresh();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setCancelling(false);
    }
  }

  if (!ticket) {
    return (
      <QueueShell>
        <Card>
          {error ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <AlertCircle className="h-10 w-10 text-[#c2410c]" />
              <p className="font-medium">{error}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-10">
              <Loader2 className="h-8 w-8 animate-spin text-[#3a5a40]" />
            </div>
          )}
        </Card>
      </QueueShell>
    );
  }

  const accent = ticket.organization.primaryColor || DEFAULT_ACCENT;
  const shell = (children: React.ReactNode) => (
    <QueueShell accent={accent} orgName={ticket.organization.name} logoUrl={ticket.organization.logoUrl} subtitle={ticket.site.name}>
      {children}
    </QueueShell>
  );

  // ── Appelé : écran plein, impossible à rater ──
  if (ticket.status === "called") {
    return shell(
      <div className="rounded-3xl p-8 text-center text-white shadow-xl" style={{ backgroundColor: accent }}>
        <BellRing className="mx-auto h-12 w-12 animate-bounce" />
        <p className="mt-4 text-lg font-semibold">C’est votre tour !</p>
        <p className="mt-2 text-6xl font-black tracking-tight">{ticket.label}</p>
        <p className="mt-6 text-sm uppercase tracking-widest opacity-80">Présentez-vous au</p>
        <p className="mt-1 text-4xl font-bold">{ticket.counter ?? "guichet"}</p>
        {ticket.recallCount > 0 && <p className="mt-4 inline-block rounded-full bg-white/20 px-4 py-1 text-sm">Rappel n° {ticket.recallCount}</p>}
      </div>,
    );
  }

  if (ticket.status === "serving") {
    return shell(
      <Card className="text-center">
        <p className="text-sm text-[#6a6a6a]">Ticket {ticket.label}</p>
        <p className="mt-3 text-2xl font-bold">Vous êtes en cours de service</p>
        <p className="mt-2 text-[#4a4a4a]">au {ticket.counter}. Après votre passage, nous vous demanderons votre avis ici.</p>
      </Card>,
    );
  }

  if (ticket.status === "done") {
    return shell(<FeedbackStep token={token} ticket={ticket} accent={accent} onSent={refresh} />);
  }

  if (ticket.status === "no_show" || ticket.status === "cancelled") {
    return shell(
      <Card className="text-center">
        <XCircle className="mx-auto h-10 w-10 text-[#9a9a9a]" />
        <p className="mt-3 text-xl font-bold">{ticket.status === "cancelled" ? "Ticket annulé" : "Ticket expiré"}</p>
        <p className="mt-2 text-[#4a4a4a]">
          {ticket.status === "cancelled" ? "Votre ticket a été annulé." : "Vous n’étiez pas présent lors de l’appel."} Vous pouvez reprendre un ticket en scannant à nouveau le QR code.
        </p>
      </Card>,
    );
  }

  // ── En attente ──
  return shell(
    <>
      <Card className="text-center">
        <p className="text-sm text-[#6a6a6a]">{ticket.service}</p>
        <p className="mt-1 text-7xl font-black tracking-tight" style={{ color: accent }}>
          {ticket.label}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#f7f4ee] p-4">
            <Users className="mx-auto h-5 w-5 text-[#6a6a6a]" />
            <p className="mt-1 text-3xl font-bold">{ticket.ahead}</p>
            <p className="text-xs text-[#6a6a6a]">{ticket.ahead > 1 ? "personnes devant vous" : ticket.ahead === 1 ? "personne devant vous" : "vous êtes le prochain"}</p>
          </div>
          <div className="rounded-2xl bg-[#f7f4ee] p-4">
            <Clock className="mx-auto h-5 w-5 text-[#6a6a6a]" />
            <p className="mt-1 text-3xl font-bold">≈ {ticket.estimatedMinutes ?? "–"}</p>
            <p className="text-xs text-[#6a6a6a]">minutes d’attente estimées</p>
          </div>
        </div>
        <p className="mt-5 text-sm text-[#4a4a4a]">
          Gardez cette page ouverte : elle sonne et vibre quand c’est votre tour. Votre numéro s’affichera aussi sur l’écran de la salle.
        </p>
      </Card>
      {error && <p className="mt-3 text-center text-sm text-[#c2410c]">{error}</p>}
      <button type="button" onClick={cancel} disabled={cancelling} className="mt-4 w-full rounded-2xl py-3 text-sm font-medium text-[#6a6a6a] hover:bg-white/60 disabled:opacity-50">
        {cancelling ? "Annulation…" : "Je ne peux plus attendre : annuler mon ticket"}
      </button>
    </>,
  );
}

function FeedbackStep({ token, ticket, accent, onSent }: { token: string; ticket: PublicTicket; accent: string; onSent: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [wantContact, setWantContact] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(ticket.feedbackGiven);

  if (sent) {
    return (
      <Card className="text-center">
        <CheckCircle2 className="mx-auto h-12 w-12" style={{ color: accent }} />
        <p className="mt-3 text-2xl font-bold">Merci !</p>
        <p className="mt-2 text-[#4a4a4a]">Votre avis a bien été transmis à {ticket.organization.name}. À bientôt.</p>
      </Card>
    );
  }

  if (!ticket.canGiveFeedback) {
    return (
      <Card className="text-center">
        <CheckCircle2 className="mx-auto h-12 w-12" style={{ color: accent }} />
        <p className="mt-3 text-xl font-bold">Merci de votre visite</p>
      </Card>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) {
      setError("Choisissez une note de 1 à 5 étoiles.");
      return;
    }
    if (wantContact && !email.trim() && !name.trim()) {
      setError("Indiquez au moins votre nom ou votre email pour être recontacté(e).");
      return;
    }
    setSending(true);
    setError("");
    try {
      await publicQueueApi.feedback(token, {
        overallRating: rating,
        comment: comment.trim() || undefined,
        respondentName: name.trim() || undefined,
        respondentEmail: email.trim() || undefined,
        needsResponse: wantContact,
      });
      setSent(true);
      onSent();
    } catch (err) {
      setError(apiError(err, "Envoi impossible, réessayez."));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <p className="text-center text-sm text-[#6a6a6a]">
        Ticket {ticket.label} · {ticket.counter}
      </p>
      <h1 className="mt-1 text-center text-2xl font-bold leading-tight">Comment s’est passé votre passage ?</h1>
      <form onSubmit={submit} className="mt-5 space-y-5">
        <StarRating value={rating} onChange={setRating} accent={accent} />
        <div>
          <label htmlFor="comment" className="text-sm font-semibold">
            Un commentaire ? <span className="font-normal text-[#8a8a8a]">(optionnel)</span>
          </label>
          <textarea
            id="comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="L’attente, l’accueil, le service reçu…"
            className="mt-2 w-full resize-none rounded-2xl border border-[#e6e0d4] bg-[#fbf9f5] px-4 py-3 text-[15px] outline-none focus:border-[#bdb3a0]"
          />
        </div>
        <div className="space-y-3 rounded-2xl bg-[#f7f4ee] p-4">
          <p className="text-sm font-semibold">
            Vos coordonnées <span className="font-normal text-[#8a8a8a]">(optionnel)</span>
          </p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre nom" maxLength={120} className="w-full rounded-xl border border-[#e6e0d4] bg-white px-4 py-2.5 text-[15px] outline-none focus:border-[#bdb3a0]" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Votre email" maxLength={160} className="w-full rounded-xl border border-[#e6e0d4] bg-white px-4 py-2.5 text-[15px] outline-none focus:border-[#bdb3a0]" />
          <label className="flex items-start gap-2 text-sm text-[#4a4a4a]">
            <input type="checkbox" checked={wantContact} onChange={(e) => setWantContact(e.target.checked)} className="mt-0.5 h-4 w-4" />
            Je souhaite être recontacté(e) au sujet de mon avis
          </label>
        </div>
        {error && <p className="rounded-xl bg-[#fff1ec] px-4 py-3 text-sm text-[#c2410c]">{error}</p>}
        <button type="submit" disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 font-semibold text-white transition active:scale-[0.99] disabled:opacity-60" style={{ backgroundColor: accent }}>
          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-4 w-4" />} Envoyer mon avis
        </button>
      </form>
    </Card>
  );
}

export default function PublicTicketPage() {
  return (
    <Suspense
      fallback={
        <QueueShell>
          <Card>
            <div className="flex justify-center py-10">
              <Loader2 className="h-8 w-8 animate-spin text-[#3a5a40]" />
            </div>
          </Card>
        </QueueShell>
      }
    >
      <TicketView />
    </Suspense>
  );
}
