/* The live league from the test-only engagement routes (port slice 11, 3 Dec 2026). App-only.
 * The server counts the XP and ranks the table; nothing is worked out here. */
import {
  getEngagementProgress,
  getLeagueStandings,
  setLeagueOptIn,
  type EngagementProgress,
  type LeagueMode,
  type LeagueStandings,
} from "@/lib/api/engagement-preview";

import type { LeagueView, LiveLeague } from "../screens/league/league-view";

export function leagueViewFromApi(p: EngagementProgress, board: LeagueStandings | null): LeagueView {
  const on = p.league.opted_in;
  return {
    title: p.league.title,
    eligible: p.league.eligible,
    optedIn: on,
    alias: on ? p.league.alias : null,
    weekXp: p.week_xp,
    dayXp: p.day_xp,
    dayCap: p.daily_xp_cap,
    table: on && board
      ? { weekStart: board.week_start, timezone: board.timezone, rows: board.entries.map((e) => ({ id: e.entry_id, alias: e.alias, xp: e.xp, rank: e.rank, you: e.is_you })) }
      : null,
  };
}

/** The league screens' data source: the real league when it is switched on, otherwise the test preview. */
export function makeLiveLeague(mode: LeagueMode = "preview"): LiveLeague {
  async function load(): Promise<LeagueView> {
    const p = await getEngagementProgress(mode);
    /* the standings answer 403 to anyone not taking part, so they are only asked for then */
    const board = p.league.assigned && p.league.eligible && p.league.opted_in ? await getLeagueStandings(mode) : null;
    return leagueViewFromApi(p, board);
  }
  return {
    load,
    async setOptIn(on) {
      await setLeagueOptIn(on, mode);
      return load();
    },
  };
}

export const liveLeague: LiveLeague = makeLiveLeague("preview");
