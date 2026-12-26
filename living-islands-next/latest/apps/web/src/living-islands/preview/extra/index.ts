import { FAMILY_DEMOS, FAMILY_EXTRAS } from "./family";
import { LEARN_DEMOS, LEARN_EXTRAS } from "./learn";
import { PEOPLE_DEMOS, PEOPLE_EXTRAS } from "./people";
import type { Extra, ExtraDemo } from "./types";

export const EXTRAS: Record<string, Extra> = { ...FAMILY_EXTRAS, ...LEARN_EXTRAS, ...PEOPLE_EXTRAS };
export const EXTRA_DEMOS: ExtraDemo[] = [...FAMILY_DEMOS, ...LEARN_DEMOS, ...PEOPLE_DEMOS];
