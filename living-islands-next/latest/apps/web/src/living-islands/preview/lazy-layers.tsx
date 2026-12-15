"use client";

/* ------------------------------------------------------------------------------------------------
 * The heavy layers the preview shell opens over the map, loaded only when they open (perf P-03): React.lazy plus
 * Suspense with a calm empty layer while the code arrives. Each name and its props are the same as the screen's own
 * export, so the shell only changes where it imports them from.
 *
 * The preview is bundled into one file (esbuild iife), so here each import() is still inside that file: these are the
 * split points written down for the app. In Next.js each import() becomes its own chunk as it is (or swap lazy() for
 * next/dynamic with { ssr: false }; or make the page a route of its own). See ../PERFORMANCE.md.
 *
 * Keep these modules out of every static import on the map's path, or the split does nothing: e.g. import familyStore
 * from screens/signup/signup-store (not the signup index), the mock list from screens/mocks/mock-cards and the Demo
 * menu's list from screens/misc/misc-demo-list.
 * ---------------------------------------------------------------------------------------------- */
import { Suspense, lazy, type ComponentType } from "react";

import { LayerFallback } from "../components/layer-fallback";

function layer<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Lazy = lazy(async () => ({ default: await load() }));
  function Layer(props: P) {
    return <Suspense fallback={<LayerFallback />}><Lazy {...props} /></Suspense>;
  }
  return Layer;
}

/** GAT practice, lessons, drills and mocks (with the puzzle generator, lib/gatgen.ts). */
export const GatScreen = layer(() => import("../screens/gat/gat-screen").then((m) => m.GatScreen));
/** The parent's view: reports, email, plan and tutoring cards. */
export const ParentView = layer(() => import("../screens/parent/parent-view").then((m) => m.ParentView));
/** The parent's Shared links page. */
export const SharedLinksPage = layer(() => import("../screens/parent/shared-links-page").then((m) => m.SharedLinksPage));
/** Sign-up, parent first. */
export const SignupFlow = layer(() => import("../screens/signup/signup-flow").then((m) => m.SignupFlow));
/** The parent dashboard with billing. */
export const ParentDashboard = layer(() => import("../screens/signup/parent-dashboard").then((m) => m.ParentDashboard));
/** The full mocks (maths, English Paper 1, essay checkpoint): these bring the maths bank and the English course. */
export const MocksLayer = layer(() => import("../screens/mocks/mocks-layer").then((m) => m.MocksLayer));
/** Tutoring: the family side and the tutor's dashboard. */
export const FamilyTutoring = layer(() => import("../screens/tutoring/family-tutoring").then((m) => m.FamilyTutoring));
/** The parent's application helper. */
export const FamilyApplication = layer(() => import("../screens/application/family-application").then((m) => m.FamilyApplication));
export const MentorsPage = layer(() => import("../screens/tutoring/mentors").then((m) => m.MentorsPage));
export const EssayMonitor = layer(() => import("../screens/essay-review/essay-monitor").then((m) => m.EssayMonitor)); // 16 Dec 2026: replaced MarkerConsole
export const TutorDashboard = layer(() => import("../screens/tutoring/tutor-dashboard").then((m) => m.TutorDashboard));
/** The Demo menu's misc layers: the interest page, celebrations, offline and error screens, brand options. */
export const MiscDemoLayer = layer(() => import("../screens/misc/misc-demo").then((m) => m.MiscDemoLayer));
