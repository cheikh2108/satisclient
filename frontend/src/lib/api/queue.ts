import axios from "axios";
import { apiClient } from "./client";

/** Aligné sur apiClient : NEXT_PUBLIC_API_URL doit déjà contenir /api en prod */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

/** Client sans authentification pour les pages publiques de la file d'attente. */
const publicClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

export type QueueTicketStatus = "waiting" | "called" | "serving" | "done" | "no_show" | "cancelled";

export interface QueueBrand {
  name: string;
  logoUrl: string | null;
  primaryColor: string | null;
}

export interface PublicQueueContext {
  site: { id: string; name: string; code: string | null };
  organization: QueueBrand;
  services: { id: string; name: string; prefix: string; waiting: number; estimatedMinutes: number }[];
}

export interface PublicTicket {
  label: string;
  status: QueueTicketStatus;
  service: string;
  counter: string | null;
  ahead: number;
  estimatedMinutes: number | null;
  issuedAt: string;
  calledAt: string | null;
  recallCount: number;
  site: { name: string };
  organization: QueueBrand;
  canGiveFeedback: boolean;
  feedbackGiven: boolean;
}

export interface QueueDisplay {
  site: { name: string };
  organization: QueueBrand;
  calls: { label: string; counter: string; service: string; calledAt: string; recallCount: number; active: boolean }[];
  services: { name: string; prefix: string; waiting: number }[];
  serverTime: string;
}

export interface QueueFeedbackPayload {
  overallRating: number;
  comment?: string;
  respondentName?: string;
  respondentEmail?: string;
  needsResponse?: boolean;
}

export const publicQueueApi = {
  context: async (site: string) => (await publicClient.get<PublicQueueContext>(`/public/queue/${encodeURIComponent(site)}`)).data,
  take: async (site: string, serviceId: string) =>
    (await publicClient.post<{ token: string; label: string }>(`/public/queue/${encodeURIComponent(site)}/tickets`, { serviceId })).data,
  ticket: async (token: string) => (await publicClient.get<PublicTicket>(`/public/queue/tickets/${encodeURIComponent(token)}`)).data,
  cancel: async (token: string) => (await publicClient.post(`/public/queue/tickets/${encodeURIComponent(token)}/cancel`)).data,
  feedback: async (token: string, payload: QueueFeedbackPayload) =>
    (await publicClient.post(`/public/queue/tickets/${encodeURIComponent(token)}/feedback`, payload)).data,
  display: async (site: string) => (await publicClient.get<QueueDisplay>(`/public/queue/${encodeURIComponent(site)}/display`)).data,
};

// ── Équipe ────────────────────────────────────────────────

export interface QueueServiceItem {
  id: string;
  siteId: string;
  name: string;
  prefix: string;
  isActive: boolean;
  sortOrder: number;
}

export interface QueueCounterItem {
  id: string;
  siteId: string;
  name: string;
  isActive: boolean;
}

export interface DeskTicket {
  id: string;
  label: string;
  status: QueueTicketStatus;
  issuedAt: string;
  calledAt: string | null;
  servedAt: string | null;
  recallCount: number;
  service: { id: string; name: string };
}

export interface DeskState {
  current: DeskTicket | null;
  waiting: { id: string; label: string; issuedAt: string; serviceId: string }[];
  services: { id: string; name: string; prefix: string }[];
  servedToday: number;
}

export interface QueueGroupStat {
  id: string;
  name: string;
  tickets: number;
  served: number;
  avgWaitMinutes: number | null;
  avgRating: number | null;
  feedbacks: number;
}

export interface QueueStats {
  days: number;
  tickets: number;
  served: number;
  noShow: number;
  cancelled: number;
  avgWaitMinutes: number | null;
  avgServiceMinutes: number | null;
  feedbackRate: number;
  avgRating: number | null;
  byService: QueueGroupStat[];
  byCounter: QueueGroupStat[];
  byAgent: QueueGroupStat[];
  byHour: { hour: number; tickets: number }[];
  ratingByWait: { label: string; avgRating: number | null; feedbacks: number }[];
}

export interface QueueLinks {
  siteName?: string;
  ticketUrl: string;
  displayUrl: string;
  qrDataUrl: string;
}

export const queueApi = {
  sites: async () => (await apiClient.get<{ id: string; name: string; code: string | null }[]>("/queue/sites")).data,
  config: async (siteId: string) =>
    (await apiClient.get<{ services: QueueServiceItem[]; counters: QueueCounterItem[] }>("/queue/config", { params: { siteId } })).data,
  createService: async (body: { siteId: string; name: string; prefix: string }) => (await apiClient.post("/queue/services", body)).data,
  updateService: async (id: string, body: Partial<Pick<QueueServiceItem, "name" | "prefix" | "isActive" | "sortOrder">>) =>
    (await apiClient.patch(`/queue/services/${id}`, body)).data,
  createCounter: async (body: { siteId: string; name: string }) => (await apiClient.post("/queue/counters", body)).data,
  updateCounter: async (id: string, body: Partial<Pick<QueueCounterItem, "name" | "isActive">>) =>
    (await apiClient.patch(`/queue/counters/${id}`, body)).data,
  links: async (siteId: string) => (await apiClient.get<QueueLinks>("/queue/links", { params: { siteId } })).data,
  desk: async (siteId: string, counterId?: string) =>
    (await apiClient.get<DeskState>("/queue/desk", { params: { siteId, ...(counterId ? { counterId } : {}) } })).data,
  callNext: async (counterId: string, serviceIds?: string[]) =>
    (await apiClient.post<{ ticket: DeskTicket | null }>("/queue/desk/call-next", { counterId, ...(serviceIds?.length ? { serviceIds } : {}) })).data,
  action: async (id: string, action: "recall" | "start" | "complete" | "no-show") =>
    (await apiClient.post<DeskTicket>(`/queue/tickets/${id}/${action}`)).data,
  stats: async (params: { siteId?: string; days?: number }) => (await apiClient.get<QueueStats>("/queue/stats", { params })).data,
};

/** Message d'erreur lisible depuis une réponse de l'API. */
export function apiError(err: unknown, fallback = "Une erreur est survenue") {
  const m = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(", ") : m || fallback;
}
