// Which run of each mode the site publishes (spec 006). Pure, so the rules have check examples.

export type SiteMode = 'simulated' | 'live';

/** A completed workflow run, as the GitHub API lists it, with whether its results can still be downloaded. */
export interface WorkflowRun {
  id: number;
  event: string;
  headBranch: string;
  /** The `full_name` of the repository the run's code came from. A fork has its own. */
  headRepository: string;
  createdAt: string;
  url: string;
  hasResults: boolean;
}

export interface Selection {
  /** The newest eligible run with results, whose report the site shows. */
  published?: WorkflowRun;
  /** Live only: a newer eligible run that left no results, so the page can say it was not published. */
  unpublished?: WorkflowRun;
}

/**
 * The events whose results may be published. Never a pull request: its run may come from a fork,
 * and the publishing workflow can deploy the site.
 */
export const PUBLISHED_EVENTS: Record<SiteMode, readonly string[]> = {
  simulated: ['push'],
  live: ['schedule', 'workflow_dispatch'],
};

/** Whether a run may supply a report: on main, from this repository, with an event of its mode. */
export function isEligible(run: WorkflowRun, mode: SiteMode, repository: string): boolean {
  return run.headBranch === 'main' && run.headRepository === repository && PUBLISHED_EVENTS[mode].includes(run.event);
}

/**
 * The newest eligible run with results. For live, also the newest eligible run when it is newer and
 * left none, for example after a failed key search. For simulated, a run without results is a run
 * cancelled by a newer push, so it gets no note.
 */
export function selectRun(runs: readonly WorkflowRun[], mode: SiteMode, repository: string): Selection {
  const eligible = runs
    .filter((run) => isEligible(run, mode, repository))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const published = eligible.find((run) => run.hasResults);
  const newest = eligible[0];
  const unpublished = mode === 'live' && newest !== undefined && !newest.hasResults ? newest : undefined;
  return {
    ...(published ? { published } : {}),
    ...(unpublished ? { unpublished } : {}),
  };
}
