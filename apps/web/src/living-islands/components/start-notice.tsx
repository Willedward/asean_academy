/* The calm page a "start the checkpoint" route shows while it opens the session, or when it can't (locked, already
 * passed, too many requests). Cream page, one white hairline card, a Fraunces title and one way back. The words come
 * from the caller, so the messages stay exactly as they were. */
import { RS } from "./route-shell-styles";

export function StartNotice({
  error,
  backHref,
  backLabel,
  waiting = "Getting your checkpoint ready",
  place = "fixed inset-0",
}: {
  error: string | null;
  backHref: string;
  backLabel: string;
  waiting?: string;
  /** How the cream page sits in its frame: fixed over the whole window, or absolute inside a study frame. */
  place?: string;
}) {
  return (
    <main id="main-content" className={`${place} z-10 overflow-y-auto bg-[#fffaf0]`}>
      <div className={`${RS.page} max-w-[560px]! pt-10 md:pt-16`}>
        <section className={`${RS.card} gap-3! px-6! py-6!`}>
          <h1 className={`${RS.title} text-[28px]! md:text-[32px]!`}>Checkpoint</h1>
          {error ? (
            <>
              <p role="alert" className={RS.text}>{error}</p>
              <a className={`${RS.primary} mt-1`} href={backHref}>{backLabel}</a>
            </>
          ) : (
            <p role="status" className={RS.lead}>{waiting}</p>
          )}
        </section>
      </div>
    </main>
  );
}
