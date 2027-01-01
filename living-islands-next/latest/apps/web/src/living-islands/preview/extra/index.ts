import { FAMILY_DEMOS, FAMILY_EXTRAS } from "./family";
import { LEARN_DEMOS, LEARN_EXTRAS } from "./learn";
import { PEOPLE_DEMOS, PEOPLE_EXTRAS } from "./people";
import { PARENT_HOME_DEMOS, PARENT_HOME_EXTRAS } from "./parent-home";
import { TEST_SEASON_DEMOS, TEST_SEASON_EXTRAS } from "./test-season";
import { TEAM_DEMOS, TEAM_EXTRAS } from "./team";
import { SUPPORT_DEMOS, SUPPORT_EXTRAS } from "./support";
import { BILLING_DEMOS, BILLING_EXTRAS } from "./billing";
import { PRACTICE_TOOLS_DEMOS, PRACTICE_TOOLS_EXTRAS } from "./practice-tools";
import type { Extra, ExtraDemo } from "./types";

export const EXTRAS: Record<string, Extra> = { ...FAMILY_EXTRAS, ...LEARN_EXTRAS, ...PEOPLE_EXTRAS, ...SUPPORT_EXTRAS, ...PARENT_HOME_EXTRAS, ...TEST_SEASON_EXTRAS, ...TEAM_EXTRAS, ...BILLING_EXTRAS, ...PRACTICE_TOOLS_EXTRAS };
export const EXTRA_DEMOS: ExtraDemo[] = [...FAMILY_DEMOS, ...LEARN_DEMOS, ...PEOPLE_DEMOS, ...SUPPORT_DEMOS, ...PARENT_HOME_DEMOS, ...TEST_SEASON_DEMOS, ...TEAM_DEMOS, ...BILLING_DEMOS, ...PRACTICE_TOOLS_DEMOS];
