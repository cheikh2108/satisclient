"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BellRing, CheckCircle2, Clock, Loader2, Megaphone, UserCheck, UserX } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { apiError, queueApi } from "@/lib/api/queue";

const card = "rounded-2xl border border-slate-200/70 bg-white p-5 dark:border-slate-800/60 dark:bg-[#0a0a0a]";
const field = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-[#111]";
const input = `w-full ${field}`;
const ghostBtn =
  "flex flex-col items-center gap-1 rounded-2xl border border-slate-200 px-3 py-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#1a1a1a]";
const STORAGE = "sc-desk";

interface DeskPrefs {
  siteId: string;
  counterId: string;
  serviceIds: string[];
}

function readPrefs(): Partial<DeskPrefs> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE) || "{}");
  } catch {
    return {};
  }
}

const minutesBetween = (from: string, to: string | number) => Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000));

function Desk() {
  const params = useSearchParams();
  const qc = useQueryClient();
  const { addToast } = useToast();
  const { data: sitesData } = useQuery({ queryKey: ["queue", "sites"], queryFn: queueApi.sites });
  const sites = useMemo(() => sitesData ?? [], [sitesData]);

  const [prefs, setPrefs] = useState<DeskPrefs>({ siteId: "", counterId: "", serviceIds: [] });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const saved = readPrefs();
    const site = params.get("site") || saved.siteId || "";
    const same = saved.siteId === site;
    setPrefs({ siteId: site, counterId: same ? saved.counterId || "" : "", serviceIds: same ? saved.serviceIds || [] : [] });
  }, [params]);
  useEffect(() => {
    if (prefs.siteId) {
      try {
        localStorage.setItem(STORAGE, JSON.stringify(prefs));
      } catch {
        /* stockage indisponible */
      }
    }
  }, [prefs]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const siteId = sites.some((s) => s.id === prefs.siteId) ? prefs.siteId : sites[0]?.id || "";
  const { data: config } = useQuery({ queryKey: ["queue", "config", siteId], queryFn: () => queueApi.config(siteId), enabled: !!siteId });
  const counters = config?.counters.filter((c) => c.isActive) ?? [];
  const counterId = counters.some((c) => c.id === prefs.counterId) ? prefs.counterId : counters[0]?.id || "";
  const counterName = counters.find((c) => c.id === counterId)?.name;

  const { data: desk, isLoading } = useQuery({
    queryKey: ["queue", "desk", siteId, counterId],
    queryFn: () => queueApi.desk(siteId, counterId || undefined),
    enabled: !!siteId,
    refetchInterval: 5000,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["queue", "desk", siteId] });
  const fail = (err: unknown) => {
    addToast({ type: "error", title: "Action impossible", description: apiError(err) });
    refresh();
  };

  const callNext = useMutation({
    mutationFn: () => queueApi.callNext(counterId, prefs.serviceIds),
    onSuccess: (r) => {
      if (!r.ticket) addToast({ type: "info", title: "Personne en attente pour vos services" });
      refresh();
    },
    onError: fail,
  });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "recall" | "start" | "complete" | "no-show" }) => queueApi.action(id, action),
    onSuccess: (_r, v) => {
      if (v.action === "complete") addToast({ type: "success", title: "Service terminé", description: "Le client est invité à donner son avis sur son téléphone." });
      refresh();
    },
    onError: fail,
  });

  const waitingForMe = (desk?.waiting ?? []).filter((w) => !prefs.serviceIds.length || prefs.serviceIds.includes(w.serviceId));
  const current = desk?.current;
  const busy = callNext.isPending || act.isPending;
  const toggleService = (id: string) =>
    setPrefs((p) => ({ ...p, siteId, serviceIds: p.serviceIds.includes(id) ? p.serviceIds.filter((x) => x !== id) : [...p.serviceIds, id] }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link href="/dashboard/queue" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">
            <ArrowLeft className="h-4 w-4" /> File d’attente
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">{counterName || "Guichet"}</h1>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <select aria-label="Établissement" value={siteId} onChange={(e) => setPrefs({ siteId: e.target.value, counterId: "", serviceIds: [] })} className={`${input} sm:w-56`}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select aria-label="Guichet" value={counterId} onChange={(e) => setPrefs((p) => ({ ...p, siteId, counterId: e.target.value }))} className={`${input} sm:w-44`}>
            {counters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {config && !counters.length ? (
        <div className={`${card} text-center text-sm text-slate-600 dark:text-slate-400`}>
          Aucun guichet actif dans cet établissement. Un responsable peut en ajouter dans{" "}
          <Link href="/dashboard/queue" className="font-medium text-primary-600 underline">
            File d’attente → Services et guichets
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <div className={`${card} p-6 sm:p-8`}>
              {isLoading ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                </div>
              ) : current ? (
                <div className="text-center">
                  <p className="text-sm font-medium uppercase tracking-widest text-slate-500">
                    {current.status === "serving" ? "En cours de service" : "Client appelé"} · {current.service.name}
                  </p>
                  <p className="mt-2 text-7xl font-black tracking-tight text-slate-900 dark:text-white sm:text-8xl">{current.label}</p>
                  <p className="mt-3 flex items-center justify-center gap-3 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-4 w-4" /> a attendu {minutesBetween(current.issuedAt, current.calledAt ?? now)} min
                    </span>
                    {current.recallCount > 0 && <span>· {current.recallCount} rappel(s)</span>}
                  </p>
                  <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {current.status === "called" && (
                      <>
                        <button disabled={busy} onClick={() => act.mutate({ id: current.id, action: "recall" })} className={ghostBtn}>
                          <BellRing className="h-5 w-5" /> Rappeler
                        </button>
                        <button disabled={busy} onClick={() => act.mutate({ id: current.id, action: "start" })} className={ghostBtn}>
                          <UserCheck className="h-5 w-5" /> Client présent
                        </button>
                        <button disabled={busy} onClick={() => act.mutate({ id: current.id, action: "no-show" })} className={ghostBtn}>
                          <UserX className="h-5 w-5" /> Absent
                        </button>
                      </>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => act.mutate({ id: current.id, action: "complete" })}
                      className={`flex flex-col items-center gap-1 rounded-2xl bg-primary-600 px-3 py-4 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50 ${current.status === "serving" ? "col-span-2 sm:col-span-4" : ""}`}
                    >
                      <CheckCircle2 className="h-5 w-5" /> Terminer
                    </button>
                  </div>
                  <p className="mt-4 text-xs text-slate-500">« Terminer » envoie au client la demande d’avis sur son téléphone.</p>
                </div>
              ) : (
                <div className="py-6 text-center">
                  <p className="text-slate-600 dark:text-slate-400">Aucun client au guichet.</p>
                  <button
                    disabled={busy || !counterId || !waitingForMe.length}
                    onClick={() => callNext.mutate()}
                    className="mx-auto mt-5 flex items-center gap-3 rounded-2xl bg-primary-600 px-10 py-5 text-lg font-semibold text-white shadow-sm transition hover:bg-primary-700 active:scale-95 disabled:opacity-50"
                  >
                    {callNext.isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : <Megaphone className="h-6 w-6" />} Appeler le suivant
                  </button>
                  <p className="mt-3 text-sm text-slate-500">{waitingForMe.length ? `${waitingForMe.length} client(s) en attente` : "Personne en attente pour le moment"}</p>
                </div>
              )}
            </div>
            <p className="text-sm text-slate-500">
              Servis aujourd’hui à ce guichet : <span className="font-semibold text-slate-900 dark:text-white">{desk?.servedToday ?? 0}</span>
            </p>
          </div>

          <div className="space-y-6">
            <div className={card}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Services traités à ce guichet</h2>
              <p className="mt-1 text-xs text-slate-500">Aucun coché = tous les services.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {desk?.services.map((s) => {
                  const on = prefs.serviceIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      onClick={() => toggleService(s.id)}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${on ? "border-primary-600 bg-primary-600 text-white" : "border-slate-200 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300"}`}
                    >
                      {s.prefix} · {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={card}>
              <h2 className="font-semibold text-slate-900 dark:text-white">En attente ({waitingForMe.length})</h2>
              <ul className="mt-3 max-h-[420px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {waitingForMe.map((w, i) => (
                  <li key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="flex items-center gap-3">
                      <span className="w-5 text-right text-xs text-slate-400">{i + 1}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{w.label}</span>
                      <span className="text-slate-500">{desk?.services.find((s) => s.id === w.serviceId)?.name}</span>
                    </span>
                    <span className="tabular-nums text-slate-500">{minutesBetween(w.issuedAt, now)} min</span>
                  </li>
                ))}
                {!waitingForMe.length && <li className="py-4 text-center text-sm text-slate-500">Personne en attente</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeskPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      }
    >
      <Desk />
    </Suspense>
  );
}
