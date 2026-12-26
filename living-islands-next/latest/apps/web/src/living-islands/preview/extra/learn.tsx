import { lazyScreen, type Extra, type ExtraDemo } from "./types";

/* After your mock, Why I miss questions and Mock day (students), and the parent's page about the mock day. */
export const LEARN_EXTRAS: Record<string, Extra> = {
  "after-mock": { title: "After your mock", brand: false, Screen: lazyScreen(() => import("../../screens/after-mock/after-mock").then((m) => m.AfterMock)) },
  mistakes: { title: "Why I miss questions", brand: false, Screen: lazyScreen(() => import("../../screens/review/mistakes-page").then((m) => m.MistakesPage)) },
  "mock-day": { title: "Mock day", brand: false, Screen: lazyScreen(() => import("../../screens/mock-day/mock-day").then((m) => m.MockDay)) },
  "mock-day-parent": { title: "Mock day (parent)", brand: true, Screen: lazyScreen(() => import("../../screens/mock-day/mock-day-parent").then((m) => m.MockDayParent)) },
};
export const LEARN_DEMOS: ExtraDemo[] = [
  { title: "After a mock, and mistakes", items: [
    ["After your maths mock", "after-mock:maths"], ["After your English mock", "after-mock:english"], ["After your GAT mock", "after-mock:gat"],
    ["Why I miss questions", "mistakes"], ["Why I miss questions: new student", "mistakes:empty"],
  ] },
  { title: "Mock day on paper", items: [
    ["Mock day: get ready", "mock-day:plan"], ["Mock day: the clock", "mock-day:during"], ["Mock day: type in answers", "mock-day:answers"],
    ["Mock day: results (sample)", "mock-day:report:sample"], ["Mock day (parent)", "mock-day-parent"], ["Mock day (parent, Bahasa Indonesia)", "mock-day-parent:id"],
  ] },
];
