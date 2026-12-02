# Schedule recovery and revision (SRRT) – module history

From v2.7 the module is developed inside the Baseline Review Tool (section “Schedule recovery and revision”). Earlier versions were a standalone HTML file.

```
  v3.5 (2026-12-02) Option D (with Apply D to) shown beside A, B, C in step 4, kept in step with step 6.
  v3.4 (2026-12-02) Guide steps 4 (restart at the data date), 5 (cost loading of added scope) and 6 (whole-day remaining durations); option D for activities that still restart after the data date.
  v3.3 (2026-12-02) Out-of-sequence case 4 (predecessor not started, successor complete): link always deleted; open ends it leaves go first to the logic review with a recommendation, highlighted; no automatic tie.
  v3.2 (2026-12-02) Option D placed directly under option A in step 6 (Planned = actual); step 4 heading points to it.
  v3.1 (2026-12-01) Native section of the Baseline Review Tool v9.51: engine in the tool's engine (E.rr), no shadow root (IDs rr-*, styles scoped to #srrt), Recovery planner levers as pinned changes, Word recovery report in the tool's layout. Same results as v3.0.
  v3.0 (2026-12-01) No limits on the levers by default (run until the target is met; only physical floors and the exclusion list remain; crews worked out without a maximum); reasons shown when the target cannot be met; settings saved with the project instead of the browser.
  v2.9 (2026-12-01) Phones and tablets: timeline drawn at its shown width, one-column layouts, step bar scrolls sideways, changes as cards on a phone, settings fields no longer overlap.
  v2.8 (2026-12-01) Design C: overview first (result, before / after timeline, figures, levers, health, steps), one step at a time, steps renumbered 1–6, the Baseline Review Tool's colours and font.
  v2.7 (2026-12-01) Runs as the section “Schedule recovery and revision” of the Baseline Review Tool v9.48: sealed screen (shadow root), the tool's downloads, permissions, activity log and AI settings (admin only); uses XERs already loaded in other sections.
  Schedule Recovery and Revision Tool  (merge of "P6 Recovery Schedule Tool v1.2" and "Schedule Revision and Recovery Tool v0.7")
  v2.6 (2026-12-01) Optional original baseline XER: baseline date of every target milestone shown next to the forecast,
        used to fill the target dates (or to add every late baseline milestone); kept in the project file.
  v2.5 (2026-12-01) Target milestones entered by the user (one for project completion or several for phases), each with
        its own date. Illogical lags (FS with a lag, SS lag longer than the predecessor, FF lag longer than the successor)
        are reported in the health check and squeezed first in recovery, down to their logical value. Fixes: total float
        and late dates now apply constraints (as P6) and are checked against P6 on load; a run that reaches the step limit
        says so; after a split by option D, duration changes are logged on Part 2.
  v2.4 (2026-12-01) Completed activities (planned = actual) no longer depend on the A / B / C switch.
  v2.3 (2026-12-01) Option D splits the budget by each activity's own % complete type (physical, duration or units, as P6
        calculates it), so the completed part carries exactly the earned value and planned % = actual %. Earned % before
        and after shown per split, with a check. Earned % in the programme summary now follows the % complete type.
  v2.2 (2026-12-01) Option D for in-progress activities: split at the data date into Part 1 (completed) and Part 2 (not
        started), FS+0 between them, names "Part 1 / Part 2", resources divided by duration, physical % or actual units,
        links placed so that no P6 date moves (or all predecessors to Part 1 / successors to Part 2). D is separate from
        A / B / C: use it alone, after A / B / C for what they leave, or for listed activities only. New log sheet.
  v2.1 (2026-12-01) Type of schedule chosen up front (recovery, or revised with a new finish date and / or scope changes).
        Planned = actual step added from v0.7 (guide step 7): in-progress alignment with methods A / B / C in the user's
        order and all their limits, completed activities set to their actual dates and durations, planned % vs actual %
        check, alignment and original-actual-start sheets in the log.
  v2.0 (2026-12-01) Core merge on the v1.2 engine: logic clean-up before recovery (out-of-sequence correction, as-built
        rewrite, open-end ties), logic review workbook (recommendations out, decisions in), scope changes from an Excel
        list or a previous XER, revised-schedule mode (revised contract finish), crew / 2nd-shift model that sets the
        required action, resources and extra workers for every change, finish ties on fast-tracked links, validation of
        the written XER (re-read from its bytes), compressed Excel log, project file, package download, works offline.
        Engine fixes: calendars without a VIEW block were read with extra hours on the last weekday; the SS-lag basis
        is now calibrated against P6's own dates at load.
  --- history of P6 Recovery Schedule Tool ---
  v1.2 (2026-12-01) Health check + holiday fixer, exact tie, in-progress methods A/B/C, pinned changes,
        cost rates and totals, multiple target milestones, previous-decision memory (blocks rejected
        levers, compares runs), before/after Gantt, print / PDF summary, Health Check sheet in the log.
  v1.1 (2026-12-01) QA release: incremental CPM (about 6x faster), resource-dependent activities crashable,
        empty-calendar fallback, settings sanitising, expected-finish activities excluded, better
        start-point detection for parallel branches, LF-safe XER parsing, Stop button, error display
        in run log, LP table refresh on finish change, holiday warnings, input validation.
  v1.0 (2026-11-25) first release.
```
