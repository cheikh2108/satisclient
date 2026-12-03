"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  AlertCircle,
  BarChart3,
  QrCode,
  Bell,
  Check,
  ChevronRight,
  Menu,
  X,
  Building2,
  Clock,
  Users,
  Download,
  Ticket,
  MonitorPlay,
  Star,
} from "lucide-react";
import { BrandMark } from "@/components/brand-logo";

// Hook: observe element visibility
function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);
  return { ref, inView };
}

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const featuresInView = useInView();
  const stepsInView = useInView();
  const queueInView = useInView();

  // Hero fade-in on mount
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const items = el.querySelectorAll("[data-hero]");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;
    items.forEach((item, i) => {
      (item as HTMLElement).style.opacity = "0";
      (item as HTMLElement).style.transform = "translateY(18px)";
      setTimeout(
        () => {
          (item as HTMLElement).style.transition =
            "opacity 0.55s ease, transform 0.55s ease";
          (item as HTMLElement).style.opacity = "1";
          (item as HTMLElement).style.transform = "translateY(0)";
        },
        80 + i * 100,
      );
    });
  }, []);

  return (
    <>
      <style>{`
      @media (prefers-reduced-motion: no-preference) {
        .spell-fade-up { animation: spellFadeUp 0.5s ease both; }
        @keyframes spellFadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
        .spell-scale { animation: spellScale 0.4s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes spellScale { from { opacity:0; transform:scale(0.85); } to { opacity:1; transform:scale(1); } }
        .arrow-nudge { transition: transform 0.2s ease; }
        .arrow-nudge-parent:hover .arrow-nudge { transform: translateX(4px); }
      }
    `}</style>
      <div className="min-h-screen bg-white text-[#0a0a0a] font-sans">
        {/* Navigation */}
        <nav className="sticky top-0 z-50 bg-white border-b border-[#e8e3d9]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between h-16">
              {/* Logo */}
              <Link href="/" className="flex items-center gap-2">
                <BrandMark size={32} className="w-8 h-8" />
                <span className="font-bold text-lg text-[#0a0a0a] tracking-tight">
                  SatisClient
                </span>
              </Link>

              {/* Desktop Nav */}
              <div className="hidden md:flex items-center gap-8">
                <Link
                  href="#fonctionnalites"
                  className="text-sm text-[#4a4a4a] hover:text-[#3a5a40] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a5a40] rounded px-1"
                >
                  Fonctionnalités
                </Link>
                <Link
                  href="#file-attente"
                  className="text-sm text-[#4a4a4a] hover:text-[#3a5a40] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a5a40] rounded px-1"
                >
                  File d&apos;attente
                </Link>
                <Link
                  href="#tarifs"
                  className="text-sm text-[#4a4a4a] hover:text-[#3a5a40] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a5a40] rounded px-1"
                >
                  Tarifs
                </Link>
                <Link
                  href="#comment"
                  className="text-sm text-[#4a4a4a] hover:text-[#3a5a40] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a5a40] rounded px-1"
                >
                  Comment ça marche
                </Link>
              </div>

              {/* CTA Buttons */}
              <div className="hidden md:flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-sm text-[#3a5a40] font-medium hover:text-[#2d4731] transition-colors"
                >
                  Se connecter
                </Link>
                <Link
                  href="/register"
                  className="bg-[#3a5a40] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#2d4731] transition-colors"
                >
                  Essai gratuit
                </Link>
              </div>

              {/* Mobile menu button */}
              <button
                className="md:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#4a4a4a] cursor-pointer rounded-lg hover:bg-[#f5f0e8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a5a40]"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Menu de navigation"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>

            {/* Mobile Menu */}
            {mobileMenuOpen && (
              <div className="md:hidden border-t border-[#e8e3d9] py-4 space-y-3">
                <Link
                  href="#fonctionnalites"
                  className="block text-sm text-[#4a4a4a] py-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Fonctionnalités
                </Link>
                <Link
                  href="#file-attente"
                  className="block text-sm text-[#4a4a4a] py-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  File d&apos;attente
                </Link>
                <Link
                  href="#tarifs"
                  className="block text-sm text-[#4a4a4a] py-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Tarifs
                </Link>
                <Link
                  href="#comment"
                  className="block text-sm text-[#4a4a4a] py-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Comment ça marche
                </Link>
                <div className="pt-3 flex flex-col gap-2">
                  <Link
                    href="/login"
                    className="text-center border border-[#3a5a40] text-[#3a5a40] px-4 py-2 rounded-lg text-sm font-semibold"
                  >
                    Se connecter
                  </Link>
                  <Link
                    href="/register"
                    className="text-center bg-[#3a5a40] text-white px-4 py-2 rounded-lg text-sm font-semibold"
                  >
                    Essai gratuit
                  </Link>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Hero Section */}
        <section className="py-20 sm:py-28 px-4 sm:px-6 bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl" ref={heroRef}>
              <div
                data-hero
                className="inline-flex items-center gap-2 bg-[#f5f0e8] text-[#3a5a40] px-3 py-1.5 rounded-lg text-sm font-medium mb-6"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#3a5a40]" />
                Conçu pour l&apos;Afrique de l&apos;Ouest francophone
              </div>
              <h1
                data-hero
                className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#0a0a0a] mb-6 leading-[1.1]"
              >
                Gérez les feedbacks et réclamations de tous vos établissements,
                depuis une seule plateforme
              </h1>
              <p
                data-hero
                className="text-lg sm:text-xl text-[#4a4a4a] mb-8 leading-relaxed max-w-2xl"
              >
                SatisClient centralise les retours clients, du ticket
                d&apos;attente jusqu&apos;à l&apos;avis après le service,
                automatise le suivi des réclamations et mesure la satisfaction
                en temps réel. Conçu pour les entreprises opérant sur plusieurs
                établissements en Afrique.
              </p>
              <div data-hero className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/register"
                  className="arrow-nudge-parent inline-flex items-center justify-center gap-2 bg-[#3a5a40] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#2d4731] transition-colors"
                >
                  Essayer gratuitement 7 jours
                  <ChevronRight className="arrow-nudge h-4 w-4" />
                </Link>
                <Link
                  href="#fonctionnalites"
                  className="inline-flex items-center justify-center border border-[#3a5a40] text-[#3a5a40] px-6 py-3 rounded-lg font-semibold hover:bg-[#f5f0e8] transition-colors"
                >
                  Voir la démo
                </Link>
              </div>
            </div>

            {/* UI Mockup */}
            <div className="mt-16 rounded-xl border border-[#e8e3d9] bg-[#f5f0e8] p-4 sm:p-6 overflow-hidden">
              <div className="bg-white rounded-lg border border-[#e8e3d9] overflow-hidden">
                {/* Fake browser bar */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-[#e8e3d9] bg-[#fafaf8]">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#e8e3d9]" />
                    <div className="w-3 h-3 rounded-full bg-[#e8e3d9]" />
                    <div className="w-3 h-3 rounded-full bg-[#e8e3d9]" />
                  </div>
                  <div className="flex-1 mx-4 bg-[#f5f0e8] rounded px-3 py-1 text-xs text-[#8a8a8a]">
                    app.satisclient.sn/dashboard
                  </div>
                </div>
                {/* Fake dashboard */}
                <div className="p-4 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="h-5 w-40 bg-[#e8e3d9] rounded mb-1" />
                      <div className="h-3 w-24 bg-[#f5f0e8] rounded" />
                    </div>
                    <div className="h-8 w-24 bg-[#3a5a40] rounded-lg" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    {[
                      { label: "Feedbacks", value: "1 248", color: "#3a5a40" },
                      { label: "Réclamations", value: "23", color: "#c8a96e" },
                      { label: "Satisfaction", value: "87%", color: "#3a5a40" },
                      { label: "Établissements", value: "8", color: "#4a4a4a" },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="bg-[#fafaf8] border border-[#e8e3d9] rounded-lg p-3"
                      >
                        <div className="text-xs text-[#8a8a8a] mb-1">
                          {stat.label}
                        </div>
                        <div
                          className="text-xl font-bold"
                          style={{ color: stat.color }}
                        >
                          {stat.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 bg-[#fafaf8] border border-[#e8e3d9] rounded-lg p-3 h-24 flex items-end gap-1">
                      {[40, 60, 45, 75, 55, 80, 65, 90, 70, 85, 95, 88].map(
                        (h, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-sm"
                            style={{
                              height: `${h}%`,
                              backgroundColor: i === 11 ? "#3a5a40" : "#e8e3d9",
                            }}
                          />
                        ),
                      )}
                    </div>
                    <div className="bg-[#fafaf8] border border-[#e8e3d9] rounded-lg p-3">
                      <div className="text-xs text-[#8a8a8a] mb-2">
                        Réclamations actives
                      </div>
                      {[
                        { label: "Urgentes", width: "20%", color: "#ef4444" },
                        { label: "En cours", width: "55%", color: "#c8a96e" },
                        { label: "Résolues", width: "80%", color: "#3a5a40" },
                      ].map((item) => (
                        <div key={item.label} className="mb-2">
                          <div className="flex justify-between text-xs text-[#8a8a8a] mb-0.5">
                            <span>{item.label}</span>
                          </div>
                          <div className="h-1.5 bg-[#e8e3d9] rounded-full">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: item.width,
                                backgroundColor: item.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-12 sm:py-16 px-4 sm:px-6 bg-[#f5f0e8]">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
              {[
                {
                  icon: Clock,
                  value: "7 jours",
                  label: "d'essai gratuit, sans carte bancaire",
                },
                {
                  icon: Building2,
                  value: "5 minutes",
                  label: "pour configurer votre premier établissement",
                },
                {
                  icon: Users,
                  value: "6 rôles",
                  label: "utilisateurs avec permissions granulaires",
                },
                {
                  icon: Download,
                  value: "PDF & Excel",
                  label: "Rapports exportables en un clic",
                },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white mb-3">
                    <stat.icon className="h-5 w-5 text-[#3a5a40]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-[#0a0a0a] tracking-tight mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm text-[#6a6a6a]">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Problem Section */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0a0a0a] mb-4">
                Ce qui se passe sans SatisClient
              </h2>
              <p className="text-[#6a6a6a] text-lg">
                Les entreprises multi-établissements perdent de la visibilité
                sur la satisfaction de leurs clients. Les problèmes
                s&apos;accumulent, souvent en silence.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: "Des réclamations sans réponse",
                  desc: "Sans système de suivi, les réclamations restent sans réponse faute de responsable identifié et de délai imposé.",
                },
                {
                  title: "Impossible de comparer vos agences",
                  desc: "Chaque établissement gère ses retours de manière indépendante. Impossible de savoir quelle agence performe mieux ni pourquoi.",
                },
                {
                  title: "Les alertes arrivent trop tard",
                  desc: "Vous apprenez qu'un client est mécontent après qu'il soit parti, quand l'avis négatif est déjà public.",
                },
                {
                  title: "Les équipes terrain sans outils",
                  desc: "Vos responsables d'établissement n'ont pas de moyen simple pour remonter les problèmes ni consulter les tendances de leur emplacement.",
                },
              ].map((problem) => (
                <div
                  key={problem.title}
                  className="flex gap-4 p-5 rounded-xl border border-[#e8e3d9] hover:border-[#3a5a40] transition-colors"
                >
                  <div className="flex-shrink-0 w-1 bg-[#e8e3d9] rounded-full" />
                  <div>
                    <h3 className="font-semibold text-[#0a0a0a] mb-1">
                      {problem.title}
                    </h3>
                    <p className="text-sm text-[#6a6a6a] leading-relaxed">
                      {problem.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="fonctionnalites"
          className="py-16 sm:py-24 px-4 sm:px-6 bg-[#f5f0e8]"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0a0a0a] mb-4">
                Tout ce dont vous avez besoin
              </h2>
              <p className="text-[#6a6a6a] text-lg">
                Six modules intégrés pour couvrir l&apos;intégralité du cycle de
                gestion de la satisfaction client.
              </p>
            </div>
            <div
              ref={featuresInView.ref}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
            >
              {[
                {
                  icon: MessageSquare,
                  title: "Feedbacks multi-canaux",
                  desc: "Collectez les avis via QR code, formulaire web, email ou intégration in-app. Tous les retours arrivent dans un seul tableau de bord.",
                },
                {
                  icon: AlertCircle,
                  title: "Gestion des réclamations",
                  desc: "Workflow complet avec assignation, SLA automatiques et relances. Chaque réclamation a un responsable et une échéance.",
                },
                {
                  icon: BarChart3,
                  title: "Analytics temps réel",
                  desc: "Tableaux de bord par établissement, par période, par catégorie. Comparez les performances entre vos agences en un coup d'œil.",
                },
                {
                  icon: QrCode,
                  title: "QR codes par emplacement",
                  desc: "Générez un QR code unique pour chaque comptoir, salle ou point de service. Les retours sont automatiquement attribués au bon emplacement.",
                },
                {
                  icon: Ticket,
                  title: "File d'attente connectée",
                  desc: "Ticket par QR code, appel au guichet et sur écran TV, puis avis demandé juste après le service. Rapports PDF et Excel inclus pour le reste.",
                },
                {
                  icon: Bell,
                  title: "Alertes sur seuils critiques",
                  desc: "Recevez une alerte instantanée quand la satisfaction d'un établissement chute sous un seuil défini. Réagissez avant que le problème s'aggrave.",
                },
              ].map((feature, index) => (
                <div
                  key={feature.title}
                  className="bg-white rounded-xl p-6 border border-[#e8e3d9] hover:border-[#3a5a40] hover:shadow-sm transition-all cursor-default spell-fade-up"
                  style={{
                    animationDelay: featuresInView.inView
                      ? `${index * 80}ms`
                      : undefined,
                    animationPlayState: featuresInView.inView
                      ? "running"
                      : "paused",
                    opacity: featuresInView.inView ? undefined : 0,
                  }}
                >
                  <div className="w-10 h-10 rounded-lg bg-[#f5f0e8] flex items-center justify-center mb-4">
                    <feature.icon className="h-5 w-5 text-[#3a5a40]" />
                  </div>
                  <h3 className="font-semibold text-[#0a0a0a] mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-[#6a6a6a] leading-relaxed">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* File d'attente */}
        <section
          id="file-attente"
          className="py-16 sm:py-24 px-4 sm:px-6 bg-[#13201a] text-white overflow-hidden"
        >
          <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_1.05fr] gap-12 lg:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 text-[#e8d9b5] px-3 py-1.5 rounded-lg text-sm font-medium mb-6">
                <Ticket className="h-4 w-4" />
                Nouveau · File d&apos;attente
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 leading-tight">
                L&apos;avis du client, au moment exact où il vient d&apos;être
                servi
              </h2>
              <p className="text-white/70 text-lg leading-relaxed mb-10">
                Le client prend son ticket sur son téléphone, attend où il veut,
                et donne son avis dès que l&apos;agent termine. Chaque avis est
                relié au guichet, à l&apos;agent et au temps d&apos;attente
                réel.
              </p>
              <div ref={queueInView.ref}>
                <ol className="space-y-6">
                  {[
                    {
                      icon: Ticket,
                      title: "Un ticket sans papier",
                      desc: "Il scanne le QR code à l'entrée, choisit son service et voit combien de personnes sont devant lui.",
                    },
                    {
                      icon: MonitorPlay,
                      title: "Appelé au guichet",
                      desc: "Un clic de l'agent : son téléphone sonne et le numéro s'affiche sur l'écran TV de la salle.",
                    },
                    {
                      icon: Star,
                      title: "Son avis, juste après",
                      desc: "Le service terminé, son téléphone lui demande sa note. Vous voyez enfin comment l'attente pèse sur la satisfaction.",
                    },
                  ].map((step, index) => (
                    <li
                      key={step.title}
                      className="flex gap-4 spell-fade-up"
                      style={{
                        animationDelay: queueInView.inView
                          ? `${index * 120}ms`
                          : undefined,
                        animationPlayState: queueInView.inView
                          ? "running"
                          : "paused",
                        opacity: queueInView.inView ? undefined : 0,
                      }}
                    >
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-[#e8d9b5] text-[#13201a] flex items-center justify-center">
                        <step.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold mb-1">{step.title}</h3>
                        <p className="text-sm text-white/65 leading-relaxed">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Maquette : écran TV + satisfaction selon l'attente + téléphone */}
            <div className="relative sm:mb-10" aria-hidden="true">
              <div className="rounded-2xl bg-[#0b1220] border border-white/10 p-5 sm:p-6 shadow-2xl">
                <div className="flex items-center justify-between text-xs text-white/50 mb-4">
                  <span>Écran de la salle d&apos;attente</span>
                  <span className="tabular-nums">10:42</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-4">
                  <div className="rounded-xl bg-[#3a5a40] p-4 sm:p-5">
                    <div className="text-[11px] uppercase tracking-widest text-white/70">
                      Ticket appelé
                    </div>
                    <div className="text-5xl sm:text-6xl font-black tracking-tight leading-none mt-2 whitespace-nowrap">
                      A-042
                    </div>
                    <div className="mt-3 text-sm font-semibold text-[#e8d9b5]">
                      → Guichet 2
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {[
                      ["C-017", "Caisse"],
                      ["A-041", "Guichet 1"],
                      ["L-008", "Guichet 3"],
                    ].map(([label, counter]) => (
                      <li
                        key={label}
                        className="flex justify-between gap-2 whitespace-nowrap rounded-lg bg-white/5 px-3 py-2"
                      >
                        <span className="font-bold">{label}</span>
                        <span className="text-white/50">{counter}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-5 rounded-xl bg-white/5 p-4 sm:pl-48">
                  <div className="text-xs text-white/50 mb-3">
                    Satisfaction selon le temps d&apos;attente
                  </div>
                  {[
                    { label: "< 5 min", value: 4.7 },
                    { label: "5–15 min", value: 4.4 },
                    { label: "15–30 min", value: 3.9 },
                    { label: "> 30 min", value: 2.8 },
                  ].map((b) => (
                    <div
                      key={b.label}
                      className="flex items-center gap-3 text-xs mb-2 last:mb-0"
                    >
                      <span className="w-16 text-white/60">{b.label}</span>
                      <div className="flex-1 h-2 rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(b.value / 5) * 100}%`,
                            backgroundColor:
                              b.value < 3.5 ? "#c8a96e" : "#7fa886",
                          }}
                        />
                      </div>
                      <span className="w-8 text-right tabular-nums font-semibold">
                        {b.value.toLocaleString("fr-FR")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Téléphone */}
              <div className="absolute -bottom-10 -left-4 lg:-left-10 w-44 rotate-[-4deg] rounded-[2rem] bg-[#f5f0e8] border-[6px] border-[#0a0a0a] p-4 text-[#0a0a0a] shadow-2xl hidden sm:block">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#0a0a0a]/20" />
                <div className="text-[10px] uppercase tracking-widest text-[#6a6a6a]">
                  Votre ticket
                </div>
                <div className="text-3xl font-black tracking-tight">A-046</div>
                <div className="mt-2 rounded-lg bg-white p-2 text-[11px] text-[#4a4a4a]">
                  3 personnes avant vous · ~8 min
                </div>
                <div className="mt-3 text-[11px] font-semibold leading-snug">
                  Comment s&apos;est passé votre service ?
                </div>
                <div className="mt-1 flex gap-0.5 text-[#c8a96e]">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star
                      key={i}
                      className="h-4 w-4"
                      fill={i < 4 ? "currentColor" : "none"}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="comment" className="py-16 sm:py-24 px-4 sm:px-6 bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0a0a0a] mb-4">
                Opérationnel en moins d&apos;une heure
              </h2>
              <p className="text-[#6a6a6a] text-lg">
                Trois étapes pour déployer SatisClient sur l&apos;ensemble de
                vos établissements.
              </p>
            </div>
            <div
              ref={stepsInView.ref}
              className="grid grid-cols-1 md:grid-cols-3 gap-8"
            >
              {[
                {
                  step: "01",
                  title: "Configurez vos établissements",
                  desc: "Ajoutez vos agences, boutiques, établissements ou points de service dans la plateforme. Associez les responsables à chaque établissement et définissez les catégories de feedback pertinentes.",
                },
                {
                  step: "02",
                  title: "Déployez vos QR codes",
                  desc: "Chaque emplacement reçoit son QR code unique. Imprimez et affichez-les aux points de contact client. Les retours sont attribués automatiquement.",
                },
                {
                  step: "03",
                  title: "Analysez et agissez",
                  desc: "Consultez le tableau de bord en temps réel, recevez les alertes critiques et exportez vos rapports mensuels pour le comité de direction.",
                },
              ].map((step, index) => (
                <div key={step.step} className="relative">
                  {index < 2 && (
                    <div
                      className="hidden md:block absolute top-6 left-full w-full h-px bg-[#e8e3d9] z-0"
                      style={{ width: "calc(100% - 2.5rem)", left: "2.5rem" }}
                    />
                  )}
                  <div className="relative z-10">
                    <div
                      className="w-12 h-12 rounded-lg bg-[#3a5a40] text-white font-bold text-sm flex items-center justify-center mb-4 spell-scale"
                      style={{
                        animationDelay: stepsInView.inView
                          ? `${index * 150}ms`
                          : undefined,
                        animationPlayState: stepsInView.inView
                          ? "running"
                          : "paused",
                        opacity: stepsInView.inView ? undefined : 0,
                      }}
                    >
                      {step.step}
                    </div>
                    <h3 className="font-semibold text-[#0a0a0a] text-lg mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#6a6a6a] leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section
          id="tarifs"
          className="py-16 sm:py-24 px-4 sm:px-6 bg-[#f5f0e8]"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0a0a0a] mb-4">
                Tarifs transparents
              </h2>
              <p className="text-[#6a6a6a] text-lg">
                Choisissez entre une mesure ponctuelle et une écoute continue de
                vos clients.
              </p>
            </div>
            <div className="mb-10">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#3a5a40]">
                  Utilisation ponctuelle
                </p>
                <h3 className="mt-1 text-2xl font-bold text-[#0a0a0a]">
                  Campagnes de satisfaction
                </h3>
                <p className="mt-2 max-w-2xl text-sm text-[#6a6a6a]">
                  Mesurez la satisfaction à certaines périodes de l&apos;année,
                  sans abonnement permanent.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    name: "Campagne ponctuelle",
                    usage: "1 campagne",
                    price: "75 000",
                    suffix: "FCFA",
                    detail: "Une mesure complète à la demande",
                  },
                  {
                    name: "Fréquence 2",
                    usage: "2 campagnes/an",
                    price: "130 000",
                    suffix: "FCFA/an",
                    detail: "Pour deux temps forts dans l’année",
                  },
                  {
                    name: "Fréquence 3",
                    usage: "3 campagnes/an",
                    price: "180 000",
                    suffix: "FCFA/an",
                    detail: "Pour un suivi trimestriel adapté",
                  },
                  {
                    name: "Fréquence 4",
                    usage: "4 campagnes/an",
                    price: "220 000",
                    suffix: "FCFA/an",
                    detail: "Pour mesurer chaque trimestre",
                  },
                ].map((offer) => (
                  <div
                    key={offer.name}
                    className="flex flex-col rounded-xl border border-[#e8e3d9] bg-white p-5"
                  >
                    <p className="text-sm font-bold text-[#0a0a0a]">
                      {offer.name}
                    </p>
                    <p className="mt-1 text-xs text-[#8a8a8a]">{offer.usage}</p>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-2xl font-bold tracking-tight text-[#0a0a0a]">
                        {offer.price}
                      </span>
                      <span className="text-xs text-[#8a8a8a]">
                        {offer.suffix}
                      </span>
                    </div>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[#6a6a6a]">
                      {offer.detail}
                    </p>
                    <Link
                      href="/register"
                      className="mt-5 block rounded-lg bg-[#3a5a40] px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#2d4731]"
                    >
                      Démarrer une campagne
                    </Link>
                  </div>
                ))}
              </div>
            </div>
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#3a5a40]">
                Utilisation continue
              </p>
              <h3 className="mt-1 text-2xl font-bold text-[#0a0a0a]">
                Abonnements SatisClient
              </h3>
              <p className="mt-2 text-sm text-[#6a6a6a]">
                Écoutez vos clients et gérez vos réclamations toute
                l&apos;année.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  name: "Essentiel",
                  price: "25 000",
                  highlight: false,
                  features: [
                    "1 établissement",
                    "3 utilisateurs",
                    "1 000 feedbacks/mois",
                    "Rapports basiques",
                    "Support email",
                  ],
                  cta: "Commencer",
                },
                {
                  name: "Pro",
                  price: "60 000",
                  highlight: true,
                  badge: "Recommandé",
                  features: [
                    "5 établissements",
                    "10 utilisateurs",
                    "5 000 feedbacks/mois",
                    "Rapports PDF et Excel",
                    "Support prioritaire",
                    "Alertes configurables",
                  ],
                  cta: "Commencer",
                },
                {
                  name: "Business",
                  price: "125 000",
                  highlight: false,
                  features: [
                    "15 établissements",
                    "30 utilisateurs",
                    "Feedbacks illimités",
                    "SLA garanti",
                    "Accès API",
                    "Manager dédié",
                  ],
                  cta: "Commencer",
                },
                {
                  name: "Institution",
                  price: "Sur devis",
                  highlight: false,
                  features: [
                    "Établissements illimités",
                    "Utilisateurs illimités",
                    "Feedbacks illimités",
                    "Déploiement sur site possible",
                    "Formation incluse",
                    "Support 24/7",
                  ],
                  cta: "Nous contacter",
                },
              ].map((plan) => (
                <div
                  key={plan.name}
                  className={`relative rounded-xl p-6 flex flex-col ${
                    plan.highlight
                      ? "bg-[#3a5a40] text-white border-2 border-[#3a5a40]"
                      : "bg-white border border-[#e8e3d9]"
                  }`}
                >
                  {plan.badge && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="bg-[#c8a96e] text-white text-xs font-semibold px-3 py-1 rounded-lg whitespace-nowrap">
                        {plan.badge}
                      </span>
                    </div>
                  )}
                  <div className="mb-4">
                    <h3
                      className={`font-bold text-lg mb-1 ${plan.highlight ? "text-white" : "text-[#0a0a0a]"}`}
                    >
                      {plan.name}
                    </h3>
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`text-3xl font-bold tracking-tight ${plan.highlight ? "text-white" : "text-[#0a0a0a]"}`}
                      >
                        {plan.price}
                      </span>
                      {!plan.price.includes("FCFA/an") &&
                        !plan.price.includes("devis") && (
                          <span
                            className={`text-sm ${plan.highlight ? "text-[#a8c8ae]" : "text-[#8a8a8a]"}`}
                          >
                            FCFA/mois
                          </span>
                        )}
                    </div>
                  </div>
                  <ul className="space-y-2 flex-1 mb-6">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-sm"
                      >
                        <Check
                          className={`h-4 w-4 flex-shrink-0 mt-0.5 ${plan.highlight ? "text-[#a8c8ae]" : "text-[#3a5a40]"}`}
                        />
                        <span
                          className={
                            plan.highlight ? "text-[#e8f0e9]" : "text-[#4a4a4a]"
                          }
                        >
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={
                      plan.cta === "Nous contacter"
                        ? "mailto:contact@satisclient.sn"
                        : "/register"
                    }
                    className={`block text-center px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                      plan.highlight
                        ? "bg-white text-[#3a5a40] hover:bg-[#f5f0e8]"
                        : "bg-[#3a5a40] text-white hover:bg-[#2d4731]"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              ))}
            </div>
            <p className="text-center text-sm text-[#8a8a8a] mt-6">
              Les abonnements continus incluent 7 jours d&apos;essai gratuit.
              Aucune carte bancaire requise.
            </p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 bg-[#3a5a40]">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-4">
              Prêt à centraliser vos feedbacks ?
            </h2>
            <p className="text-[#a8c8ae] text-lg mb-8">
              Démarrez votre essai gratuit aujourd&apos;hui. Configurez votre
              premier établissement en cinq minutes, sans engagement ni carte
              bancaire.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 bg-white text-[#3a5a40] px-6 py-3 rounded-lg font-semibold hover:bg-[#f5f0e8] transition-colors"
              >
                Essayer gratuitement 7 jours
                <ChevronRight className="h-4 w-4" />
              </Link>
              <a
                href="mailto:contact@satisclient.sn"
                className="inline-flex items-center justify-center border border-[#a8c8ae] text-[#a8c8ae] px-6 py-3 rounded-lg font-semibold hover:bg-[#2d4731] hover:text-white hover:border-white transition-colors"
              >
                Contacter l&apos;équipe
              </a>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-white border-t border-[#e8e3d9] py-10 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BrandMark size={28} className="w-7 h-7" />
                  <span className="font-bold text-[#0a0a0a] tracking-tight">
                    SatisClient
                  </span>
                </div>
                <p className="text-xs text-[#8a8a8a] max-w-xs">
                  Plateforme de gestion de la satisfaction client pour les
                  entreprises d&apos;Afrique de l&apos;Ouest.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <Link
                  href="/privacy"
                  className="text-sm text-[#6a6a6a] hover:text-[#3a5a40] transition-colors"
                >
                  Politique de confidentialité
                </Link>
                <Link
                  href="/cgu"
                  className="text-sm text-[#6a6a6a] hover:text-[#3a5a40] transition-colors"
                >
                  CGU
                </Link>
                <a
                  href="mailto:contact@satisclient.sn"
                  className="text-sm text-[#6a6a6a] hover:text-[#3a5a40] transition-colors"
                >
                  Contact
                </a>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-[#e8e3d9]">
              <p className="text-xs text-[#8a8a8a]">
                SatisClient &copy; {new Date().getFullYear()} — Tous droits
                réservés
              </p>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
