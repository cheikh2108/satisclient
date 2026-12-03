"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { BrandMark } from "@/components/brand-logo";

export const DEFAULT_ACCENT = "#3a5a40";

/** Habillage des pages publiques de la file d'attente (même style que le formulaire d'avis). */
export function QueueShell({
  children,
  accent = DEFAULT_ACCENT,
  orgName,
  logoUrl,
  subtitle = "File d’attente",
}: {
  children: React.ReactNode;
  accent?: string;
  orgName?: string;
  logoUrl?: string | null;
  subtitle?: string;
}) {
  return (
    <div className="min-h-screen bg-[#f5f0e8] text-[#0a0a0a]">
      <div className="h-1.5 w-full" style={{ backgroundColor: accent }} aria-hidden />
      <div className="mx-auto max-w-md px-4 py-8 sm:py-12">
        <div className="mb-6 flex items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-10 w-10 rounded-xl object-contain bg-white" />
          ) : (
            <BrandMark size={40} />
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold leading-tight">{orgName || "SatisClient"}</p>
            <p className="text-xs text-[#6a6a6a]">{subtitle}</p>
          </div>
        </div>
        {children}
        <p className="mt-8 text-center text-xs text-[#8a8a8a]">Propulsé par SatisClient</p>
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-white p-6 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)] ${className}`}>{children}</div>;
}

export function StarRating({ value, onChange, accent }: { value: number; onChange: (v: number) => void; accent: string }) {
  const [hovered, setHovered] = useState(0);
  const labels = ["", "Très insatisfait", "Insatisfait", "Correct", "Satisfait", "Très satisfait"];
  const shown = hovered || value;
  return (
    <div>
      <div className="flex justify-center gap-2" role="radiogroup" aria-label="Note">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} sur 5`}
            onMouseEnter={() => setHovered(n)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(n)}
            className="rounded-lg p-1 transition-transform active:scale-90"
          >
            <Star className="h-10 w-10" strokeWidth={1.5} style={{ color: n <= shown ? accent : "#d6d0c4", fill: n <= shown ? accent : "transparent" }} />
          </button>
        ))}
      </div>
      <p className="mt-2 h-5 text-center text-sm text-[#6a6a6a]">{labels[shown]}</p>
    </div>
  );
}

/** Clé de stockage du ticket en cours pour un établissement (pour le retrouver après un rechargement). */
export const ticketStorageKey = (site: string) => `sc-queue:${site}`;

export function readStoredTicket(site: string): { token: string; label: string } | null {
  try {
    const raw = localStorage.getItem(ticketStorageKey(site));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeTicket(site: string, ticket: { token: string; label: string } | null) {
  try {
    if (ticket) localStorage.setItem(ticketStorageKey(site), JSON.stringify(ticket));
    else localStorage.removeItem(ticketStorageKey(site));
  } catch {
    /* navigation privée : on continue sans mémoriser */
  }
}
