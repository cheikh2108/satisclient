"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Download, ExternalLink, Hourglass, MessageSquare, MonitorPlay, Plus, Power, Star, Ticket, Timer, Users } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { apiError, queueApi, type QueueGroupStat } from "@/lib/api/queue";

type Tab = "overview" | "config" | "display";

const card = "rounded-2xl border border-slate-200/70 bg-white p-5 dark:border-slate-800/60 dark:bg-[#0a0a0a]";
const field = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-[#111]";
const input = `w-full ${field}`;
const fmtMin = (m: number | null) => (m === null ? "–" : m < 1 ? "< 1 min" : `${Math.round(m)} min`);

export default function QueuePage() {
  const { data: sitesData, isLoading: sitesLoading } = useQuery({ queryKey: ["queue", "sites"], queryFn: queueApi.sites });
  const sites = useMemo(() => sitesData ?? [], [sitesData]);
  const [picked, setPicked] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const siteId = picked || sites[0]?.id || "";

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold leading-tight text-slate-900 dark:text-white sm:text-3xl lg:text-[34px]">File d’attente</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Vos clients prennent un ticket par QR code, sont appelés au guichet, puis donnent leur avis sur le service reçu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Établissement" value={siteId} onChange={(e) => setPicked(e.target.value)} className={`${field} min-w-[200px]`}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {siteId && (
            <Link href={`/dashboard/queue/desk?site=${siteId}`} className="flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-primary-700 active:scale-95">
              <Ticket className="h-4 w-4" /> Ouvrir le guichet
            </Link>
          )}
        </div>
      </div>

      {!sitesLoading && !sites.length ? (
        <div className={`${card} text-center text-sm text-slate-600 dark:text-slate-400`}>
          Créez d’abord un établissement dans{" "}
          <Link href="/dashboard/sites" className="font-medium text-primary-600 underline">
            Établissements
          </Link>
          .
        </div>
      ) : (
        <>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#111] sm:w-fit" role="tablist">
            {(
              [
                ["overview", "Vue d’ensemble"],
                ["config", "Services et guichets"],
                ["display", "QR code et écran TV"],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition sm:flex-none ${tab === id ? "bg-white text-slate-900 shadow-sm dark:bg-[#1a1a1a] dark:text-white" : "text-slate-600 hover:text-slate-900 dark:text-slate-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {siteId && tab === "overview" && <Overview siteId={siteId} />}
          {siteId && tab === "config" && <Config siteId={siteId} />}
          {siteId && tab === "display" && <DisplayLinks siteId={siteId} />}
        </>
      )}
    </div>
  );
}

// ── Vue d'ensemble ────────────────────────────────────────

function Kpi({ icon: Icon, label, value, hint }: { icon: React.ElementType; label: string; value: string; hint?: string }) {
  return (
    <div className={card}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <Icon className="h-4 w-4" /> {label}
      </div>
      <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

function Overview({ siteId }: { siteId: string }) {
  const [days, setDays] = useState(30);
  const { data: s, isLoading } = useQuery({ queryKey: ["queue", "stats", siteId, days], queryFn: () => queueApi.stats({ siteId, days }), refetchInterval: 60000 });

  if (isLoading || !s) return <div className={`${card} h-40 animate-pulse`} />;

  const hours = s.byHour.filter((h) => h.hour >= 6 && h.hour <= 21);
  const maxH = Math.max(1, ...hours.map((h) => h.tickets));

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <select aria-label="Période" value={days} onChange={(e) => setDays(Number(e.target.value))} className={field}>
          <option value={7}>7 derniers jours</option>
          <option value={30}>30 derniers jours</option>
          <option value={90}>90 derniers jours</option>
        </select>
      </div>
      {!s.tickets ? (
        <div className={`${card} text-center`}>
          <p className="font-medium text-slate-900 dark:text-white">Aucun ticket sur cette période</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Configurez vos services et guichets, puis affichez le QR code à l’entrée.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Kpi icon={Ticket} label="Tickets" value={String(s.tickets)} hint={`${s.served} servis · ${s.noShow} absents`} />
            <Kpi icon={Hourglass} label="Attente moyenne" value={fmtMin(s.avgWaitMinutes)} hint="de la prise du ticket à l’appel" />
            <Kpi icon={Timer} label="Durée de service" value={fmtMin(s.avgServiceMinutes)} hint="au guichet" />
            <Kpi icon={MessageSquare} label="Avis après service" value={`${s.feedbackRate.toLocaleString("fr-FR")} %`} hint="des clients servis" />
            <Kpi icon={Star} label="Note moyenne" value={s.avgRating === null ? "–" : `${s.avgRating.toLocaleString("fr-FR")} / 5`} hint="avis liés à la file" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={card}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Satisfaction selon l’attente</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Note moyenne des clients selon le temps qu’ils ont attendu</p>
              <div className="mt-5 space-y-3">
                {s.ratingByWait.map((b) => (
                  <div key={b.label} className="flex items-center gap-3 text-sm">
                    <span className="w-20 shrink-0 text-slate-600 dark:text-slate-400">{b.label}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-primary-600" style={{ width: `${((b.avgRating ?? 0) / 5) * 100}%` }} />
                    </div>
                    <span className="w-24 shrink-0 text-right font-medium text-slate-900 dark:text-white">
                      {b.avgRating === null ? "–" : `${b.avgRating.toLocaleString("fr-FR")} / 5`}
                      <span className="ml-1 text-xs font-normal text-slate-500">({b.feedbacks})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className={card}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Affluence par heure</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tickets pris, pour savoir quand ouvrir plus de guichets</p>
              <div className="mt-5 flex h-36 items-end gap-1">
                {hours.map((h) => (
                  <div key={h.hour} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className="w-full rounded-t-md bg-primary-600/80" style={{ height: `${(h.tickets / maxH) * 100}%`, minHeight: h.tickets ? 4 : 0 }} title={`${h.tickets} tickets`} />
                    <span className="text-[10px] text-slate-500">{h.hour}h</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <GroupTable title="Par service" rows={s.byService} />
            <GroupTable title="Par agent" rows={s.byAgent} />
          </div>
        </>
      )}
    </div>
  );
}

function GroupTable({ title, rows }: { title: string; rows: QueueGroupStat[] }) {
  return (
    <div className={card}>
      <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 font-medium">Nom</th>
            <th className="py-2 text-right font-medium">Tickets</th>
            <th className="py-2 text-right font-medium">Attente</th>
            <th className="py-2 text-right font-medium">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2.5 text-slate-900 dark:text-white">{r.name}</td>
              <td className="py-2.5 text-right tabular-nums">{r.tickets}</td>
              <td className="py-2.5 text-right tabular-nums">{fmtMin(r.avgWaitMinutes)}</td>
              <td className="py-2.5 text-right tabular-nums">
                {r.avgRating === null ? "–" : r.avgRating.toLocaleString("fr-FR")}
                <span className="ml-1 text-xs text-slate-500">({r.feedbacks})</span>
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={4} className="py-4 text-center text-slate-500">
                —
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// ── Configuration ─────────────────────────────────────────

function Config({ siteId }: { siteId: string }) {
  const qc = useQueryClient();
  const { addToast } = useToast();
  const { data } = useQuery({ queryKey: ["queue", "config", siteId], queryFn: () => queueApi.config(siteId) });
  const [svc, setSvc] = useState({ name: "", prefix: "" });
  const [counter, setCounter] = useState("");
  const done = (title: string) => {
    qc.invalidateQueries({ queryKey: ["queue", "config", siteId] });
    addToast({ type: "success", title });
  };
  const fail = (err: unknown) => addToast({ type: "error", title: "Erreur", description: apiError(err) });

  const addService = useMutation({
    mutationFn: () => queueApi.createService({ siteId, name: svc.name.trim(), prefix: svc.prefix.trim().toUpperCase() }),
    onSuccess: () => {
      setSvc({ name: "", prefix: "" });
      done("Service ajouté");
    },
    onError: fail,
  });
  const toggleService = useMutation({
    mutationFn: (s: { id: string; isActive: boolean }) => queueApi.updateService(s.id, { isActive: !s.isActive }),
    onSuccess: () => done("Service mis à jour"),
    onError: fail,
  });
  const addCounter = useMutation({
    mutationFn: () => queueApi.createCounter({ siteId, name: counter.trim() }),
    onSuccess: () => {
      setCounter("");
      done("Guichet ajouté");
    },
    onError: fail,
  });
  const toggleCounter = useMutation({
    mutationFn: (c: { id: string; isActive: boolean }) => queueApi.updateCounter(c.id, { isActive: !c.isActive }),
    onSuccess: () => done("Guichet mis à jour"),
    onError: fail,
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className={card}>
        <h2 className="font-semibold text-slate-900 dark:text-white">Services</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Ce que le client choisit en prenant son ticket. Le préfixe apparaît sur le ticket (A-001, B-001…).</p>
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {data?.services.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600/10 font-bold text-primary-700 dark:text-primary-400">{s.prefix}</span>
              <span className={`flex-1 text-sm ${s.isActive ? "text-slate-900 dark:text-white" : "text-slate-400 line-through"}`}>{s.name}</span>
              <button onClick={() => toggleService.mutate(s)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1a1a1a]">
                <Power className="h-3.5 w-3.5" /> {s.isActive ? "Désactiver" : "Activer"}
              </button>
            </li>
          ))}
          {data && !data.services.length && <li className="py-3 text-sm text-slate-500">Aucun service pour l’instant.</li>}
        </ul>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (svc.name.trim().length >= 2 && /^[A-Za-z]{1,3}$/.test(svc.prefix.trim())) addService.mutate();
            else addToast({ type: "error", title: "Nom (2 caractères min.) et préfixe (1 à 3 lettres) requis" });
          }}
        >
          <input value={svc.name} onChange={(e) => setSvc({ ...svc, name: e.target.value })} placeholder="Ex. Caisse" className={input} maxLength={60} aria-label="Nom du service" />
          <input value={svc.prefix} onChange={(e) => setSvc({ ...svc, prefix: e.target.value.toUpperCase() })} placeholder="A" className={`${field} w-20 shrink-0 text-center`} maxLength={3} aria-label="Préfixe" />
          <button type="submit" disabled={addService.isPending} className="flex shrink-0 items-center gap-1 rounded-xl bg-primary-600 px-3 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60">
            <Plus className="h-4 w-4" /> Ajouter
          </button>
        </form>
      </div>

      <div className={card}>
        <h2 className="font-semibold text-slate-900 dark:text-white">Guichets</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Le nom s’affiche sur l’écran TV et sur le téléphone du client quand il est appelé.</p>
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {data?.counters.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <Users className="h-4 w-4 text-slate-400" />
              <span className={`flex-1 text-sm ${c.isActive ? "text-slate-900 dark:text-white" : "text-slate-400 line-through"}`}>{c.name}</span>
              <button onClick={() => toggleCounter.mutate(c)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1a1a1a]">
                <Power className="h-3.5 w-3.5" /> {c.isActive ? "Désactiver" : "Activer"}
              </button>
            </li>
          ))}
          {data && !data.counters.length && <li className="py-3 text-sm text-slate-500">Aucun guichet pour l’instant.</li>}
        </ul>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (counter.trim()) addCounter.mutate();
          }}
        >
          <input value={counter} onChange={(e) => setCounter(e.target.value)} placeholder="Ex. Guichet 1" className={input} maxLength={40} aria-label="Nom du guichet" />
          <button type="submit" disabled={addCounter.isPending} className="flex shrink-0 items-center gap-1 rounded-xl bg-primary-600 px-3 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60">
            <Plus className="h-4 w-4" /> Ajouter
          </button>
        </form>
      </div>
    </div>
  );
}

// ── QR code et écran TV ───────────────────────────────────

function DisplayLinks({ siteId }: { siteId: string }) {
  const { data } = useQuery({ queryKey: ["queue", "links", siteId], queryFn: () => queueApi.links(siteId) });
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(key);
  };
  if (!data) return <div className={`${card} h-64 animate-pulse`} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className={`${card} flex flex-col items-center text-center`}>
        <h2 className="font-semibold text-slate-900 dark:text-white">QR code « Prenez votre ticket »</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">À imprimer et afficher à l’entrée et dans la salle d’attente.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={data.qrDataUrl} alt="QR code de prise de ticket" className="mt-4 h-56 w-56 rounded-xl border border-slate-200 bg-white p-2" />
        <a
          href={data.qrDataUrl}
          download={`file-attente-${(data.siteName || "etablissement").toLowerCase().replace(/\s+/g, "-")}.png`}
          className="mt-4 flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
        >
          <Download className="h-4 w-4" /> Télécharger le QR code
        </a>
        <LinkRow label="Lien du ticket" url={data.ticketUrl} copied={copied === "t"} onCopy={() => copy("t", data.ticketUrl)} />
      </div>
      <div className={card}>
        <div className="flex items-center gap-2">
          <MonitorPlay className="h-5 w-5 text-primary-600" />
          <h2 className="font-semibold text-slate-900 dark:text-white">Écran d’appel (TV)</h2>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Ouvrez ce lien en plein écran sur la TV de la salle d’attente : le numéro appelé et le guichet s’affichent en grand, avec un signal sonore (touchez l’écran une fois pour activer le son).
        </p>
        <LinkRow label="Lien de l’écran" url={data.displayUrl} copied={copied === "d"} onCopy={() => copy("d", data.displayUrl)} />
        <a href={data.displayUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#1a1a1a]">
          <ExternalLink className="h-4 w-4" /> Ouvrir l’écran
        </a>
        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-[#111] dark:text-slate-400">
          <p className="font-medium text-slate-900 dark:text-white">Le parcours du client</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Il scanne le QR code et choisit un service.</li>
            <li>Il suit sa position sur son téléphone, qui sonne quand c’est son tour.</li>
            <li>Après le service, son téléphone lui demande son avis : l’avis est relié au guichet, à l’agent et au temps d’attente.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

function LinkRow({ label, url, copied, onCopy }: { label: string; url: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="mt-4 w-full text-left">
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-[#111]">
        <code className="flex-1 truncate text-xs text-slate-700 dark:text-slate-300">{url}</code>
        <button onClick={onCopy} aria-label="Copier le lien" className="rounded-lg p-1.5 hover:bg-slate-200 dark:hover:bg-[#1a1a1a]">
          {copied ? <Check className="h-4 w-4 text-primary-600" /> : <Copy className="h-4 w-4 text-slate-600" />}
        </button>
      </div>
    </div>
  );
}
