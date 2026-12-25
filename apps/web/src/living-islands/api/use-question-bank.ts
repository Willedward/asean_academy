"use client";
/* ------------------------------------------------------------------------------------------------
 * The question bank page's data (25 Dec 2026). Browser only.
 * One filter state; each change loads the first page again (search waits until typing pauses). "Show more" adds
 * the next page. Starring is optimistic and undone if the server refuses. Starting a set asks the server, which
 * checks the plan again; a plan refusal opens the usual plan lock sheet.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState } from "react";

import {
  browseQuestionBank,
  createBankPracticeSet,
  setQuestionSaved,
  type QuestionBankItem,
  type QuestionBankResponse,
} from "@/lib/api/question-bank";

import { lockFromApiError } from "../billing/plan-store";
import { EMPTY_FILTER, filtersToQuery, type BankFilter } from "../screens/question-bank/question-bank-rules";

export type QuestionBankApi = {
  browse: typeof browseQuestionBank;
  setSaved: typeof setQuestionSaved;
  start: typeof createBankPracticeSet;
};
export const defaultQuestionBankApi: QuestionBankApi = {
  browse: browseQuestionBank,
  setSaved: setQuestionSaved,
  start: createBankPracticeSet,
};

/** How long search waits after the last key press. */
export const SEARCH_PAUSE_MS = 300;

export interface QuestionBankState {
  filter: BankFilter;
  setFilter: (f: BankFilter) => void;
  data: QuestionBankResponse | null;
  items: QuestionBankItem[];
  /** First load or a filter change is loading. */
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  retry: () => void;
  more: () => void;
  toggleSaved: (key: string) => void;
  /** A line to show after a save or start fails. */
  notice: string | null;
  starting: boolean;
  /** Starts a set; resolves to the session id, or null when it could not start. */
  start: (keys: string[]) => Promise<string | null>;
}

export function useQuestionBank(initial: BankFilter = EMPTY_FILTER, api: QuestionBankApi = defaultQuestionBankApi): QuestionBankState {
  const [filter, setFilterState] = useState<BankFilter>(initial);
  const [query, setQuery] = useState<BankFilter>(initial);
  const [data, setData] = useState<QuestionBankResponse | null>(null);
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  /* search waits for a pause in typing; every other change applies at once */
  const setFilter = useCallback((f: BankFilter) => {
    setFilterState(f);
    setNotice(null);
  }, []);
  useEffect(() => {
    if (filter.q === query.q) { setQuery(filter); return; }
    const t = setTimeout(() => setQuery(filter), SEARCH_PAUSE_MS);
    return () => clearTimeout(t);
  }, [filter, query.q]);

  useEffect(() => {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    api.browse(filtersToQuery(query)).then(
      (response) => {
        if (id !== request.current) return;
        setData(response);
        setItems(response.items);
        setLoading(false);
      },
      () => {
        if (id !== request.current) return;
        setError("We could not load the question bank. Check your connection, then try again.");
        setLoading(false);
      },
    );
  }, [api, query, attempt]);

  const more = useCallback(() => {
    const cursor = data?.next_cursor;
    if (!cursor || loadingMore) return;
    const id = request.current;
    setLoadingMore(true);
    api.browse(filtersToQuery(query, cursor)).then(
      (response) => {
        if (id !== request.current) return;
        setData(response);
        setItems((old) => [...old, ...response.items.filter((n) => !old.some((o) => o.question_key === n.question_key))]);
      },
      () => { if (id === request.current) setNotice("We could not load more questions. Try again."); },
    ).finally(() => setLoadingMore(false));
  }, [api, data, loadingMore, query]);

  const toggleSaved = useCallback((key: string) => {
    const current = items.find((i) => i.question_key === key);
    if (!current) return;
    const saved = !current.saved;
    const flip = (value: boolean) => {
      setItems((old) => old.map((i) => (i.question_key === key ? { ...i, saved: value } : i)));
      setData((old) => (old ? { ...old, counts: { ...old.counts, saved: Math.max(0, old.counts.saved + (value ? 1 : -1)) } } : old));
    };
    flip(saved);
    setNotice(null);
    api.setSaved(key, saved).catch(() => {
      flip(!saved);
      setNotice(saved ? "We could not save that question. Try again." : "We could not remove that question from Saved. Try again.");
    });
  }, [api, items]);

  const start = useCallback(async (keys: string[]) => {
    if (!keys.length || starting) return null;
    setStarting(true);
    setNotice(null);
    try {
      const session = await api.start(keys);
      return session.session_id;
    } catch (e) {
      if (!lockFromApiError(e)) setNotice("We could not start the practice set. Try again in a moment.");
      return null;
    } finally {
      setStarting(false);
    }
  }, [api, starting]);

  return {
    filter, setFilter, data, items, loading, loadingMore, error,
    retry: () => setAttempt((n) => n + 1),
    more, toggleSaved, notice, starting, start,
  };
}
