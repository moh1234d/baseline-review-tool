## v9.94 (2026-12-24) — Screenshots for every setting (guide v6, 129 pages)
- Settings pages of the user guide now show a picture of each control beside its explanation (75 pages).
- Corrected defaults that were wrong in guide v5: red delivery flag 7 days (not 14), tight front 3 days (not 7), slips listed from 1 day (not 4), re-validate after every tick On (not Manual).
- Guide only: no calculation or tool setting changed.

## v9.93 (2026-12-24) — User guide for first-time users (guide v5, 101 pages)
- Start here: what the tool is, the schedule words used, the first 15 minutes, the common buttons.
- Every tool: what it is, when to use it, what you need, what you get, first steps.
- Settings explained one by one: what it does, default, when to change it (replaces the short settings tables).

## v9.92 (2026-12-24) — A user guide inside each tool, and the combined guide
- **📖 Guide** button at the top of every tool page opens that tool's own pages (guide v4), with a PDF download for that tool and one for the whole guide.
- **Read the full guide** on Home; the Home and sidebar downloads give the combined guide.
- The PDFs are now made from page images (text in them cannot be searched).

## v9.91 (2026-12-24) — User guide download
- The user guide (PDF, 52 pages, guide v3) is inside the tool: **Download user guide** on the Home page and **User guide (PDF)** at the bottom of the sidebar.
- Works in the offline copy too; it does not need the export permission.

## v9.90 (2026-12-14) — Check R8: resource assigned twice to the same activity
- New check **R8 · Resource assigned twice to the same activity** (Cost & resources): lists every activity that carries the same resource more than once, with the extra budget the copies add (P6 adds every assignment), whether the copies are identical or differ, and the fix ("Delete the extra assignment of …"). Evidence: the budget in the file and without the extra copies.
- Quick review › cash flow: a warning above the chart when the file has double assignments – how much they add, the budget with and without them, and the list of activities.
- Project setup › "Resource assigned twice to the same activity": **count every copy, as P6 does** (default) or **count it once** (the extra copies are removed when a file is read, on every page; R8 still reports them).
- Found on P0030-CNT939-Rev-BL (14-12-2026, DD 05-12): 176 activities with the cost resource assigned twice, extra 933,500.00 – the file holds 133,803,404.28; counted once it is 132,869,904.28, the figure P6 shows.

## v9.89 (2026-12-14) — Loops: diagram, step-through and the links to break (check L6)
- Under the L6 "Invalid links and circular logic" table (Quick review and full review) a **Loop diagram** for each loop: its shortest closed path drawn as a chain of activities (ID, name) with each link's type and lag, ending with the arrow back to the first activity that closes the loop.
- **Step-through**: ◀ ▶ follow the loop link by link (predecessor → type / lag → successor), highlighted in the drawing; choose the loop from the list when there are several.
- **Links to remove**: the fewest links whose removal leaves no loop (greedy ordering of the loop's activities, start dates on ties); links that go back in time (successor starts before its predecessor) first. Shown ✂ red dashed in the drawing, listed with the reason, "Show" jumps to the link.
- The "Suggested correct logic" column of the L6 table is filled: "Remove the FS link to … – it goes back in time / closes the loop" on the activity to change, "fixed when the ✂ links are removed" on the others. The check's evidence lists each loop's size, path length and links to remove.
- Tested: a 60-activity sewer delivery loop and a 3-activity loop – one link each, and removing them leaves no loop.

## v9.88 (2026-12-14) — Back / Next navigation on step pages
- Every page that works in steps has a navigation bar at the top and the bottom: ◀ Back (previous step's name), "step n of N" with the step name and a dot per step (click a dot to jump), Next ▶ (next step's name). The bottom bar also has a back-to-top button.
- Full review: Project setup → Load files → Confirmations → Run checks → Report (only the steps the user may see).
- Look-ahead planner: Baseline & update → Build & review → Compare & mitigate → Report; Next is disabled until an update is loaded.
- The bar comes back by itself whenever a page redraws; on a phone the arrows show without their labels.

## v9.87 (2026-12-14) — Look-ahead: original baseline vs update
- Step 1 now has two slots: **Original baseline** (optional) and **Progress update**. The baseline comes from the Baseline in Project files by itself; it can also be loaded on the page or switched off ("Do not use a baseline").
- New tab **Baseline vs update**: the same weeks (data date of the update + 3, 4 or 12 weeks – the fronts, manpower or procurement window) in both schedules. Headline: share of the project's work planned in these weeks (baseline → update, weighted as in P6), activities overdue against the baseline, moved out of these weeks, in the weeks but later than baseline, forecast finish against the baseline. Chart of workers a day per week, baseline vs update; "where the baseline's work went". Activity list with baseline and current dates, start / finish variance, % done and where it went (overdue · later than baseline · moved out · brought in · not in the baseline · on baseline · finished), with filters.
- Procurement and open fronts lists show the installation / start date in the baseline and the variance when a baseline is loaded.
- Management report: a paragraph and a section "Against the original baseline"; Excel: sheet "Baseline vs update".
- Cluster D2 (baseline vs 12 Nov update, 4 weeks): baseline planned 3.3 % of the project in these weeks, the update 3.2 %; 346 activities overdue against the baseline, 207 moved out, 195 later than baseline; workers a day 259–345 (baseline) against 74–227 (update); finish +42 days.

## v9.86 (2026-12-14) — Look-ahead: resizable columns, full descriptions
- Look-ahead planner tables (procurement, open fronts, mobilisation, trades, delayed activities with mitigation): drag the divider at the right edge of any column header to resize it; the widths are saved in this browser per table and kept on every redraw and visit. Double-click a divider to reset that column; Settings › "Reset column widths" resets all.
- Descriptions are shown in full and wrap inside the cell (no more "…" cut): material, needed for, activity, contractor, plot.

## v9.85 (2026-12-13) — Look-ahead: engineering submittals are not material
- Procurement window: shop drawing (SD) submittals and approvals, drawings, layouts, design, calculations, method statements, coordination, RFIs and as-builts are engineering, not material, and are no longer listed – unless the name also says material, delivery, supply of, procurement, purchase, fabrication or manufacture. "Water supply" in a drawing name no longer counts as supply.
- A material is listed only when it is linked to site work (not to a drawing, approval or design step).
- Cluster D2 12 Nov: 5 materials in the next 12 weeks (plaster, cement, ready plaster, home automation provisions) instead of 95+ SD items flagged red; Branded Residence 12 Nov: 186 materials (dry walls, ceiling tiles, cement boards …); Hilton unchanged in kind (923).

## v9.84 (2026-12-12) — Look-ahead planner and management flags report
- New menu section **Plan ahead**: **Look-ahead planner** and **Management flags report**. The planner takes the Current update from Project files by itself (or an XER loaded on the page) and works in four steps: load, build & review, compare & mitigate, report. Filter by contractor / package and plot / building.
- **Procurement window (12 weeks)**: every procurement activity linked to construction work starting in the window (procurement WBS, or submittal / approval / order / fabrication / delivery activities). For each material: installation date, the date it must be on site (installation − 30 days; long lead 60, bulk / local 14 – categories editable), its procurement status read from the chain in the schedule (not submitted → submitted → approved → ordered → in fabrication → delivery → delivered), expected delivery and the order-by date (on-site date − lead time from Relationship bank › Lead times or the schedule's own steps − approval time). Red: delivery less than 7 days before installation, or order-by passed and not ordered. Yellow: on site later than the rule, order-by within 14 days, or no procurement steps to confirm the date. Staged deliveries with installation already running are shown as such. 12-week mini timeline per item.
- **Manpower & mobilisation window (4 weeks)**: average workers a day by week and contractor (remaining labour, 8 h per man-day, 6 days a week), against this week or the manpower on site you type in (from the daily report); ramp-up flags. Contractors / packages not yet on site that start in the window (red when under 14 days). Largest trades by week.
- **Open work fronts window (3 weeks)**: site activities starting in the window and whether their front is open – predecessors done, finishing in time, tight, waiting for material or approval. Finish-to-finish links do not hold the start; design, drawings and approvals are left out.
- **Issue & freeze**: the look-ahead is kept with the project (commitments = activities with work in the 4-week window, weighted as in P6).
- **Compare & mitigate**: the frozen look-ahead against the later updates in Project files – PPC (commitments met), planned vs actual % of the look-ahead work, activities that slipped out of the window, catch-up rate needed vs achieved (or "window closed"), forecast finish movement; plan vs actual chart; why activities slipped; delayed activities (critical first) with slip, the extra output needed to win it back, and editable reason, mitigation (suggested), owner and due date – saved with the look-ahead.
- **Management flags report (Word)**: overall status (red / amber / green) in plain words, red / yellow / on-track counts of decision items, where the delays are expected (by contractor), plan vs actual, what needs a decision (issue, impact, mitigation, owner), PPC trend once several look-aheads are compared, procurement watch. **Excel** with every list (procurement, manpower, mobilisation, open fronts, slipped activities with reasons and mitigation, plan vs actual).
- Admin can give users the new section ("Look-ahead planner & flags report").
- All limits are settings (saved): window lengths, on-site buffer, red / warning days, approval days, mobilisation lead, ramp-up %, tight-front days, hours per man-day, days per week, minimum slip, material categories (name pattern + buffer).
- Tested on Hilton: look-ahead frozen 15 Oct vs update 12 Nov – plan 100 % vs actual 12 % of the look-ahead work, PPC 5 % (184 of 3,878), 5,746 activities slipped, forecast finish +12 days; 12 Nov outlook: 1,012 material items in 12 weeks, 899 workers a day this week.

## v9.83 (2026-12-12) — Project files: load each file once, every page uses it
- New page **Project files** (Start → 🗂 Project files): the schedules and documents of each project in one place. Files are kept in this browser (and in the project's Google Drive folder when Drive is connected), so they are still there next time.
- Progress of each schedule is weighted as in P6: weight = budgeted units of the progress weightage resource (the one Quick review uses, found by the progress name pattern in Setup); without one, budgeted cost; without either, duration. Each activity counts by its own % complete type – Physical (phys % entered), Units (actual ÷ actual + remaining of the weight assignment) or Duration ((original − remaining) ÷ original); completed = 100 %, not started = 0 %. Progress = Σ weight × % complete ÷ Σ weight. The page shows what each figure is weighted by. Hilton 12 Nov: 63.7 % (HOTEL WEIGHTAGE); Branded Residence 12 Nov: 55.2 %; Cluster D2 12 Nov: 20.0 % (by budgeted cost: its T&C resource).
- Roles set automatically: Baseline = the file you mark, or the earliest one with no progress (≤ 1 %, setting); updates follow by data date – the newest is Current, the one before is Previous. Any role can be set by hand, or a file marked "Extra (not used)".
- A schedule is matched to its project by its activity IDs (a fixed sample of them, so stored files are not read again); the project is named from the top WBS node with the update / revision / date parts removed (e.g. "KEC HUB HILTON TOWERS"). Tested: the Hilton updates match each other 100 %, Branded Residence 5 %, Cluster D 0 %.
- Project bar under the title on every page: project, Baseline / Previous / Current, number of files, Drive status, switch project. On the pages that use schedules it says what the page is using, with "Use other files…" (the page's own buttons) and "Use project files" to come back.
- Pages load the project's files by themselves when opened: Quick review = Current; Schedule comparison = Previous → Current (Baseline → Current when there is no Previous); Delay analysis = Baseline + every update up to Current; Recovery planner = Baseline (or Previous) → Current. The old upload boxes stay as a fallback.
- Read once: each XER is read and parsed once per session, by its SHA-256 fingerprint; other pages build their own schedule model from that reading (about a third of the time on large files) so one page cannot disturb another. Hilton (58 MB XERs): Quick review, comparison and delay analysis opened with no further reading; browser memory for those three pages about 1.0 GB, against 1.9 GB before.
- Drop files anywhere in the tool (outside a page's own drop box) to add them. A newer update opens a short dialog: "Add as current update" (12 Nov → Previous, 19 Nov → Current, and the open page follows) or "Keep as an extra file only". A file that does not match offers to start a new project.
- Files loaded on any page are added to their project quietly (setting: add / only to existing projects / do not add).
- Google Drive: each file saved once in <project> / Source files (no duplicates, by fingerprint) with a file list in <project> / Project file / BRT_files.json; "Open a project from Drive" brings the files to another computer.
- Settings on the page (saved): adding files from pages, pages use the project's files, match %, baseline progress limit, schedules kept read in memory, save to Drive.
- Fix: Quick review no longer fails when you leave the page while it is still finishing its checks.

## v9.82 (2026-12-10) — Cash flow: budgeted, remaining or actual + remaining; in SAR, units or %
- New "Show" switch on the cash flow (saved, also in Setup): Budgeted (as before) · Remaining · Actual + remaining. Remaining and Actual + remaining need a progress update; on a baseline they are greyed out.
- Remaining: the remaining cost / units of each assignment (from the XER; budget − actual where blank) spread over its forecast dates from the data date. The chart starts at the data date. Figures: remaining and % of budget, months left, busiest month, average needed per month, best month achieved so far, and a warning when a coming month needs more than 1.5× the best month achieved.
- Actual + remaining: grey actual to date and orange remaining stacked by month, the baseline budget of each month as a dashed outline, cumulative % at completion against the baseline cumulative %, data date marked. Figures: actual to date and planned to date (both as % of budget), remaining, cost at completion against budget, forecast finish against the baseline finish.
- Values switch: SAR · Units (the resource's own units, e.g. weightage or hours) · %.
- The contractor / package and plot / building filter applies to all three views; the "by contractor / package" table follows the chosen view.
- Monthly table, CSV, copy and Excel follow the view (Actual + remaining: budget, actual, remaining, actual + remaining, cumulative % and baseline cumulative %). Export file names carry the view (bud / rem / ar), units, filter and version.
- Model: actual and remaining cost / units and the actual / resume dates of each resource assignment are now read from the XER.

## v9.81 (2026-12-10) — Quick review: filter by contractor / package and plot / building; cash flow in SAR or %; export
- One filter bar at the top of the Cash flow and Manpower tabs: Plot / building and Contractor / package. Both tabs follow the same choice; a label shows what is selected, with Clear filter.
- Where the lists come from (saved, also in Setup): Auto, a WBS level, an activity code or the activity ID. Auto contractor / package = an activity code named contractor / sub-contractor / vendor / responsibility / package (Hilton, BR: "KECH - Contractor"; Cluster D2: "WORK PACKAGE"), else a WBS level whose names look like packages (RSG: PACKAGE-01 / 02). A drop-down only appears when the schedule has more than one value.
- Cash flow for the filter: chart, cumulative %, budget, share of the total, months, first half of time and peak month for the selection. With no filter the figures are exactly as before.
- SAR | % of budget switch (saved): % = each month's share of the selection's own budget (adds up to 100 %).
- New table "Budget by contractor / package": budget, share, start → finish, peak month, spent by half time (back-loading); click a row to filter. Activities without a value show as "Other / not coded".
- Monthly table now has % of budget next to SAR.
- Export menu: PNG as shown / in SAR / in % / both (with title, filter, data date and version); Excel workbook (Monthly SAR / % / cumulative with the chart, By contractor × month in SAR and in %, Summary); CSV of the monthly figures; copy the monthly table. "Apply current filter" exports only the selection. File names carry the filter and the version.
- The plot / building drop-down moved from the Manpower cards into the shared filter bar.

## v9.80 (2026-12-10) — Quick review › Manpower: resources by year and plot / building, histogram by resource
- Resources assigned: year chips (All years / each year of the schedule) show activities, hours, share of that year's hours (labour and equipment each on their own), and each resource's peak month (average people per working day). Cost shows only when the schedule has resource cost.
- Plot / building filter on the table and the histogram (one choice drives both). Where the plot / building comes from is a saved setting (Setup, or "change" on the tab): Auto, a WBS level, an activity code, or the first parts of the activity ID. Auto picks the activity code or WBS level whose values name plots, buildings, towers or villas and carry the most labour; tested on Cluster D2 (WBS level 1: Plot 148 / 149 / 150), CCA (code CCAD BUILDING), Final Rev 02 (WBS level 4: Tower 1–4) and Dareen (WBS level 1: Plot 04–11).
- Manpower histogram: Resource drop-down (All labour, All equipment, or one resource); clicking a row in the table does the same. One resource shows as bars, with all labour (or equipment) of the same plot as a dashed line on its own right-hand scale. All plots + all labour gives exactly the same histogram as before. The PNG download saves the chart as shown.
- Every month labelled on the x axis (from v9.79).

## v9.79 (2026-12-10) — Charts: every month labelled
- Monthly bar charts (manpower histogram, equipment, cash flow and S-curve bars) now label every month on the x axis instead of every second or third month. On long projects the labels get smaller and turn upright so they still fit.

## v9.78 (2026-12-07) — Relationship bank: consultant review (logic fixes, Gulf practice, missing work packages)
- Infrastructure now holds only construction works. Moved out (R321–R324):
  - CCTV inspection / deflection test → Testing & commissioning
  - Leak / pressure test → Testing & commissioning
  - Utilities installed, tested and accepted → Milestones & authorities
- Skeleton, checked against Gulf practice:
  - Under floor radiant cooling (R221–R222): the order is corrected. The PEX tubing is laid and pressure-tested before the slab on grade is poured, and kept under pressure during the pour. The tubing is now MEP / HVAC, not Skeleton.
  - Curing (R298): 7 days minimum (was 3) – usual in Gulf specifications for hot weather.
  - Striking and props (R296–R297): BS 8110 times added to the note (slab soffit 4 d, slab props 10 d, beam props 14 d); the project specification governs.
  - New substructure steps (R396–R402), with anti-termite treatment at both stages:
    - Excavation → Anti-termite treatment of the soil under foundations (SS +3) → Blinding concrete (FS) → Substructure waterproofing and protection screed (FS +1 d) → Foundations (FS)
    - Foundations → Backfill around foundations (FS) → Anti-termite treatment of the backfill under the slab on grade (FS) → Slab on grade (FS)
- Infrastructure utilities order (R317–R319), Gulf practice deepest first: Sanitary sewer → Storm drainage → Water network → Dry utilities (was sewer → water → storm drainage).
- Relationship bank › By package: each independent chain is drawn in its own row, so unrelated activities no longer look like one sequence; a link from an activity to itself (Structure (RC) floor to floor) no longer pushes it to the end of the chain.
- Consultant review of the whole bank (538 relationships):
  - Contradictions fixed: Power On ↔ electrical commissioning (R145/R147), waterproofing ↔ screed (R336/R337 split into wet areas and roof), final paint ↔ door leaves (R361/R362), bathtub ↔ wet-area waterproofing (R075/R076: membrane → flood test → tub → wall tiles), underfloor cooling chain (manifolds → tubing → test → slab → commissioning).
  - Wrong order or type fixed: switchgear fixed to its base before cables (R256), pipework before water heater (R203), devices behind the final coat SS +3 / FF +3 instead of FF (R026, R055, R057, R059, R091, R093, R095), block work per floor 2–3 floors below the slab (R339), stage-level engineering / procurement links now soft checks (R329/R330), roads: sub-base → kerbs → base course → asphalt (R324/R325), Balady occupancy after the completion report (R312).
  - Activities moved to the right trade: HVAC testing and condensate cleaning, air filters, chiller lifting (HVAC / testing), generator (Electrical), roof antenna (ELV), transformer earthing (Electrical).
  - Clean-up: self-links named or fixed (R174, R335), duplicates removed (R233, R250), frost protection removed (R204). 142 book rows that are steps inside one activity are marked "Method step" and hidden unless "Show method steps" is ticked (saved).
  - Hold points added: above-ceiling inspection before ceiling closure, lift shaft handover, post-tensioning stressing before de-propping, third-party lift certificate.
  - 134 new relationships for missing work packages: enabling works, piling / shoring / dewatering, basement walls and floor cycle (pre-pour inspection), structural steel and precast, stone / GRC / BMU / external paint, gypsum partitions, marble and polishing, raised floors, joinery and kitchens, water tanks and booster pumps, LPG, kitchen extract, smoke control, earthing and lightning, emergency lighting, UPS, structured cabling and ELV, pools, BMS point-to-point, TAB, snagging, DLP, Saudi authorities (SEC, NWC, Civil Defence Salamah, Balady, telecom, district cooling), long-lead procurement chains (shop drawings → approval → order → delivery) for lifts, chillers, switchgear, facade, generators and fire pumps, external works, hotel operator sign-off and OS&E, and infrastructure (corridor earthworks, manholes, house connections, TSE, street lighting, marking and handover).
  - Checked after the changes: no link from an activity to itself, no reversed pairs, no loops.

## v9.77 (2026-12-06) — App icon; install the tool as an app
- New app icon (option A: Gantt bars with a check, navy and teal) in the browser tab, the sign-in page and on the phone / desktop when installed.
- The tool can be installed as an app: web manifest (name "Baseline Review", standalone window, navy theme), icons 192 / 512 / maskable 512, Apple touch icon (180) and a service worker that only passes requests to the network, so the installed app always opens the latest published version and still asks for sign-in.
- "Install app" button in the top bar when the browser offers installation (Chrome, Edge, Android); on iPhone / iPad it shows the steps (Share › Add to Home Screen).
- The icon files, manifest and service worker are public (no sign-in needed), so the app can also be installed from the sign-in page; everything else still needs sign-in.

## v9.76 (2026-12-06) — Delay analysis: hidden changes (layouts A + C)
- New "Hidden changes" section in the Delay analysis results (Option A and B): changes between two updates that pull the finish earlier on paper – links deleted between activities that still exist, original or remaining durations cut (remaining compared with what is left after the time worked), lags shortened, constraints and calendars changed.
- Valuation: each kind of change is undone in a copy of the newer update and the schedule is recalculated; the days the chosen finish moves back are the days that kind recovered on paper. All kinds are also undone together (they can recover the same days), and the overlap is shown. The tool first checks its own recalculation against the P6 finish and warns when they differ.
- Layout C: three finish dates on one line (previous update, reported, without hidden changes) and one card per kind of change; with several windows, a window selector and a "By window" table with the total.
- Layout A: finish bridge from the previous finish through the delay in the window and each kind of change to the reported finish, and a table by kind of change with the biggest single changes, each valued one by one (changes near the critical path).
- Setup › Hidden changes: "near critical" float limit (10 working days), how many single changes to value per window (10), and "run automatically after each delay analysis" (off – otherwise the "Value hidden changes" button runs it, with a progress bar).
- Excel: "Hidden changes" sheet (every change with its window, kind, activity, before → after, float and days if undone); Word report: a section per window.
- Assessment page: hidden-change valuation marked Done.

## v9.75 (2026-12-06) — Quick review: Out of sequence (progress updates; all three layouts)
- New tab "Out of sequence" (and a scorecard area) when the file has actual dates. A relationship is out of sequence when the successor has progress the link does not allow yet: FS – started or finished while the predecessor is not finished; SS – started while the predecessor has not started; FF – finished while the predecessor is not finished.
- Headline: activities out of sequence (and % of the progressed activities), relationships broken, finished before a predecessor started, still open (successor in progress) and open on the critical path; the P6 setting in the file (Retained logic / Progress override / Actual dates) and what it means for the forecast.
- Likely reasons (layout A): each broken link gets a pattern from its dates, names and WBS – approval / delivery / clearance not actualised, predecessor never updated (planned more than 30 days before the data date, setting), parallel work linked in series (same WBS area), logic stricter than the work (FS with both running), predecessor behind its successor, reversed order (another area started first) – with what it usually means, the activity pairs where it repeats and the suggested action.
- Pattern cards (layout B) with a typical example drawn as two bars (planned dashed, actual / remaining solid, data date); Where it happens (layout C): WBS area × trade heat map, WBS level selectable.
- Activities list: filter by pattern, still open, open on the critical path, search; critical and longest holds first; click a row for its timeline and the suggested fix; with retained logic the days the open link holds the remaining work.
- Comments for the contractor (one per pattern, copy button); trend against a previous update (new, cleared, still open); "Fix these links in Schedule recovery and revision" opens the same file there.
- Scorecard "Out of sequence": out-of-sequence progress (Pass up to 2 %, Review up to 5 % of progressed activities), links holding critical work (retained logic) or ignored by P6 (progress override), predecessors never updated. Settings for all limits and to switch the area off.
- Excel: "Out of sequence" (every link with pattern, effect and action) and "Out-of-sequence comments".

## v9.74 (2026-12-06) — Delay analysis: root causes, cause types and owners (layouts A + C)
- New "Root causes" section at the top of the Delay analysis results (Option A and B): every origin – an activity on the driving path that added delay on its own, not carried from a predecessor – merged across windows and ranked by days of finish delay it explains, with the cumulative share and how many activities it delayed. A check line reconciles: delay added − recovered ± other = finish movement.
- Click a row (layout C): the chain the origin drove to the finish, why it is an origin, the tool's mechanical cause, and an evidence / letter reference field.
- Cause type per origin, suggested from words in the activity name / WBS, else from how it slipped (duration growth → Resources and productivity, logic changed → Logic change and re-planning, marked "to review"); "Not classified" when nothing fits. Owner = the cause type's default owner; you can change both on any origin. Your owner also feeds "By responsible party" where you did not tag the event yourself.
- Setup › Delay cause types and owners: 9 default types (submittals – contractor side, approvals – employer side, procurement and delivery, site access and handover, resources and productivity, scope change and variations, authorities / permits / utilities, logic change and re-planning, weather and force majeure) with their words and default owner (Contractor / Employer / Neutral / Unassigned); edit, add, remove, back to defaults.
- Excel: new "Root causes" sheet; Word narrative: root-cause table in the executive summary. Classification and evidence are saved with the project.
- Tool assessment page: the two items marked Done.

## v9.73 (2026-12-05) — Relationship bank › Lead times: editable, in days
- Every lead-time duration (submittal, approval, procurement, manufacture & delivery) can be typed over; the book value shows in grey until you change it, the total adds up again (book total shown next to it), a note per material, "Book value" per row and "Back to book values for all". Saved in the settings and used in the Excel export (with "Edited by you" and the book total).
- Headings now say days: all lead times are in days, as in the book. The "Unit" column (m, nos) is the material's quantity unit from the book, not the unit of the duration, so it is now called "Material unit".

## v9.72 (2026-12-05) — Google Drive: no duplicate uploads
- Every file gets a content fingerprint (SHA-256), kept on the Drive copy as a hidden tag. Before uploading, the tool looks for that fingerprint in Drive; when the same content is already there (even under another name), nothing is uploaded and a note says where it is. Copies made before v9.72 have no tag: the same name and size count as the same file, and they are tagged then.
- Source XER files are now saved once per project in <project> / Source files (no longer again in a new date folder each day). A changed file with the same name is saved as a new version of that Drive file (Drive keeps the history). Reports stay in <date> / Reports; the same report is not copied twice.
- Checked as soon as a file is added (not only with the one-minute autosave), with a note "already in Google Drive" or "uploaded"; the Drive panel lists this session's source files and their state.
- All Drive work runs one job at a time, so two saves at the same moment can no longer create two copies; known fingerprints are remembered in this browser across sessions.
- New "Find duplicate files in Drive" (Setup / Home, Google Drive panel): lists files in the tool folder that are in Drive more than once (same content), keeps the oldest copy and moves the ticked copies to the Drive trash after you confirm on the page (restorable for 30 days).
- Applies to every section that saves to Drive (Recovery planner, schedule review, reports). Setup: the duplicated "Project folder name" field is shown once.

## v9.71 (2026-12-05) — Productivity bank data v4: Azmeel Addendum 2
- New source "Azmeel Addendum 2 (Saudi, planning summary)": 353 rates (site development and building sheets) with output per crew-day and the crew by trade, converted to man-hours per unit; earthworks counted with machine operators.
- 47 key activities take it as agreed after the check (24 confirm the bank, 17 widen the range, 4 fill gaps, 2 with care): first rates for building wiring (0.065 MH/m), split units (8 MH), exhaust fans (4 MH), vinyl flooring (0.38 MH/m2), extinguishers / hose cabinets and light steel (6.9 MH/t). Azmeel and the addendum count as one company for confidence. High-confidence activities: 5 → 11.
- 18 held until crew / scope are confirmed (rebar, concrete placing in footings and columns, plaster, waterproofing, doors, conduits, LV cable, paint, gypsum ceiling, interlock, handrails, sanitary fixtures, epoxy): their rates are listed under All source rates marked "held", and the key note says so; the recommended values are unchanged.
- Check workbook: Azmeel Addendum 2 Check v1.xlsx.

## v9.70 (2026-12-05) — Baseline builder uses the productivity bank (option C)
- Construction durations: your own productivity sheet is still used first; where it has no rate, the builder takes the rate from the productivity bank (your company rates first). Output per crew-day = bank crew × hours per man-day ÷ MH per unit; duration = quantity ÷ (output × crews), rounded up, with the hot-climate factor on outdoor disciplines as before. The duration note shows the bank key, MH per unit, crew, source and confidence; the table shows a "bank" chip (amber where the rate is Low confidence).
- Labour: construction activities that take their duration from the bank get a labour resource "Labour (productivity bank, man-hours)" (LAB-BANK, RT_Labor, price 0 so the budget is unchanged) = BOQ quantity × MH per unit. It goes into the XER, so the Quick review › Productivity & manpower tab and the Manpower tab read it back.
- Settings in step 5 (saved with the builder file): use the bank where my sheet has no rate; include Low-confidence rates; load labour from the bank; crew size where the bank gives none (4); hours per man-day (from the bank setting, 8).
- Checks: a warning says how many construction activities take their duration from the bank and how many of those use a Low-confidence rate.

## v9.69 (2026-12-05) — Productivity bank data v3, better matching, scorecard tile, C9 = FS
- Productivity bank data v3: 88 key activities (was 61). New with rates from the sources: water heaters, floor drains, small valves, pumps, skirting, epoxy floor coating, busbar, data / telephone outlets, earthing rods, AHU / FAHU, kerb stones, interlock paving; and from the NSCA Labor Installation Standard 2022 (US, new source): data / fibre cable pulling, fire alarm and ELV devices, access control door hardware. Recognised but with no rate in the sources yet (set your company rate in Knowledge › Relationship bank › Productivity): dampers, split / package units, exhaust fans, chillers, extinguishers and hose reels, cable termination, structural steel erection, metal decking, fire proofing, resilient flooring, ironmongery, partitions.
- Matching of schedule activity names to the bank, tuned on the 14 sample projects: 67.7 → 79.2 % of construction activities find a bank activity (109,246 activities). Typos and Gulf wording (masonary, CMU, verticals shutter / casting, corewall concrete, light fittngs, hand rails, face plates, air outlets, porcelain flooring, ELV wiring) and the MEP items left open since v9.63.
- Quick review scorecard: new "Productivity" area – quantities matched, faster than the bank (Pass up to 10 % of checked activities), labour at the bank peak (Fail when more than 33 % short), quantities or units to check. Settings: show it and count it in the score (yes / no) and both limits.
- Rule C9 (plaster → MEP wiring and cabling) is now Finish-to-Start (was SS +3), as agreed: cables are pulled after the plaster is finished.

## v9.68 (2026-12-05) — Quick review: new tab "Productivity & manpower" (layouts A + B, chosen by the planner)
- Uses the productivity bank v2 (and your company rates) to check the schedule. Quantities come from material resources with a unit of measure, or from a numeric activity field you pick (with an optional unit field). Cost, BOQ-value, progress-weight and lump-sum resources are not quantities.
- Each activity with a quantity is matched to a bank key activity from its name (or, failing that, the quantity's own name). Several quantities on one activity are added per unit (a BOQ split by diameter or type adds up), and an activity such as "Formwork & Steel Reinforcement" gets one bank part per unit (m2 + t).
- Top (B): manpower the bank needs, month by month, stacked by package, against the labour loaded on the same activities (red) and all labour in the schedule (grey dashed); peak, gap in the bank peak month and total man-hours; table by trade with bank vs loaded man-hours. PNG download of the chart.
- Below (A): activity check – loaded man-hours, bank man-hours, implied and bank MH per unit, speed vs bank, confidence and finding. With labour loaded: bank ÷ loaded man-hours; without labour: bank duration with the bank crew ÷ activity duration. Flags (too fast > 1.5×, too slow < 0.67×) only where the bank rate is High or Medium (or your company rate); beyond 10× either way the row is "Quantity or unit to check" and left out of the histogram. All three limits, the Low-confidence option and hours per man-day are settings.
- Units: read from the file; where the file has none the tool guesses the bank unit and lists it under "Units to confirm" (one click confirms all guessed units); a unit that does not fit is listed too. Click a row for the bank parts, crew figures and to change or remove its bank activity. Units and activity choices are saved with the project.
- Quick review Excel download: new sheets "Productivity check", "Manpower by bank" and "Productivity by trade".

## v9.67 (2026-12-05) — Productivity bank v2 inside the Relationship bank (Knowledge > Relationship bank > Productivity)
- The Productivity view now holds the full productivity bank v2 (new data file app44): 61 key activities by package and trade, each with the recommended man-hours per unit, typical crew, output per man-day and per crew-day, a confidence level (High / Medium / Low / Low · 1 Gulf source / No data), the basis of the recommendation and a note, plus 3,815 source rates from Azmeel (Saudi, Aramco housing), the Al Habtoor manual, Turner / AMSC villas, Manpower Estimation, the Page manual and Methvin, all converted to man-hours per unit (duplicates across sheets removed).
- Click an activity: the value from each source (bar chart; Methvin tradesman-hours shown in grey and not used for the recommendation), the note, and every contributing rate as published with its reference.
- Company rates: set your own man-hours per unit, crew and a note on any key activity; it replaces the recommendation and is saved in the settings (back to recommended in one click).
- Hours per man-day is a setting (default 8) and drives the output per day everywhere in the view.
- All source rates: filter by source and search; each linked rate jumps to its key activity.
- Excel export: the Productivity sheet is replaced by "Productivity key" (with your company rates and per-source values) and "Productivity rates" (all 3,815 rates).

## v9.66 (2026-12-05) — New section: Relationship bank (Knowledge > Relationship bank)
- Its own menu entry, separate from Quick review. Holds the Relationship Bank data v4: 395 relations from the Al Habtoor Building Services Planning Manual (2007), the MEP Guide for Planning Engineers, web research (Gulf focus) and the tool rules, each with project type, package, trade and system, the standard relation and lag, fast-track and conservative options (book), strength (Mandatory / Best practice / Check), scope, reason, Gulf note, source and page.
- Six views, switchable (the planner chose all three layouts): Library (table with a detail panel), Package lanes (each package's activities in build order), Trade matrix (predecessor × successor by package and trade, ordered by build order), Our projects (how the 14 sample projects link each trade pair, one vote per project), Productivity (85 rates) and Lead times (105 materials).
- Filters: project type, package, strength, source and search; the view and filters are saved in the settings.
- Company relations: add your own relations, and edit the standard, strength and a note on any relation; saved in the settings (back to source in one click). Excel export of all of it.
- New section name "bank" for user permissions: admins see it; other users need it switched on in Users and activity log.

## v9.65 (2026-12-05) — MEP fix stages follow the Al Habtoor Building Services Planning Manual
- The planner chose the book's classification over the v9.63–v9.64 rule. Embedded (in slab / under floor, sleeves) → 1st fix (hangers and supports; marking, chasing, conduits and pipes concealed in walls; conduits with no place word) → 2nd fix (pipes, risers, laterals, ducts, dampers, insulation, FCU / AHU, trays, trunking, surface conduits, water heaters, floor traps) → 2nd fix wiring and cabling → 2nd fix boards and terminations (DB, SMDB, MDB, MCC, ATS, panels, isolators, terminations) → final fix (sprinkler heads, diffusers, grilles, thermostats, kitchen exhaust fans, light fittings, switches, sockets, fire alarm devices, hose reels, extinguishers, fire blankets, sanitary ware, water meters).
- New steps: MEP first fix – hangers and supports; MEP second fix – wiring and cabling; MEP second fix – boards and terminations; "MEP embedded" replaces the floor first fix of v9.64. The ceiling-level first fix step of v9.64 is removed (high-level services are 2nd fix in the book).
- Rules follow the book (Section 4 tables, average relation): C1 block work → first fix SS +7; C2 first fix concealed in walls → plaster FF +5; C6 services above the ceiling (hangers, 2nd fix piping, ducts, trays, cabling) → ceiling; C9 plaster → wiring and cabling; new C30 paint first coat → boards and terminations SS +8; new C31 boards, terminations and continuity test → switches and sockets SS +6. C28 (plaster → high-level services) is off: the book lets piping and ducts follow the block work.
- Effect on the 14 sample projects: step recognition up 1–6 points (C71 73 → 79 %, Jumaira 2 78 → 83 %); findings C2 609 → 395, C6 185 → 296, C30 116 and C31 380 new.

## v9.64 (2026-12-04) — Recognition: MEP first fix by place (walls, ceiling, floor); panels are second fix
- MEP first fix now has three places, as the planner defined them: walls (in-wall – chasing, concealed conduits and pipes, back boxes), ceiling (high level – piping, ducts, trays and conduits above the ceiling) and floor (in slab / under floor). Conduits and trays with no place word stay general MEP first fix.
- Rules follow the place: C2 checks only in-wall (and general) first fix before plaster; C6 checks ceiling-level (and general) first fix before the ceiling; C1 block work → first fix covers walls, ceiling and general.
- New rules: C28 plaster → first fix at ceiling level (shown as "check"; Al Habtoor manual and 11 of 13 sample projects put high-level services after plaster) and C29 first fix in the floor → screed.
- Panels, distribution boards, MDB / SMDB / MCC / ATS and LV panels are now MEP second fix (were final fix in v9.63). Devices and sprinkler heads stay final fix.
- Fixed: "Sewage lift pump" is no longer read as a lift; "Ceiling rose & flexible drops" is electrical second fix, not ceiling.
- Effect on the sample projects: many in-wall and high-level activities move from general first fix to their place (e.g. Hilton 4,182 ceiling-level, Emiral 780 in-wall). Rule C9 (plaster → second fix) finds fewer items where panels were wrongly final fix; C28 and C29 find new places (BR Rev 2: 29 and 49).
- Saved step lists get the three new steps in their default place; saved rule sets take the new C1, C2 and C6 once.

## v9.63 (2026-12-04) — Recognition: MEP first, second and final fix from the XER collection scan
- Built from the Phase 0 scan of 15 projects (about 159,000 activities): the most frequent words the step detection missed, checked with the planner.
- First fix now also takes risers, laterals and pipes installation (with conduits, trays and containment as before). Second fix: valves, pipe and chilled-water insulation, wire / cable pulling. Final fix: sprinkler heads, devices, panels and distribution boards (panels only when installed and not ceiling, ACP or wall panels).
- Sprinklers with pipe words (pipes, risers, laterals, drops) stay first fix; sprinkler heads are final fix.
- External networks are not read as MEP fixes: names with sewer, storm, manhole, trench, backfill, road, culvert, irrigation, TSE, network, chamber, pipeline, hydrant, HDPE, GRP, MH, plantation, excavation, surveying or bedding are left out. A bare "Install Pipes" still counts as first fix.
- Trade: chilled-water / duct insulation goes to HVAC (not Waterproofing & insulation); risers, valves, hose reels, extinguishers, fire pumps and water tanks go to Plumbing, drainage & fire fighting; "wire" and "wire pull" go to Electrical.
- Step recognition on the 15 projects (before → after): Jumaira 2 62 → 77%, Final Rev 02 58 → 74%, C71 63 → 73%, JWM 41 → 53%, P0076 31 → 37% (corrected in v9.64: an earlier count included road and utility pipes that are now excluded), 120 project 53 → 61%, Cluster D2 58 → 65%; unchanged on Hilton, BR Rev 2 and Plot 4.
- A saved step list keeps the planner's edits, except the three MEP steps (first, second, final fix), which take the new keywords once (edit them again in Step keywords if needed). Trade keywords are not replaced.
- What it changes in a review: more activities now belong to a step, so rules that were silent can now find something (Cluster D2: C2 15 → 27 places; Hilton: C6 19 → 21, C9 3 → 1).

## v9.62 (2026-12-04) — Build sequence: standard logic library, standard vs programme (mock-ups B and C)
- New views on Quick review → Build sequence: "Standard vs programme – cards" (B) and "– matrix" (C). For every trade pair the standard relation (from the library) is shown next to how the programme actually links the two trades: FS / SS / FF counts, median lags, places linked, and a match – Same, Stricter (FS where overlap is allowed), Looser, Lag short, Partly linked, No link.
- The library: every rule now has a standard relation (FS, SS with a matching FF, or FF, with lags in working days) and a reason. Edit it on a card or in the matrix side panel ("Save to library"; "Back to the default"). Saved in the project's rule set.
- "Check against": Standard or Programme for the whole page, and per trade pair. Programme accepts the contractor's own link for that pair – an overlap allowed by its SS link, a short lag or an unusual relation becomes a note; missing logic is still listed.
- New warning type "Lag short": a finish-to-start link shorter than the standard lag (e.g. screed → tiling, standard 18 wd ≈ 3 weeks cure, NHBC 9.3.5).
- Rule changes from the best-practice review (Build_Sequence_Rules_vs_Standard): B7 (all block before any facade) switched off – the facade follows the structure floor by floor; C10 now checks the facade on the floor before gypsum ceiling, paint, joinery and floor finishes (not plaster); C21 door frames → plaster switched on as "check".
- New rules: B9 structure → block work, B10 roof screed to falls → roof waterproofing, B11 waterproofing → flood test, B12 flood test → the work that covers the membrane (new step "Flood / ponding test"), C22 block → plaster, C23 wet-area waterproofing → wall tiling, C24 plaster → wall tiling, C25 plaster → screed (check), C26 door frames → door leaves, C27 floor finish → door leaves (check), F10 structure → curtain wall per floor, D6 ceilings and diffusers → TAB, D7 lift shaft → lift installation (check), D8 permanent power → lift testing, D9 cleaning → handover.
- Settings on the page (saved): wet-area waterproofing system – membrane under the screed (B5) or on the screed under the tiles (B5b); doors – factory-finished (after the final coat, C19) or site-painted (before it, C19b).
- Export Excel of the comparison (Standard vs programme sheet). The rule editor keeps edits on rules added in newer versions.

## v9.61 (2026-12-03) — By month board: budget on the bars (mock-up B)
- Week chart: each bar shows the activity's budget (inside the bar, or beside it when the bar is short), and a new "Share of budget" column shows a small bar and the % of the activities shown – the costly ones stand out. Each trade line shows its budget and share, and the chart title the total.
- The budget is the activity's budgeted cost from its resource assignments, counted the same way as the Cash flow page (each resource as cost, units or left out – change it there). Files with no budget show a note and no budget.
- New "Budget" tick box and "Sort: by start / by budget" (by budget puts the costliest trade and activities first). Both saved with the project.
- The month's Excel export has two more columns when the file has a budget: Budget (SAR) and the part of it in the month (by calendar days).

## v9.60 (2026-12-03) — By month board: new layout (mock-up B)
- Month board re-arranged as mock-up B: one toolbar (Look-ahead list | Month board switch, and the Show buttons, which are also the colour legend and show how many of each type are in the month); plot tabs with their activity counts (they scroll sideways when there are many); a full-width strip of trades × floors (trades down, floors across, totals per trade and per floor); then the week chart full width in its own card with its title ("Building 134 · 1st floor · all trades · September 2027 · 25 activities") and its own Names width slider and Dates tick box.
- The board opens on the floor with the most activities in the month. Each trade in the chart has its colour mark; a little more space between rows and before the dates.
- The look-ahead list keeps its Plot / Floor / Trade filters under the toolbar.
- Long names are cut to fit before the zone letter (no more overlap); on a phone the name column starts at 170 px (wider desktops at 300 px) until you set it.

## v9.59 (2026-12-03) — By month board: adjustable name column and dates on the chart
- Month board (week chart): the activity-name column can be made wider or narrower, to show full names – with the "Name column" slider (140–700 px) or by dragging the handle beside the names. The bars take the room that is left.
- Each bar now shows the activity's start and finish dates ("03 Sep – 21 Sep"; the year is added when it is not the month's year). They can be switched off with "Start and finish dates on the chart".
- Both settings are saved with the project.

## v9.58 (2026-12-03) — Quick review: By month (look-ahead list and month board)
- New Quick review tab "By month": what is planned in each month. A bar per month shows how many activities are in progress (data date marked); click a month or use ◂ ▸.
- Tiles for the month: activities worked on, starting, finishing (and starting and finishing in the month), running through the whole month.
- Look-ahead list (mock-up 1): the month's activities by plot → floor → zone, each marked Starts / Finishes / Starts & finishes / Continues, with dates and a bar of the part of the month it takes; filters for plot, floor, trade and type; 10 per group with "show all".
- Month board (mock-up 2): for one plot, a heat map of floors × trades (the five largest trades, the rest as "Others"); click a cell, or a floor for all its trades, to see its activities week by week (W1–W5), by trade; ◂ started before the month, ▸ carries on after it.
- Exports: the month to Excel (plot, floor, zone, trade, ID, name, dates, this month, days in the month; filter and frozen header) and a Word monthly look-ahead (landscape, grouped by plot, floor and zone). Both use the month and the filters shown.

## v9.57 (2026-12-03) — Quick review, build sequence: network view (options A and C)
- New "View: Checklist | Network – one place at a time" switch on the Build sequence page.
- A – the expected chain of one place (floor and zone): the sequence steps found there, as boxes in their normal order (inside the floor, and the facade), with the number of activities and the dates. Each arrow carries the rule and is coloured by what the baseline does there: in order, no link (dashed red), starts too early, unusual link; grey where no rule applies. Rules between steps further apart are drawn as curves when they have a warning. The findings of the place are listed underneath. Pick the place from the list or step with Previous / Next; it opens on the place with the most to check. Every place line in the checklist has a "network ▸" link to open it here.
- C – trace logic: click a box to list its activities, pick one to see its predecessors and successors in the baseline (with type and lag; other places in grey) and the links a sequence rule expects but the baseline does not have (dashed red, e.g. "Expected by B5 · no link"). Click any box to move to it; the trail keeps where you have been.
- Phones: the Quick review tabs scroll sideways instead of widening the page.

## v9.56 (2026-12-03) — Quick review, build sequence: wet areas and the external facade
- B5 waterproofing → screed now applies to wet areas only: toilets, bathrooms, kitchens, balconies, terraces, planters, pools and similar (words in the activity name or its WBS). Screed in a dry area (corridor, lobby, rooms, office…) is not checked. A screed named for its area is paired with the waterproofing of the same area on the same floor; a whole-floor screed is checked against the wet-area waterproofing of its floor. Roof and facade waterproofing are no longer paired with floor screed; a roof screed to falls is not treated as a roof finish. Wet and dry words, and what to do with a whole-floor screed, are settings (Build sequence → Detection, settings and rule editor).
- External facade (aluminium, glass and ACP towers), new steps: external block work, external plaster, facade waterproofing, opening waterproofing, curtain wall anchors, cladding brackets / subframe, cladding insulation, facade fire stopping and fire sealant, curtain wall and glazing, ACP / cladding panels, weather sealant, facade water test. Facade work named only by its WBS ("Installation of brackets" under "Cladding (ACP) installation") is recognised; internal partitions and wall cladding in rooms are not counted as facade.
- New rules: F0 block behind cladding needs a facade waterproofing activity; F0b cladding / curtain wall needs facade fire stopping; F1 external block → facade waterproofing; F2 external plaster → facade waterproofing; F3 facade waterproofing → brackets / subframe (F3b → panels when there is no bracket activity); F4 brackets, subframe and insulation → ACP panels; F5 fire stopping and fire sealant → ACP panels; F6 panels and glazing → weather sealant; F6b sealant → water test; F7 curtain wall → slab-edge fire stopping (no waterproofing needed before the glass); F8 opening waterproofing → windows; F9 curtain wall anchors → curtain wall. They are checked per floor when the activities have floors, otherwise per building.
- B7 and C10 include the new facade steps; projects with a saved rule set get the new and changed rules automatically, keeping their on / off choices.

## v9.55 (2026-12-02) — Schedule recovery and revision: option D beside A, B, C in step 4 (module v3.5)
- Step 4, in-progress activities: four options side by side – A (reduce remaining duration), B (re-assess progress %), C (correct actual start) and D (split at the data date), with "Apply D to". D is the same setting as option D in step 6 (changing either changes both); its other settings stay in step 6. The priority order (A, B, C) moved to the line below. The heading explains that A, B, C gain time and D makes planned % = actual % without gaining time.

## v9.54 (2026-12-02) — Schedule recovery and revision: the missing guide steps (module v3.4)
Checked against "How to prepare recovery or revised schedule" (Eng. Abdulaziz Alyamani). Added in step 6 (Planned = actual), before methods A / B / C / D:
- Guide step 4 – restart at the data date: every in-progress activity that would restart after the data date is found and the link that holds it is relaxed where the logic allows (FS from work in progress → SS+0, with FF+0 added in the XER when it moves no date; FS from work not started → FF+0). A change that does not bring the activity back to the data date is undone. Activities still held by a predecessor's finish (FF), a constraint or a calendar are listed with the reason and the guide's remedy: relink in P6 to a completed or in-progress activity, or split with option D. Never moves the forecast finish. New sheet "Restart at data date" in the change log, a table and a note in step 6.
- Option D can now be applied to "activities that still restart after the data date" (the guide's step 4 hint).
- Guide step 6 – remaining durations of work in progress in whole days: below 1 day → 1; a value that would reach the original duration → original − 1. Where rounding up would move the finish, those are rounded down. New sheet "Remaining rounded".
- The planned % shown after the alignment now includes any restart gap, as P6 will report it (planned finish = early finish).
- Guide step 5 – cost loading of added scope: the scope-change Excel list has two new optional columns, Resource ID and Budgeted units. With units and no budget the budget is units × the resource's price in the file; with both, the price is budget ÷ units; an unknown resource is flagged in the scope log.
- Both new steps are on by default and can be switched off in step 6. On the test files: Cluster D2 – 425 in-progress activities restarted after the data date, 124 now restart at it (278 links changed); Hilton (progress override) – 778, all held by FF links, listed for relink or option D.

## v9.53 (2026-12-02) — Schedule recovery and revision: out-of-sequence case 4 (module v3.3)
- Out-of-sequence clean-up follows the four cases of "How to deal with out-of-sequence activities": (1) both in progress: FS becomes SS+0 and FF+0 (kept as the default, as decided); (2) predecessor not started, successor in progress: FF+0 only; (3) predecessor in progress, successor complete: SS only; (4) predecessor not started, successor complete: no relationship type can describe it.
- Case 4: the link is now always deleted (before, it was kept when it was the predecessor's only successor). Any open end it leaves (the predecessor without a successor, or the completed successor without a predecessor) is no longer tied automatically: it is listed first and highlighted in the logic review, with the deleted link and a recommended link, for you to Accept, Edit or Reject. Step 2 shows how many invalid links were deleted and how many open ends wait for your decision. The change log says to check the progress or the relationship.
- New engine checks for the four cases (tests/srrt-logic.test.js). Recovery results on the Hilton update and Cluster D2 are unchanged; the forecast finish after the clean-up is unchanged on both.

## v9.52 (2026-12-02) — Schedule recovery and revision: option D placed under option A (module v3.2)
- Step 6, Planned = actual: option D (split the activity at the data date into Part 1 completed and Part 2 not started) now comes directly under option A, before B and C. Its settings and behaviour are unchanged.
- Step 4: the in-progress heading now says that the planned = actual options A, D, B and C are set in step 6.

## v9.51 (2026-12-01) — Schedule recovery and revision is a native section (module v3.1)
- The section is now part of the tool itself instead of a sealed-off copy of the separate tool: its engine is part of the tool's engine (engine part 17) and runs in the background the same way as the other sections; its screen uses the page directly (own element names, styles limited to the section). The results are the same as v9.50, checked file for file on the Hilton update and Cluster D2 (identical XER).
- From the Recovery planner: the levers you switch on go with “Build the recovery schedule →” as pinned changes (step 4 → Pinned changes). They are applied first and kept as they are; the section finds the rest. Lines you typed yourself are kept; sending again replaces only the planner's lines. A lever that adds a second link (for example SS and FF) is noted as a line to add in P6.
- Word recovery report (step 5 “Word recovery report”, and in step 6), in the tool's Word layout: summary tiles (finish before, target, finish after, days gained), a short summary, the before / after timeline, the milestones, how the days are recovered by lever, the resources needed, every approved change with its action, resources and justification, the schedule health, the narrative (when drafted) and the assumptions. The Excel change log keeps its layout.
- Fixes: tick boxes in step 4 no longer shrink beside long labels; the tool's general box styles no longer reach the section's tick boxes, radio buttons and file pickers.
- Independent quality check (all sections opened and run with the Hilton and Cluster D2 files: Quick review, full review, Schedule comparison, Delay analysis, Recovery planner, Portfolio triage, P6 roundtrip, Schedule recovery and revision, home drop; no errors). Fixed from it:
  - An open step on a phone no longer makes the page wider than the screen (the step bar scrolls inside).
  - Print / save PDF in the section follows the user's export right and is written to the activity log.
  - Pinned lags from the Recovery planner are written in hours (“…, SS, 16h”), so they stay right when the predecessor and successor calendars have different working hours; the pinned-changes field accepts hours.
  - Sending from the Recovery planner with no levers removes the planner's older pinned lines; your own lines are kept even if the end marker line was deleted.
  - The toast says when an overlap also needs a second (FF) link that the run does not model.
  - Settings left in the browser by v2.x are moved into the project once and then removed, so they no longer reappear in new projects.
  - “Max iterations” can be raised also with no limits on the levers (at least 5,000 are used); the stop messages no longer ask to relax limits that are switched off.
  - Word report wording: days gained without a minus sign, the no-limits sentence when the target is not met, and plain lines instead of empty tables when nothing is proposed or approved.
  - Timeline: the target label moves to the right of its line when it would run into the data-date label.

## v9.50 (2026-12-01) — Schedule recovery and revision: no lever limits, settings saved with the project (module v3.0)
- No limits on the levers (new default, switch in step 4 and in Project setup): the run keeps going until the target date is met. The duration, lag and overlap limits, the near-critical protection limits, the in-progress caps and the crew maximum are not used; the crews needed are worked out for each activity without a maximum, and the step limit is raised to 5,000. What stays: an activity keeps its minimum duration (1 working day by default), a lag never goes below zero, actual dates never change, and activities on the “must not be crashed” list (authority / third-party / approvals) are left alone. Switch it off to use the limits again.
- When the target still cannot be met, the result says what holds the longest path (activities that must not be crashed, with their IDs; activities already at their minimum; in-progress or pinned ones).
- The section's settings are now project settings: saved with the project, in the full project export and on Drive; opening another project brings its own recovery settings. Settings saved in this browser by earlier versions are moved into the project once. “Reset to defaults”, export and import of settings work as before.

## v9.49 (2026-12-01) — Schedule recovery and revision on phones and tablets (module v2.9)
- Overview: the before / after timeline is drawn at the width it is shown, so its dates stay readable on a phone or a tablet; on a phone the bar labels sit above the bars.
- Tablet: result card beside the timeline, figures in three columns. Phone: one column, figures two per row, health checks one per line, steps with their status and button under the text, bigger touch targets, 16 px inputs (no zoom on iPhone).
- Step bar: on a phone the six steps scroll sideways in one line under “← Overview”.
- Step 5 on a phone: each proposed change is a card (tick box, ref, lever, activity, original → new, finish before → after, required action, resources, justification) instead of a 15-column table.
- Settings in step 4: fields that spanned two columns no longer overlap on a phone; header buttons wrap.

## v9.48 (2026-12-01) — New section: Schedule recovery and revision
- The Schedule Recovery and Revision Tool (v2.6, until now a separate HTML file) is a section of this tool: menu “Compare and analyse → Schedule recovery and revision”, and a home card “Build a recovery or revised schedule”. Everything it did works the same (health check and holiday fixer, logic clean-up and review workbook, scope changes, target milestones and the original baseline, levers approved one by one, in-progress methods A/B/C/D, planned = actual, XER + Excel change log, project file, package download). Tested: the same recovery result as the standalone v2.6 on the Hilton and Cluster D2 updates.
- The module is now developed here (src/srrt; module version v2.7, shown in the section with the tool version). Its screen and styles are sealed off from the rest of the tool, its engine runs in the background, and the section keeps its state while you move to other sections.
- Uses schedules already loaded elsewhere: “Use a schedule already loaded in this tool” (Recovery planner, Schedule comparison, Quick review), and in the Recovery planner a button “Build the recovery schedule →” that opens the section with the update and the baseline loaded.
- Permissions: admin only by default; the admin can give it to users in Administration → Users. Loading files and exporting follow each user's rights and are written to the activity log.
- AI: uses the tool's AI settings (Setup → AI: server proxy or key, consent, a model setting for “Schedule recovery and revision”); the AI box and buttons are for the admin only. The section's own API-key field is removed.
- Print / save PDF from the section prints only the section.
- Design C (module v2.8): the section opens on an overview – result card (days gained, finish before → after, target met or not), a before / after timeline against the target and the data date, five figures (activities, longest path, changes, resources needed, engine vs P6), “How the days are recovered” by lever with what is approved, the schedule health with lights, and the six steps with their status. Each step opens on its own with a step bar, “← Overview”, and the step cards renumbered 1 to 6. The section now uses the tool's colours and font.

## v9.47 (2026-11-29) — Build sequence as a checklist (Option 1)
- Quick review → Build sequence now answers one question: is the order of work in the baseline correct? Five tiles (places to check, rules with something to check, No link, Starts too early, Unusual link), filters by warning type and by place, then one card per rule of normal site practice with its count, a one-line reason (“Tiles are laid on a finished and cured screed”) and a coloured bar.
- Open a card to see each place (floor, zone, whole project) with one plain sentence, for example “Floor tiling and flooring starts on 27 Sep 2025, 390 days before Screed finishes (22 Oct 2026)”. Places are listed from the lowest floor up; five are shown, “show all” lists the rest.
- Tick a place to add it to “Comments to the contractor”: each ticked place gets a ready comment. Export the comment sheet to Word (landscape table with a column for the contractor’s response); the ticked places are saved with the project. The quick-review Excel gains a “Sequence checks” sheet with every place and a column for the ticked ones.
- The sequence rules now keep every warning place (up to 1,000 per rule, set in the rule settings) instead of the first 12.
- The charts (stages, busy floors, one floor, trades, crews) are in a closed section “Build sequence charts”; detection, settings and the rule editor stay in the last closed section. Nothing was removed.

## v9.46 (2026-11-29) — Quick review redesigned (Design A, scorecard)
- Overview is now a scorecard: a baseline-health score (pass = 1, review = ½, over all graded checks) with a verdict (Acceptable / Acceptable with comments / Revise before acceptance), the schedule at a glance, a “Fix first” list of the most serious failures, the cash-flow chart, six areas with a light per check (Network logic, Float and durations, Cash flow, Resources, Activity codes, Calendars) and labour and float charts. Every tile and item opens its tab.
- New tab “Float & durations”: float distribution of the open activities against the limit, and checks L8 (float above the limit or negative), L9 (long durations) and L16 (critical path), with the affected lists.
- Cash flow: new “Cash flow based on” picker – choose the one resource that represents the cash flow, and whether to read its cost or its units; a button makes it the default for new files. A warning appears when several resources are added together. The per-resource table stays for combinations.
- Fix: a progress-weight resource named “…Weightage” was not recognised, so its cost was added to the BOQ (budget shown twice as large) and it was counted as equipment. The progress-weight name pattern now includes “weight” and is a Setup field; the weight is left out of the cash flow and the manpower.
- The two centre-of-gravity limits are one row (“between 45% and 55%”); thousands separators added; quicker manpower check on large files.
- Excel: new Scorecard sheet (score, verdict, every check, Fix first).
- Setup (new fields): cash-flow resource, progress-weight names, score thresholds, checks shown as Review instead of Fail, budget and labour coverage needed, items in Fix first.
- The left input column is replaced by a slim file bar with the actions; drop a new XER on it to replace the file.

## v9.45 (2026-11-28) — Schedule comparison redesigned (Design C)
- New layout: a slim file bar on top (both files, same-project check, Swap, Settings, Open, Save, one Export menu); an index on the left with a red / amber / green light and a count for every subject; one subject at a time on the right, with a chart above its list. The input column and the 17 stacked sections are gone.
- Summary and findings: a plain-language headline, twelve health boxes (each opens its subject), charts for the finish date, progress, delay by trade and by floor, and a findings table (Action / Check / OK) built from the comparison.
- Charts per subject: BEI and CPLI gauges, recovery options, and a count chart for the lists in each subject.
- Full comparison report in Word (new): cover, summary with charts, findings, then every subject with its figures, chart and lists (rows per list set in Setup; the Excel has them all). The Excel report gains a Findings sheet and coloured lights on the Summary sheet. Both file names carry the version.
- Fix: WBS elements were all reported as added and removed because the project's top node (renamed with each update) was part of the match. It is now left out.

## v9.44 (2026-11-26)
- Recovery planner, Arrange paths: the panel now also lists the same-float groups that are not on screen (for example “NOW · 1 d of float · 7 paths”), with a button that raises the Paths number just enough to show that group so it can be arranged. A group that is only partly on screen says how many of its paths are missing. Hidden later paths are mentioned with the switch that shows them.

## v9.43 (2026-11-26) — users, permissions and activity log
- Sign-in page with user name and password (replaces the browser pop-up). One admin (password set in Cloudflare) and users the admin creates; passwords are kept only as salted hashes; sessions end after a set time; an account locks after repeated wrong passwords.
- Administration → Users and activity log (admin only): add, edit, disable, delete users and reset passwords; tick the sections each user can open and the functions each can use (load files, export). AI, Google Drive and changing Setup are for the admin only, also enforced on the server.
- Activity log for the admin: sign-in/out and wrong passwords, sections opened, files loaded (names only), exports, AI and Drive use, every admin change; filters and Excel export; retention, session length and lock rules are settings on the same page.
- The offline file has no server and runs as before.

## v9.41 (2026-11-24) — review corrections (offline check first)
- Summary strip at the top: one sentence (forecast, days late, how many work fronts hold the date together) and three data-confidence chips (same project, dates match P6, progress recorded).
- Warning when the update records little or no progress since the previous file (share of in-progress activities with the same remaining duration, share of due activities not started; threshold in Setup).
- Every path with no float to the finish is shown, whatever the Paths number (up to a Setup limit); displayed paths are numbered 1..N without gaps; hidden paths are counted, not listed by number. Path 1 is called “one of N paths driving the finish” when it is not alone; driving work fronts that are on no listed path are listed under the summary.
- Paths that drive the finish together (same float) can be arranged by the user: a panel under the summary moves a path to the top, up or down; the paths are renumbered in that order in every view and report; saved per project, with “Back to the tool’s order”.
- Stage cards no longer show the change figure (“+35 d added here”, “later than baseline”): it confused readers. Duration, Total float and Late by stay; Setup can switch the figure back on.
- Wording: work still to come is “later / earlier than baseline” (only done or in-progress work has delay “added” or “recovered”); “Slip at end” → “Stage late by”; “Delay started at” → “First delay on this path”, with “N late here · M reach the finish”; “Delay starts here” → “First delay here”; “Delaying now” → “Holding the path”.
- With no lever switched on, the two lever boxes become one “Recovery options” box and the empty add-up chart is hidden.
- The P6 check report moves to the bottom under “Data checks for the planner”; the summary keeps its verdict as a chip. A legend says negative total float = days late against the contract finish.

## v9.40 (2026-11-24)
- Recovery planner: new view “F · Impact summary” — one bar per path showing the delay that path puts on the project finish (finish delay minus the float the path still has to the finish, calendar days), against the finish line. Each path is named after the activity delaying it now, with its ID and location; later paths are left out; a note says how many paths hold the finish together.
- Location: fuller where the file allows — an activity with no floor of its own (a delivery, a subcontract) takes the floor from the work it releases (said in grey); “Podium & L03” keeps its floor; the code value “Elevation Room” reads “Facade”. Work that leads into the whole building is not given a location.

## v9.39 (2026-11-24)
- Recovery planner: the “Delay started at” card shows the full activity name, sized to the card (smaller type, wraps to up to three lines; full ID and name on hover) instead of cutting it at 40 characters.

## v9.38 (2026-11-24)
- Delay train / Recovery planner: the slip an activity passes along a path is now measured at the end its outgoing link uses — SS and SF pass the START slip, FS and FF the FINISH slip. Before, an activity linked to the next one only by SS was charged with its late finish (e.g. Blockworks King Room Wet Area L3: “+35 d added here”, then “−35 d recovered here” on the next stage) although it started on time and its finish drives nothing. Such a stage now shows its start slip with “via SS (start)”; the hover explains that its finish does not drive the path. Applies to the cards, slip at end, Gantt, Excel and Word report.

## v9.37 (2026-11-24)
- Recovery planner: the two files must be the same project before anything is compared. Three tests on the update's activities: activity IDs found in the baseline, WBS elements found in the baseline (by WBS code path or name path, leaving out the project's top node), and of the IDs found, the share in the same WBS element in both files. Below 30% on any test (Setup) the files are treated as two different projects: a red banner with the three figures and nothing is compared (no baseline finish, delay, paths, levers or notes); “Compare anyway” is offered for files renumbered on purpose. Below 80% (Setup) a yellow “check the files” note. When all pass, a small green “Same project” line with the figures.
- The P6 check report now says it checks the current update on its own (the baseline is not used).

## v9.36 (2026-11-24)
- Fix (Recovery planner): after replacing the baseline or update file, the paths other than the selected one (and the Parallel plots, Network, P6 view and hover notes built from them) kept the figures from the previous file, because the path cache did not notice the new file. The cache is now cleared on every file load and rebuilt whenever either file changes.
- “Delaying now” hover note: when the activity is not found in the loaded baseline file, the badge says “not in baseline file” (grey) and the baseline finish says the same, instead of “on time” and “–”.
- Safeguards so it cannot come back: the location lookup reads the WBS from the file the activity belongs to; a lever test still running when a file is replaced is discarded; a new automatic test (tests/recovery-files.test.js) loads an old baseline, swaps the baseline and the update and checks every path, box, view and hover note against the files loaded now; a publish guard runs all tests before anything goes live.

## v9.35 (2026-11-23)
- Recovery planner: the data date line (Parallel plots and Logic Gantt) is now a thin dashed violet line without the white edge, so the figures and labels under it stay readable between the dashes; the DATA DATE tag is unchanged.

## v9.34 (2026-11-23)
- Recovery planner: each activity shows where it is — building › floor › room › area (e.g. 📍 L07 › Twin Room › Dry Area) on its own line under the name in an opened box. Read from the WBS path first; activity codes (Floor, Level, Room, Area, Building, Zone …) only fill what the WBS does not give or add detail that fits it (WBS “Basement” + code B01 → B01); when they disagree, the WBS wins. Stage cards show the common location or the spread (L09–L11 · 3 floors); the P6 view gains a Location column; the “Delaying now” hover note gains a Location row. Setting to switch it off.

## v9.33 (2026-11-23)
- Recovery planner: a “Float in  Calendar days | Working days” switch under the path selector converts every float figure on the page at once (boxes, opened activities, hover note, path selector and notes, P6 view). Same setting as in Setup; the choice is remembered.

## v9.32 (2026-11-23)
- Recovery planner: total float and “can slip” float are shown in calendar days (cd) instead of each activity's working days, so paths on different calendars (e.g. 6-day approvals vs 7-day testing) compare directly. Boxes, opened activities, hover note, path selector, P6 view (Total Float (cd)). Setting to switch back to working days.

## v9.31 (2026-11-23)
- Fix: the “Show later paths” switch overlapped its text and the “Not shown” note on some browsers. It is now its own switch on a separate line under the path selector, with the “Not shown” list beside it.

## v9.30 (2026-11-23)
- Recovery planner charts (Parallel plots, Network, Logic Gantt, P6 view): drag with the mouse to pan in any direction; a click without dragging still opens boxes. Ctrl + mouse wheel (or trackpad pinch) zooms in and out around the mouse; a setting lets the plain wheel zoom too. Zoom now 40% to 300%.
- Opening a box brings the whole box into view (or its top-left corner when it is larger than the view); Collapse returns the view to the box.

## v9.29 (2026-11-23)
- Recovery planner: paths are prioritised by when their own work starts (forecast start, from the data date): NOW (in progress or starting within 7 days), THIS MONTH (within 30 days), LATER. Path 1 (longest) is always kept; the other paths are taken NOW first, then THIS MONTH, each in float order. A “Show later paths” switch lists LATER paths too (off by default). Labels in the path selector (grouped), the path note, Parallel plots titles and the P6 view. Both windows are settings.

## v9.28 (2026-11-22)
- Opened box: activities linked only by SS and/or FF are drawn in parallel (below each other in the same column) with the link where it acts — SS as a bracket between the starts (left edges), FF between the finishes (right edges). FS keeps the sequence to the next column; SF runs from the predecessor's start to the successor's finish. The link into an opened box arrives at the start for FS/SS and at the finish for FF/SF; the link out leaves from the finish for FS/FF and from the start for SS/SF. Logic Gantt: the arrow between stages follows the real link type (FS finish→start, SS start→start, FF finish→finish, SF start→finish) and is labelled when it is not FS.

## v9.27 (2026-11-22)
- Activities: the “Own” delay figure is removed (it needed too much explanation). Activities in an opened box show their status, planned (baseline) start and finish against forecast start and finish (red later, green earlier, A = actual), original duration and total float; the P6 view drops the “Delay added” column and gains BL Start next to BL Finish.

## v9.26 (2026-11-22)
- Activity status shown for every activity: a status chip (✓ Completed, ◐ In progress with % complete, ○ Not started) on each activity of an opened box, and an Activity Status column in the P6 view (the Cards view activity table already had it).
- “Delaying now” hover note redesigned (design 2): red late badge, labelled rows (status, finish now / baseline, total float), a one-line reason, and the chain as chips with link types (cause in red, work in progress only waiting in amber).

## v9.25 (2026-11-22)
- P6 check report: detects a file whose progress was changed after it was last scheduled in P6 (finished activities whose actual dates differ from P6's stored dates — P6 makes them equal on F9). Instead of “Does not match P6” it now says “P6 dates are out of date” and explains: schedule in P6 (F9), export again.

## v9.24 (2026-11-22)
- Fix “Delaying now”: the tool now follows the links that drive the current dates backwards from the end of each path while the predecessor is unfinished, and marks the first activity nothing unfinished drives. Before, it took the last activity in progress, which was wrong when an activity in progress is only waiting (for example its finish held by an FF link from work not started, under progress override). The hover note shows the chain (e.g. HVAC → FS → Wild Air → FF+2 → Dry Area) and names any work in progress that is only waiting.

## v9.23 (2026-11-22)
- Recovery planner: each path marks the activity delaying it now (the activity at the data date that the rest of the path waits for: the last one in progress, or the first not started). Its box gets a red outline and a DELAYING NOW pin in Cards, Network and Parallel plots; inside an opened box and in the P6 view the activity itself is marked. Hover the box (or tap the pin on a phone) for the note: activity, status, finish against baseline, days late, total float, and which activity it took over from.

## v9.22 (2026-11-22)
- Fix: the P6 check report table in the Recovery planner was squeezed into a narrow column since v9.18 (a style for the P6 view's fold arrow had the same name as the report table). Renamed; the report is full width again.

## v9.21 (2026-11-22)
- Quick review Excel: relationship issues reorganised. New “Issues index” sheet (every rule, count, severity, link to its sheet); “All relationship issues” with separate Activity / Predecessor / Successor columns, link type and lag, grouped and banded by issue type; one sheet per issue type with the rule text and its own columns; “Links to review (P6)” with predecessor, successor, type and lag per row. Borders, banding, wrapped notes, frozen headers, filters, landscape print setup and page footers. File name carries the version.

## v9.20 (2026-11-22)
- Recovery planner comments: the empty 💬 icon is gone. Right-click any stage box, activity, WBS row or lever card for a menu: Add comment, View comments, All comments (on a phone or tablet: press and hold). Objects that already have comments keep the small amber count badge.

## v9.19 (2026-11-22)
- Recovery planner: comments on any object — stage boxes (all views), activities in an opened box, rows and WBS bands of the P6 view, and lever cards. Click 💬 to read or add (optional name), delete a comment, or open “Comments” for the full list. Boxes with comments show an amber badge with the count. Comments are saved with the project settings (and the Drive session) and printed in the Word report.

## v9.18 (2026-11-22)
- Recovery planner: new view E · P6 view. Pick any path (Path 1 longest, 2, 3 …) and see its activities in a P6-style layout: WBS bands in P6 colours (fold / unfold, expand / collapse all) or plain path order, columns Activity ID, Name, % Complete, Original and Remaining Duration, Start, Finish (A = actual), BL Finish, Delay added, Total Float, and a Gantt with actual / remaining / critical bars, baseline line, milestones and the data date. Month width is a setting.

## v9.17 (2026-11-22)
- Recovery planner, Parallel plots and Network: click a box to open it into its activities (code, name, dates, duration, total float, delay each one added or recovered), with the driving links between them (type and lag), the link in from the previous box and out to the next, and other links between them dashed. Collapse closes it; one box open at a time. Activities per line is a setting.
- Recovery planner: data date line with one distinct look in every view (violet, solid, white halo, DATA DATE tag with the date): Parallel plots, Logic Gantt and Cards. In Parallel plots each path is shifted sideways so its data date lines up with Path 1's, giving one straight line (left = done, crossed box = in progress, right = to come). Setup can switch this to a mark on each path, or to no line (Logic Gantt only).

## v9.16 (2026-11-21)
- Recovery in rounds: the run button is a normal-size button under the explanation (no longer a full-width bar), with a note of what it will do: number of rounds (from settings), contractor levers only, nothing in the file changes.

## v9.15 (2026-11-20)
- Recovery planner: stage boxes (Cards, Network, Parallel plots) show what each number is (delay added here / recovered here), plus the stage duration, the lowest total float of its open activities (from P6) and the slip at the end of the stage. Three card designs to choose from (A tiles, B labelled rows, C compact footer), also in Setup.
- Recovery planner: Expand button fills the page with the delay chart; Collapse or Esc returns.
- Recovery planner, Parallel plots: the longest path is now marked (red band, LONGEST PATH tag, red line to the finish). The other paths no longer end in a dark box with a large slip that looked like a project delay: the end box shows the float the path still has, with its own slip in small text marked as not a project delay, and each path's title says how much it can slip before it delays the finish.

## v9.14 (2026-11-20)
- Recovery planner: every chart can be resized. The name column of the logic Gantt and of the finish chart has a drag bar (dashed line, drag it sideways) and the Chart labels slider; long activity names now wrap onto two lines instead of being cut. New Chart zoom slider (100 to 250%) enlarges all charts and shapes (Gantt, network, plots, finish chart, waterfall) with sideways scrolling. Also in Setup.

## v9.13 (2026-11-20)
- Recovery planner: resizable panels. Drag the bar between the charts and the levers (or use the sliders, or the arrow keys on the bar; double-click resets). The chart label column has its own slider. Charts redraw at the real width and activity names are shortened only as much as the space needs, so widening a panel shows the full names. Sizes are saved and also set in Setup (works on the phone, where the panels stack and the label slider applies).

## v9.12 (2026-11-20)
- Recovery planner: P6 check report. The tool recalculates the update without looking at P6's dates and compares, activity by activity: project finish, start dates, finish dates and the longest path against P6's own flag; a verdict; how the file was scheduled in P6; every difference traced to where it starts, with the likely cause; entries that make P6 behave unexpectedly (part-day durations, time-related activities on the longest path, level of effort flagged on the longest path); a warning when the file was changed after it was last scheduled; what was not checked (total float). Excel download with the full lists.
- Recalculation: with retained logic the remaining work of an activity in progress still waits for its start-to-start predecessor (checked against P6).

## v9.11 (2026-11-20)
- The what-if recalculation now works by the hour, as P6 does: calendar working hours (shifts), lags in working hours on the calendar the file sets, exact data date time, finish constraints (finish on, finish on or after, mandatory finish) as well as start constraints. Checked against the dates stored by P6 in two real updates: the project finish is identical in both, and 10,548 of 10,549 and 9,609 of 9,746 remaining activity finish dates are identical.
- Recovery in rounds follows the exact driving link of each activity from the recalculation.
- Check against P6 also counts the activities with a part-day remaining duration (their successors start the same day in P6).

## v9.10 (2026-11-20)
- What-if recalculation checked against the dates P6 stored in two real files, and corrected: with progress override the finish of in-progress work is still held by its finish-type links (FF, SF); a data date stamped in the afternoon means remaining work starts the next day (finish milestones can still fall on the data date); a completed predecessor still holds its successor through a lag; start and finish milestones fall on the same day P6 shows; SF links and lags from start milestones count from the start of the day.
- Delay train: a level of effort or WBS summary is never taken as the driver of the finish.
- Recovery planner: new line "Check against P6" under the path note: the tool's own finish against P6 and the share of remaining activity dates that are identical.

## v9.9 (2026-11-20)
- Recovery planner: Recovery in rounds. Round 1 is the levers you switched on; the tool then recalculates, traces the path that drives the finish next, takes the best contractor lever of each stage on it, and repeats until the slip is recovered, nothing more gains a day, or the round limit (a setting, default 6) is reached. Shows the days recovered, the days still late, each round's driving path and actions; the table also goes into the Word report. A link or activity is never changed twice.

## v9.8 (2026-11-20)
- Recovery planner, paths: paths 2, 3 … are now ranked by float relative to the finish (how many working days the path can slip before it drives the finish), found by following the tightest link into the paths already found. A branch that repeats the trades of a path already found (same sequence in another zone, floor or plot) is folded into it as an identical copy. Each path is named by its area and trade.
- Recovery planner, delay origin: the trace through completed work is unchanged (the predecessor that finished last, up to the activity's finish), because site work overlaps; activities that started while their driving predecessor was still finishing are now counted and reported.
- Levers: approvals run in parallel only between different authorities or different places (same authority, same place stays sequential; levers with nothing possible are listed under Not possible on this path, with the reason). Long lags are cut only when no activity name gives the lag a reason (curing, review, delivery, test). Extra crew uses a % per trade and states the extra crew the cut needs. All three lists are settings (Delay train and lever settings).
- Includes the v9.7 lever cards.

## v9.7 (2026-11-18)
- Recovery planner: new mitigation lever cards. Each card shows the days saved big on the right, three small tiles (Who, Changes, Effect) and a short before → after table of the first three changes. Everything else (why, full rule, identical copies, the full list with the exclude button) is under All details. The switch is the only click target; the open/closed state of All details is kept.

## v9.6 (2026-11-17)
- Setup → AI: new choice "Claude model for all AI steps": Automatic (each step keeps its recommended model), Haiku 5.5, Sonnet 5.5 or Opus 5.5. A model typed for one step in the table still wins for that step. The model list now offers Fable 5.2 instead of 5.1.

## v9.5 (2026-11-17)
- Google Drive signs in automatically through your Cloudflare Worker: press Connect once, the Worker keeps the Google refresh token (in Cloudflare KV, never in the browser) and gives the tool a fresh short-lived token whenever it needs one, on every device. Needs Worker secrets GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Without them the tool falls back to the browser sign-in of v9.4.

## v9.4 (2026-11-17)
- Google Drive sign-in survives a page refresh (kept in this browser tab for up to an hour). When it has expired, the first click on the page asks Google to renew it quietly, so you only press Reconnect when Google needs you to.

## v9.3 (2026-11-17)
- Drive project folder name is now a setting (Setup → Saved projects): Project name only (default), Project number - name, or Project number only. When the number and name are the same, or the name already starts with the number, it is shown once.

## v9.2 (2026-11-17)
- Google Drive status: a Status panel (Home and Setup) and a Drive dot in the top bar show Connection, Saving, Loading, the folder path the work goes to, the last save and any error; buttons Connect / Reconnect, Check the folder, Save this project to Drive now, Disconnect.
- Organised folders: tool folder / <project number - name> / Project file (latest project) and <YYYY-MM-DD> / Reports and Source files. New field Project number (Setup and the Drive panel).
- Word / Excel files you download are also copied to Drive (Reports); the source XER files are copied to Source files (both can be switched off).
- Your own folder: paste the link of a folder you made and the tool writes inside it, creating the project and date subfolders (needs full Drive access, so it is optional; the default access sees only what the tool created).

## v9.1 (2026-11-16)
- New Home screen (opens first): six goal cards (review a baseline, check an update, find the delay and recover it, build a baseline, review a claim, triage many projects) and a drop zone. Drop one XER and it offers a quick review; two or more and it offers recovery (oldest file = baseline, newest = current update), update check or triage, with the files already loaded.
- Saved projects: every project is saved automatically in this browser (settings, decisions, results and, optionally, the XER files). "Continue" on Home reopens it in one click. Save / Open project file (.brtp) moves a project between devices.
- Google Drive sync (optional, off by default): folder "Baseline Review Tool", only files the tool created are visible; needs your own Google client ID (Setup → Saved projects).
- Update history per project: each pair of files analysed in the Recovery planner adds a line (data date, forecast finish, days late, days recovered), shown on Home.
- Setup has a new "Saved projects" card: auto-save, keep the XER files, projects to keep, Google Drive, clear.

## v9.0 (2026-11-16)
- Claude server proxy: the Worker can hold the Anthropic key as the secret ANTHROPIC_API_KEY. The tool detects it (/api/claude-status) and then needs no key in the browser; the Setup → AI switch "Use the server proxy" turns it off. The proxy sits behind the password gate, accepts only Claude models, caps the output length (8000 tokens, or AI_MAX_TOKENS) and can limit models (AI_MODELS). Without the secret the tool works as before with your own key.

## v8.9.2 (2026-11-16)
- The AI switch is now a small toggle named AI in the top bar (top corner), on the Recovery planner and Schedule comparison pages; the large switch card on the Recovery planner page is gone. Off by default.

## v8.9.1 (2026-11-16)
- Recovery planner: the AI switch is now visible before the two XER files are loaded (it only showed after loading).

## v8.9 (2026-11-16)
- Recovery planner AI (OFF by default; switch on the page and in Setup → AI; needs your own Claude key and consent). Claude gives a second opinion: delay cause per car with confidence, a logic verdict per lever (sound / check / illogical), extra ideas (not recalculated), action wording for the contractor or the employer, and questions to check with the contractor. Every AI item is marked "AI suggestion" and has Accept / Reject; accepted wording goes into the Word report and Excel. Claude never supplies a number.
- Privacy: only activity names, day counts and lever shapes are sent (no cost, resources, file or project name); activity codes are replaced by A1, A2… unless you choose otherwise; an estimate of the cost is shown before each run.
- "With AI against without AI" table: engine-only plan against the AI-vetted plan (levers called illogical taken out, days recalculated by the engine), counts of causes, verdicts, actions, questions and your accept / reject decisions; button to switch off the illogical levers; download as .xlsx.

## v8.8 (2026-11-16)
- Menu notes: hovering a menu item (or keyboard focus, or touch and hold for half a second on a phone) shows a small dark note with 3 to 4 short points on what the section does, plus what goes in and what comes out. Covers all 14 items. Setup has a switch to turn the notes off and a delay setting (ms).

## v8.7 (2026-11-16)
- Recovery planner: the number of paths is now chosen by the user (box "Paths" next to the path list, 1 to 30; also a Setup field, default 3). The path list, Network, Parallel plots and Logic Gantt views all follow it. A message shows if fewer paths exist than asked.
- Parallel plots: a later path can now split from any higher path, not only from Path 1. It starts one step after the car holding the shared activity (dashed arrow), and a table lists, for each path, which path it splits from and at which activity. Lane titles are cut to the box width (full text on hover).
- Quality check (text, boxes and arrows) re-run for 1, 2, 3, 5, 6, 8, 12 and 30 paths on views A, B and D: clean.

## v8.6 (2026-11-16)
- Recovery planner views cleaned up and quality-checked: all box text is measured and wrapped (up to 3 lines) so nothing runs outside its box; the finish box no longer overlaps its date; in B · Parallel plots the lanes now run along one bus into the finish, so no arrow crosses another box or text. An automatic check (text vs text, text vs box, text outside its box or the chart, arrows through boxes or over text) ran clean on views A, B and D for paths 1 to 3, with the default levers and with every lever on.

## v8.5 (2026-11-16)
- Recovery planner, B · Parallel plots now shows where the paths interfere: the activities that paths 1 to 3 share are drawn once (blue box, with the junction activity), the lanes split from it, and all lanes meet again at the finish with the real link type. A short table under the chart states what is shared, where the paths split and how they meet again.
- Paths 2 and 3 are now traced exactly as in Delay analysis (they stop at the activity they share with a higher path) in all four views, so the origin, cars and levers of those paths start from the shared junction and carry its slip.

## v8.4 (2026-11-16)
- Recovery planner: the delay train can be shown in four switchable views (buttons above the train; the choice is remembered): Cards (as before), A · Network (boxes with the real driving links, type and lag; links changed by a switched-on lever are dashed green), B · Parallel plots (paths 1 to 3 side by side, shared start drawn once, "twin copy" marks where a lever also applies), D · Logic Gantt (baseline, current and with-levers bars on a date axis with the finish markers). All views follow the selected path and the lever switches.

## v8.3 (2026-11-16)
- Recovery planner: a "Path" drop-down at the top selects Path 1 (longest), Path 2 or Path 3 to the finish, each shown with its end activity, float and finish. The train, timeline, waterfall, levers, report and Excel table follow the selected path. Levers apply to identical copies as before.

## v8.2.1 (2026-11-16)
- Fixed: the float shown for the 2nd and 3rd critical paths (Delay analysis, network diagrams) was the half-day group used to find them, not the path's real float (−30.6 wd showed as −30.5). Each path now shows its true lowest total float.

## v8.2 (2026-11-16)
Recovery levers now respect construction logic.
- An overlap is offered only when the link is not a physical constraint and the work can really overlap. Every finish-to-start link inside a stage is checked:
  1. Never overlap: physical-constraint pairs (formwork → rebar → shuttering closure → pour → de-shuttering, post-tensioning → pour, pipes → waterproofing → flood test / screed / tiles, tests → ceiling closing, conduits → plaster, plaster → waterproofing / paint, floor drain → floor finishes, ceiling → final paint). Editable list in the settings.
  2. Never overlap: the sequence rules already marked "no overlap" (Order of the trades).
  3. Too short to split: the predecessor must have at least 10 working days left (setting).
  4. Allowed when the two activities are in a different building, floor or zone; or the contractor already links the same pair start-to-start elsewhere (precedent); or, in the same area, the predecessor is at least twice the minimum, so the next trade can start on finished parts (marked "check").
- Each overlap card shows how many links may overlap and why, and how many stay finish-to-start and why. Each example link has a "never overlap" button; marked pairs are remembered in the settings and never suggested again.
- Structural slab cycles are no longer overlapped; extra crews / second shift stays as the lever there.
- The report's corrective action for an overlap states how many links change and on what grounds; the appendix shows the reason for each changed link.
- Lever settings are now also on the Recovery planner page.
- Fixed: floors compared as objects, so two equal floors counted as different areas.

## v8.1 (2026-11-16)
New page "Recovery planner" (Compare and analyse), wide screen:
- Top: baseline finish, current forecast, finish with the selected levers, remaining delay, where the delay started.
- Delay train of the longest path; a lever's chip on a car turns teal when the lever is switched on; click a car for its activities.
- Finish timeline (current vs with levers per stage still to come) and a waterfall of what each switched-on lever adds, in order (levers interact).
- Lever cards with a switch, owner, days alone and in the current combination, and real examples of the links or durations each lever changes (now vs with the lever). Every switch re-runs the what-if.
- "Generate recovery report (Word)": 2 pages — headline, delay train, waterfall + action table, finish timeline, corrective actions for the contractor (and items to agree with the employer/authority), appendix of changed links, assumptions.
- "Export lever table (Excel)": levers, every change of the switched-on levers, the delay train and the chain.
- Uses the files already loaded in Schedule comparison or Delay analysis, or its own two file slots.

## v8.0.1 (2026-11-16)
- Schedule comparison, section 3 (Delayed activities and the driving path): the delay train and the recovery levers now appear here too, above the lists. The long activity tables are behind a "Show the activity lists" button.

## v8.0 (2026-11-16)
Delay analysis: new "Delay train" section at the top of the results (Option A and B).
- The driving chain is traced back from the selected finish through completed work (actual dates) to the start, so the activity where the delay first entered is found even months before the data date. Predecessors that finished after an activity had already finished (out-of-sequence progress) are not taken as drivers.
- The chain is shown as cars: done (grey), in progress (amber), still to come (white), finish (navy). Each car shows the days it added or recovered; the car where the delay starts is flagged. A reading line names the origin, the largest single addition, what done work added and recovered, and the best lever ahead.
- Click a car: its activities with planned vs actual/current duration and the delay each added (origin card with planned vs actual bars for the origin car).
- Mitigation levers for the cars still to come, each tested with the what-if recalculation: overlap the trades, shorten long lags, extra crew or second shift, run approval/authority steps in parallel. Levers apply to identical copies (same activity and WBS leaf in other plots or blocks) and also show what the car alone would save. Tick levers to see the combined gain and the remaining delay.
- Settings in the section (phone and web): origin threshold, number of cars, overlap %, long-lag limits, crew %, minimum remaining duration, identical copies on/off, authority words.
- Engine: remaining duration is now stored on each activity, so the recalculation no longer depends on the raw file rows.

## v7.10.1 (2026-11-16)
- Schedule comparison: the "different project" warning no longer compares the P6 project ID (it changes with every revision or copy). It now warns only when fewer than 30% of activity IDs match between the two files (setting in Setup) and states how many matched.

## v7.10 (2026-11-16)
- New section "Tool assessment" (menu: About this tool): what the tool does, what it does not do yet, ranked enhancements with effort, and where AI can improve accuracy, with the rules for using AI. Filter tabs: All, Does, Does not, Enhance, AI.

## v7.9.1 (2026-11-16)
- Friday is the weekly rest day: check L10d now flags calendars that work Fridays (setting in Setup, on by default).
- Ramadan is treated as normal working days: reduced Ramadan hours are never flagged or counted (setting in Setup, on by default).

## v7.9 (2026-11-15)
Added after checking an outside AI review against the real 32k-activity XER. Several of its claims were already handled (progress override in the recalculation, top-down stage detection) or did not apply (no expected-finish dates in the file); the rest was added.
- New check L10d, Calendar working hours: flags calendars whose day is not the standard length, whose weekly hours exceed a limit, or whose stored weekly hours differ from the days actually worked. Two new settings in Setup: standard working day (default 8 h) and maximum weekly hours (default 60).
- New check L10e, Schedule calculation settings: reports progress override, open-ended activities not critical, expected finish in use, critical = total float, and a baseline project that is not in the file.
- Recalculation: Expected Finish dates are applied when the file's option is on (setting expectFinish: auto/on/off, default auto).
- Tests: 3 new checks (20 in total).

## v7.8
Detection on multi-contractor projects (from the same real-project comparison).
- "Stage 1" to "Stage 4" under "Typical Floors" are floor groups, not packages. WBS words are no longer read as packages when they sit under a node with floor, typical, podium, basement or level in its name. The list is a setting ("Do not read WBS words as packages when they sit under").
- Trade is suggested from a code type named Major Activities, Trade, Work package or Discipline, and zone from a code type named Zone or Rooms/Areas. Both stay "Automatic" in the detection table, so you can change or switch them off. On the test project this turns 26 keyword trades into 85 real ones and removes 4,000 "Other".
- Contractor names can be merged in a setting (one line per merge, old name = name to show) for spellings such as Kaaki / KAKI.

## v7.7
Fixes from a comparison against an independent analysis of a real 32,393-activity project (multi-vendor hotel fit-out).
- Buildings: "B1" and "B2" in activity names were read as Building 1 and Building 2 (they are basements). Now only explicit words (Building, Block, Tower, Plot, Villa) count. A new setting, "B1, B2 in activity names mean", brings the old behaviour back for projects that really use B1/B2 as buildings.
- Contractor / vendor is now a detected dimension. The tool finds a code type named Contractor, Sub-contractor, Vendor or Supplier, lists its values in the detection table (you can pick another code type), and the floor-direction table groups by building, else by contractor, else by package. The table column is renamed and each row says what it groups by.
- Door leaves and joinery: engineering, procurement and delivery activities (submittals, approvals, deliveries) are no longer counted as installation in the sequence rules, and fire cabinets / extinguishers are not joinery.

## v7.6
Order of the trades on long projects.
- The month strip showed one cell per month, so a project of two years or more had overlapping labels. It now uses at most 12 cells: months up to a year, then 2-month cells, quarters (Q1 to Q4), half-years, or years, aligned to the calendar. The year appears under the first cell of each year. Hover a cell for its exact period. The cards view uses the same periods.

## v7.5
Order of the trades.
- The trade timeline bars were drawn over the table header and looked full for any trade that runs the whole project. They are replaced by two views you can switch between, saved with the project: a month strip (each cell shaded by how many of the trade's activities are in progress) and trade cards (a small activity curve per trade, easy on a phone). Dates stay on one line.
- Table headers now always stay above the rows in every table.

## v7.4
Layout.
- Claim review and Baseline builder now use the same two-pane layout as Quick review, Schedule comparison, Delay analysis and the P6 roundtrip check: file actions and the first inputs on the left, the rest on the right (stacked on a phone). The Full-review steps (setup, files, confirmations, run, report) keep their single-column layout because they are forms.

## v7.3
Background comparison.
- Schedule comparison of large files (over 3,000 activities) now runs in a background worker, so the page stays responsive. On a 35,000-activity pair the longest freeze fell from about 5 s to under 0.5 s, and the result is identical to the in-page calculation (checked).
- If the browser cannot start the worker, the comparison runs in the page as before.
- Loading and parsing the XER files still happens in the page. Peak memory is higher while the worker holds a copy of both schedules.

## v7.2
Claim review: notice period.
- The notice test counts from the event start, taken as the date the contractor became aware of the event. Whether awareness equals occurrence is a contractual point, so the new "Count the notice period from" setting lets you use the event end instead, and the finding says which date it used. The decision on validity stays with the authorized person.

## v7.1
Wording per client.
- Project setup has three new text fields: the name of the contract conditions used in citations, the calendar clause cited in the calendar checks, and the approving party named in the approval checks. The defaults are the previous wording (Particular Conditions, A8.2, KEC / authority), so existing projects read the same. They are saved with the project.

## v7.0
Portfolio triage.
- New screen under Review: drop the XER files of several projects at once. Each is checked with the standard settings, one after another (memory is released between files), and one ranked table shows activities, data date, finish, % complete, major and other findings, negative-float and open-end counts, and the main issues. Download as Excel.
- The ranking is 3 x major findings + other findings. It tells you which project to open first; it is not a quality grade. Project-specific settings (contract dates, WBS mapping) are not applied here.

## v6.9
Update checks and carry-over of findings.
- New "Update checks" section in the schedule comparison: baseline execution index (BEI), critical path length index (CPLI), missed activities, out-of-sequence progress, remaining duration against physical percent complete, and actual dates after the data date. These are indicators for the reviewer, not conclusions.
- Thresholds (BEI, CPLI, percent tolerance in % and working days) are in the Delay analysis settings.
- Full review: activity-level carry-over of findings between reviews. The report shows what was closed, still open, new and re-opened since the previous review, and an Excel file lists them by activity (sheets New, Reopened, Still open, Closed). The activity lists are kept for the last three reviews only.
- Tested on unit fixtures and one synthetic pair, not on a real P6 update pair.

## v6.8
- Project start and finish now come from real activities only. Level-of-effort and WBS-summary activities span the whole project and no longer stretch the finish date or the duration.
- Full-review checks L1 (open ends), L7 (zero duration), L8 (float) and L9 (long durations) now look at live work only: not level-of-effort, WBS-summary or completed activities. This removes false findings on updates.
- Tested with a 35,000-activity pair: load 1.3 s, comparison about 5 s (the page is busy during that time), delay analysis 1.3 s, about 900 MB peak memory in Chrome.

## v6.7
Driving path.
- One method for the driving path everywhere: a link drives when its gap, counted in working days on the predecessor's calendar, is within the allowed gap. The recovery path in the comparison used calendar days and a fixed tolerance; it now uses the same working-day relationship gap as Delay analysis.
- Lags are counted in working days on the predecessor's calendar (before: converted with a 7-over-working-days ratio).
- Milestone rule in the path: start milestones take no time, a finish milestone takes the finish day of its predecessor (same rule as the recalculation).
- New setting in Delay analysis settings: "A link drives when its gap is at most (working days)", default 5. Level-of-effort and WBS-summary activities are skipped.
- When the XER carries P6's driving-path flag, the Recovery options section shows how many path activities carry it.

## v6.6
- The online site now asks for a password (checked on the server by a Cloudflare Worker, not in the page). The password is a Cloudflare secret named BRT_PASSWORD and can be changed there without touching the code; any user name is accepted. If the secret is missing the site stays closed.

## v6.5
- Delay analysis and P6 roundtrip check now use the new layout (files and settings on the left, results on the right; stacked on a phone).
- Claim review, Baseline builder and the Full review steps keep their current inner layout for now (they are forms and long flows), with the new frame and styling.

## v6.4
Recalculation rules (recovery scenarios and recalculated gain), from the independent review.
- Start milestones take no time (the successor starts the same day); a finish milestone takes the finish day of its predecessor. Before, every milestone cost a day.
- In-progress activities keep their actual start, and their remaining work now waits for its predecessors (retained logic). Progress override is honoured when the XER says so (Schedule options). Before, in-progress work ignored its predecessors, so gains upstream never reached it.
- Automated checks added (npm test): milestones, in-progress logic, level of effort, constraints.

## v6.3
- New setting in Delay analysis settings: "The request is addressed to" - Contractor, Consultant or PMC (internal). It changes the section title, the intro, the requested actions, the draft wording, the next-step bullets, the executive brief ("We need" row) and the appendix sheet. The reservation line is added for Contractor and Consultant, not for the internal PMC version.

## v6.2
Wording that goes to contractors, from the independent review.
- Recovery request: the tool's options are now worded as options for the contractor to propose against, not instructions ("Propose how to finish ... sooner (for example about 50% more crews)").
- New editable reservation line in Delay analysis settings (without prejudice, not an instruction to accelerate, no statement of responsibility). It is added to the draft wording in the comparison and in the Word report.
- "Likely cause" is now "Indicator (not a finding)"; "these are delaying the project" is now "a delay on these is likely to move the finish"; "Parallel (concurrent) delays" is now "Other paths also slipping".
- The statement "float belongs to the Employer - GC 17.3" was hard-coded in check T2. It is now a setting (Project setup, "Contract clause on float ownership"), empty by default.
- The critical-activities tile is no longer coloured green or red (the count can fall because work completed).

## v6.1
Fixes from the independent review of v6.0.
- Phone: the menu button was hidden by a later style rule, so no other screen could be reached. Fixed.
- Updates: actual start and finish dates are now used for started and completed work (they were read only from early dates, which P6 may leave blank for completed work).
- XER with no resources, calendars, WBS or relationships now loads instead of failing.
- Recalculation: level-of-effort and WBS-summary activities no longer hold the finish; start constraints matched exactly (start on or before is no longer treated as a floor).
- If the delay and recovery sections cannot be built, a warning now says so instead of hiding them.
- The AI consent text and README now list everything the Full-review steps can send (contract text, BOQ rates, drawings, narrative).
- The Google font request was removed, so the tool makes no network call unless AI is used.

## v6.0
- New design: grouped sidebar (Review, Compare and analyse, Build and verify), top bar with the version number, project name and AI status always visible, new colours and type.
- Schedule comparison and Quick review use the new layout: inputs on the left, results on the right. Phone: stacked, with a menu button.
- Other screens use the new frame and styling; their layouts follow in later versions.

## v5.23
- Schedule comparison: Save comparison button (named with both schedules and the date; keeps the two XER files, delay settings and any Claude review) and Open saved comparison.

## v5.22
- AI switch moved to the top of the Schedule comparison page (visible before files are loaded) and now defaults to OFF.

## v5.21
- Schedule comparison: on/off switch for Claude AI on the AI card (remembered in this browser). Off hides the AI buttons and keeps AI text out of the report and appendix.

## v5.20
- Schedule comparison: optional Claude-assisted review and suggested corrective / mitigation actions (uses the Setup → AI key, consent and model settings; two new model tasks). Results can be edited (remove suggestions) and included in the Word report (section 7) and the Excel appendix (AI review, AI actions sheets), marked as AI-assisted.

## v5.19
- Executive brief: two layouts kept, Classic (2 pages) and Narrative (1 page); dashboard layout removed.

## v5.18
- Executive brief now has three layouts: A classic, B dashboard (chart-led), C narrative (where we are / what went wrong / drivers / recovery / what we need).

## v5.17
- Schedule comparison: 2-page executive brief (Word) for senior management: headline, tiles, delay and drivers, longest-path flow chart, recovery approach and scenario charts, decisions requested.

## v5.16
- Schedule comparison: management report (Word) with charts, a driving-path flow chart and time line, recovery flow chart and scenario chart; Excel appendix with delayed, critical, driving path, recovery, scenarios, request and key-change sheets plus a Charts sheet. New setting: rows per table.

## v5.15
- Schedule comparison, Recovery options: the effect of each scenario is now recalculated. A forward calculation of the remaining work on the activity calendars, from the data date, is run with and without the scenario (more crews, overlap and lag removal, splitting, best option per activity); the recalculated gain on the finish, the projected finish, the slip remaining and the number of activities that newly drive the finish are shown. A check line compares the tool's own finish with the XER finish. Constraints other than start-no-earlier-than and resource limits are ignored.
- New section "Recovery request for the contractor": the requested action for each driving-path activity (crews, start-to-start / finish-to-finish with lag, lag removal, split), the days recovered, and a draft wording.

## v5.14
- Schedule comparison: two new sections after "Changes to look at first".
- Delayed activities and the driving path: choose whether the previous file is the baseline (planned dates) or an earlier update (forecast dates). Two lists: activities that are critical (float zero or less) and delayed, which are delaying the project, and activities that are delayed but do not drive the finish. Each shows the finish and start slip, float and a likely cause (predecessor late, duration longer, logic changed, calendar changed, starts later). The driving path (longest path to the finish) is followed backwards with the delay added at each activity, compared with the path in the reference file, and the delay is grouped by trade, building or package and floor.
- Recovery options on the driving path: per activity, days saved by more crews, overlap or lag removal (checked against the sequence rules), splitting by zone or floor, and where crews could be taken from (same labour resource, activities with float). Four scenarios show the estimated gain on the finish, limited by the float gap to the next path. These are estimates, not a recalculation. Technical holds (approvals, procurement, curing, drying, testing) are never accelerated; the word list is a setting.
- All settings are in Delay analysis settings (mode, lateness tolerance, extra crews %, overlap %, split length, minimum remaining, hold words).

## v5.13
- Schedule comparison: new first section "Changes to look at first". It flags changes to relationships (links removed on work not complete, logic relaxed from finish-to-start to start-to-start / finish-to-finish or with less lag, links added to critical work), activities added and deleted (with budget, critical and not-complete first) and original duration changes (shortened on work not started, lengthened on critical work). Critical and near-critical work comes first; the near-critical limit is the existing setting.

## v5.12
- Build sequence: new card Sequence rules. 36 rules on the order of works (stages per package, structure, block work, MEP first fix, plaster, putty, ceiling, paint first and final coat, floor tiling, skirting, door leaves and joinery, final fixtures and devices, lifts, power, HVAC, fire, testing, handover), each compared per floor and zone, per building or per package.
- Findings are warnings to check, not errors: missing logic, date overlap, and relation (start-to-start without finish-to-finish, zero lag on both, negative finish-to-start lag). Each rule accepts finish-to-start only, or finish-to-start / start-to-start + finish-to-finish with lag for large predecessors (limit in working days is a setting, default 10).
- Direction through the floors per trade (warning only when inconsistent) and same trade in several plots at the same time with no link.
- Everything is a setting: each rule on/off and accepted relation in the table; the rule list and the step keywords are editable JSON and can be downloaded and re-applied per client; paint without a coat word counts as final or first coat; date tolerance; floor-direction limit.
- Rules come from the user's described practice, not from a published standard. Door leaves and joinery follow the final coat; timber skirting is not checked against carpet.

## v5.11
- Calendars (L10a): as-built approvals are now left out of the authority-approval suggestion too (the supervision consultant reviews them on site, 6-day week). The leave-out words gain "as-built"; saved projects with the previous default are migrated.
- Build sequence: new card Stages per package. For each building, plot, area or stage package it shows the start and finish of engineering, procurement, construction and close-out, and the overlap or gap between neighbouring stages, ordered by when construction starts. Descriptive only.

## v5.10
- Build sequence: detection now copes with the five sample layouts. Floors recognise level 14, L49, Basement 1, G.F, F.F, Sub-structure and Roof floor; values from a floor code that are not floors (for example Elv11 or El) are dropped, switchable in the new Detection settings.
- New dimension Package / area / stage, read from the WBS words (editable) or from one or more code types merged together; it is used with the building to tell where a link goes.
- New setting: a zone code can be marked as a system or trade zone, so it is not used for location logic (automatic suggestion shown).
- Stages: Shop Drawings and Procurement levels in the WBS are now separate stages even when the activities are classed as construction; the stage keywords are an editable list.
- Still descriptive only.

## v5.9
- Quick review: new tab Build sequence (step 1 of the build-sequence view). It reads where each activity is (building or plot, zone, floor) and what trade it is, from the activity codes first, then the WBS, then the names, and shows what was detected with coverage and the source used. A code type can be chosen or switched off per dimension.
- Shows the stages (engineering, procurement, construction, close-out) with dates, the order of the trades with a timeline, a building x floor grid and a building-and-zone x floor grid (start to finish of each floor's work), a trade-to-trade link matrix with link types and average lag, and where the links go (same floor, across floors, zones, buildings, from shared work).
- Trade keywords are a setting (editable list of name and keywords, saved with the project, reset to default available). Descriptive only: this version does not judge the sequence.

## v5.8
- Quick review: new Loading profile. From the budgeted cost spread over the activities' planned dates it says whether the baseline is Front-loaded, Balanced, Back-loaded or Mixed. It shows how much of the budget is earned at the front time point, how much remains after the back time point, the centre of gravity and the busiest month, with each test against its limit.
- All limits are settings (Quick review > Cash flow > Limits, and Setup). Back-loading limits are the same as the full review progress-curve check; new limits for front-loading: time point (30%), budget earned by it (35%), earliest centre of gravity (45%).
- The cash-flow chart now marks the two time points; the overview has a Loading profile tile; the quick-review Excel has a Loading profile sheet and a summary line.
- Which resource carries the budget is still chosen under Which resources make up the budget; the verdict follows that choice.

## v5.7
- Calendars (L10a): shop drawing and material approvals are no longer suggested as KEC/authority approvals, because the supervision consultant reviews them on site in a 6-day week. They now follow the engineering / procurement calendar (6-day). Authority approvals and NOCs keep the 5-day calendar.
- New setting "Leave out of the suggestion" (Setup, approval activities) holds the words that are kept out of the approvals list (default: shop draw, material, submittal, sample, mock-up, method statement). You can edit it, and still tick or untick any activity by hand.
- Saved projects from before this version are migrated: shop drawing and material approvals are removed from their approvals list when the project is opened.

## v5.6
- Fix: check R3 (and other progress/cost checks) failed every activity when the XER contained two resources with similar names, for example an old unused "Progress" resource next to the new "Progress Cost". The tool took the first name match. It now picks, among the matches, the resource that is really assigned to activities, and a saved project profile can no longer put back a resource with no assignments.
- R3 now names the resource it checked and the resources that do carry assignments, so a wrong pick is visible at once.

## v5.5
- Productivity library reads optional Low rate, High rate and Confidence columns (the new productivity bank v2.x has them). New setting "Rate used": Typical, Low (conservative, longer durations) or High (optimistic). Both fall back to Typical when a row has no Low/High.
- Hot-climate factor (default 0.9) multiplies output for outdoor disciplines; the factor and which disciplines count as outdoor are both settings in the productivity section. Reopened old project files now take the 0.9 default; set it to 1 to switch it off.
- Duration notes show the rate case, climate factor and confidence; a validation warning lists BOQ items that rely on Low-confidence library rates (single source or unsourced estimate).

## v4.3
- WBS follows the KEC layout: Milestones, Mobilization Work (preliminaries), Engineering Work (with submittals), Procurement Work, Construction Work, Testing and Commissioning, Project Closure (handover), with the bills under each phase. The old bill-then-stage layout stays as an option. Empty phases are left out.
- Cost resource gets its own ID (BOQ-COST) and stays a Material resource. P6 had matched the old ID COST to an existing Nonlabor resource in the database.

## v4.2.3
- Wording only: the builder now states that the XER imported successfully into P6 20.12 (30 Oct 2026); values still to be checked by the user.

## v4.2.2
- XER rewritten to mirror a real P6 20.12 export: same table order (project before calendar), full field lists copied from a real file, scheduling options, financial period template, resource rates table, a single global calendar, early/target dates from the preview, deterministic GUIDs. Replaces fields the first version invented (for example a checksum flag that P6 does not have).

## v4.2.1
- XER fix: the file had an end-of-data marker after every table, so P6 stopped reading after the first table and listed no project in the import window. Now one marker at the end. Also added the project export flag, a separate global calendar for the two resources, and plain ASCII dashes and arrows in the text.

## v4.2
- Baseline builder: milestones (project start and completion, a start and complete milestone per bill) tie every BOQ item into one network. Links between bills are a template suggestion (discipline order, SS+10d placeholder) that the engineer edits, accepts or removes; manual links can be added by activity ID. Open ends, disconnected groups and loops block export.
- Optional time-only stages: submittals and approvals, handover (switch per bill, preset defaults).
- Productivity library (Excel upload, nothing built in): duration = quantity / (output per crew per day x crews), rounded up, with the formula kept as provenance; manual duration override with a reason.
- Optional grouping of small BOQ lines per bill; optional Area / building column adds a WBS level.
- Schedule preview (forward/backward pass, FS/SS/FF with lag, one calendar): finish date, longest path, float, Gantt by bill and a bill network diagram. Preview only, not P6-equivalent.
- Save and reopen the builder (.brtb file with the BOQ, settings, overrides, links and library). Audit workbook adds Relationships, Reconciliation, Assumptions and a P6 import checklist.

## v4.1
- Baseline builder fixes: calendar now Sat-Thu working (Sunday was missing; generated from the chosen days and hours and checked on export); bill totals no longer multiply on rebuild; the cost resource now has price 0 so the budget is carried once, by the progress resource; earthworks and roads have no testing stage (utilities keep one).
- Export validation: blocks on negative or invalid percentages, splits not 100, duplicate IDs, missing predecessors, loops and calendar mismatch; warnings need acknowledgement; status label "Draft BOQ skeleton".
- Optional Claude double-check with selectable checkpoints (BOQ sanity, classification, stage split, logic, final review).

## v4.0
- New module: Baseline builder. Reads a BOQ (Excel, CSV, PDF text), splits each item across engineering, procurement, construction and testing/handover (project default, bill presets, item overrides), builds the mapping sheet (Excel), a progress resource (price per unit 1) and a cost resource (follows the BOQ), and exports an XER with WBS, activities, logic and resource assignments for P6.

## v3.5
- Quick review: every wrong-relationship finding now carries a "Suggested correct logic" (SF, SS/FF lag longer than the activity, negative lags, FS lags, duplicate/contradictory links, constraints, invalid links and loops, open ends and dangling). Shown in the table and in the Excel export.

## v3.4
- Quick review: the single 'open ends' test is split in two. Q1 Open ends = activities with no relationship at all (no predecessor and no successor). Q2 Dangling activities = linked on one side only, or driven only by FF predecessors / SS successors, with no start or finish constraint to fix the date (completed, LOE, start milestones and project finish excluded).

## v3.3
- Delay report rewritten in plain, human wording. New section 7: extension-of-time position (Employer / neutral / Contractor / unassigned days, recommended EOT and adjusted completion date, days the Contractor must recover), Employer-related delay, Contractor corrective and mitigation actions, points to settle before issue. Executive summary and tiles now state the extension due and the days to recover.

## v3.2
- Delay analysis: narrative report (Word) with executive summary, flow charts of how the delay reached the finish, method flow chart, waterfall, network diagrams, cause/party charts, event write-ups, parallel paths, reliability checks and recommended actions. Works for Option A and Option B.

## v3.1
- Delay analysis: ignore small movements (default under 3 days) so weekends/holidays do not create false events; delay inherited at the point where a path merges into a higher path is no longer counted again; late-start notes only on real events.

## v3.0
- New module: Delay analysis. Option A (baseline vs update) and Option B (windows analysis). Driving-path trace to a chosen activity, next 2-5 critical paths, slip split into late start / duration growth / logic change, network diagrams, delay waterfall, parallel (concurrent) delays, data-integrity checks, responsible-party tags, Excel export, save/open with the project file.

## v2.6
- Comparison: duration table now shows planned finish and a likely-cause column (placeholder finish dates such as 2030-01-01, calendar difference, rounding only, re-set duration) with summary counts.

# Baseline Review Tool – change log
- v2.5 – Comparison: duration table shows XER hours and calendar hours/day; durations longer than the project flagged.
- v2.4 – Save / open project (.brtq) for Quick review and comparison; new Schedule comparison (12 sections, Excel export).
- v2.3 – Menu: removed "PMC planning"; added "Prepared by Engr. Mohamed Hamdi".
- v2.2 – Quick review: Calendars tab redesigned (calendar cards, holiday tags, category bars).
- v2.1 – Quick review: value labels on cash-flow and manpower charts; cleaner axes.
- v2.0 – Quick review (XER only): cash flow, relationship rules, manpower, activity codes, calendars; Excel download.
- v1.x – Full review: checks, Word/Excel report, AI reviews, programme overview diagram, project bundle export/import.

## v4.4 (Plan A, stage 1)
- Builder: one 8-hour shift per day, no hours-per-day setting (removes the invalid 26:00 times). Path trace has no 500-activity cap. XER/ERMHDR dates come from the project start, so identical input gives an identical file; content hash shown.
- Claude key: kept for the session only unless 'Remember' is ticked; consent box required before any Claude step.
- Delay analysis: delay assessment only. New section 'Activities driving the finish' with three lists (driving now with the reason, delayed and driving, delayed but not driving with float), tie detection, provisional flags (out-of-sequence, mandatory constraints, non-zero-gap links, stale schedule, changed driving path). Windows analysis stops with an error if the target activity is missing. All entitlement / extension-of-time wording removed from screen, Word and Excel. Party tags kept as optional notes.

## v4.5 (Plan A, stage 2: Builder)
- BOQ rows not scheduled are listed on screen and in the audit workbook, with the reason (zero amount with a quantity is flagged as a possible missing price).
- Duplicate item numbers are checked per bill/section, not across the whole BOQ.
- Every warning needs a written reason before the XER can be downloaded; reasons go into the audit workbook.
- Holidays: entered in section 2, written to the XER calendar exceptions and excluded in the preview.
- 'Developed schedule' now also needs a confirmed project-wide logic review (cleared when any link changes).

## v5.0 (Plan B: claim workflows)
- New 'Claim review' module. Option 2: initial review of a Contractor EOT claim. Option 3: independent PMC review of an Engineer evaluation (three-way Contractor / Engineer / PMC days, suggested and chosen PMC action).
- Clause register (user-approved text only; 'contractual basis unverified' otherwise), notice check against a user-entered notice period, evidence matrix, overlap detection (days not summed), events checked against the loaded delay analysis (driving path, delay added).
- Status flow Pending Evidence > Reviewed > Proposed Assessment > Approved by Authorized Person, approval only in the named authorized person's name; decision log; save/open .brtc; Excel import/template; Excel and Word outputs. Preliminary review only: no entitlement is calculated.

## v5.1 (Plan C: bundled libraries, P6 roundtrip)
- Excel, Word, PDF reader and zip libraries are now inside the HTML (gzip, ~2 MB file). Exports and PDF reading work with no internet. OCR (Tesseract) is still loaded online when used.
- New 'P6 roundtrip check': compares the XER the tool generated with the project exported back from P6 (project dates, calendar, activity dates/durations/float/types, relationships and lags, resources, assignments and cost). Excel of differences.

## v5.2 (Plan C: productivity evidence library, AI gap-filling)
- Library columns: source, maximum crews, conditions (besides rate, crews, note). Duration notes show the source and conditions; warning when assumed crews exceed the library limit.
- Items with no library rate (lump sums excluded) are listed. Claude can suggest low / typical / high output per crew for them: only with AI on, key and consent; shows exactly what is sent; each figure is 'AI suggested, not confirmed' until the engineer accepts it (and can choose low/typical/high); your own library always has priority; saved in the .brtb.

## v5.3 (Plan C: network view, interactive Gantt, path comparison)
- Baseline builder: activity-level network for one package at a time (search, zoom, link rationale on hover, open ends in red, dashed neighbours from other packages, link colours by origin).
- Delay analysis: interactive Gantt of the driving path (find, only-moved filter, zoom, earlier vs current bars) and a driving-path comparison (activities that left / joined the path, % of the path unchanged) for Option A and for each window in Option B.

## v5.4 (Plan C: large-schedule handling)
- Loading an XER (full review, Quick review, Schedule comparison, Delay analysis) shows a progress bar with stages (reading, parsing, building the model) and lets the page paint between stages. Longest freeze at 35,000 activities dropped from about 0.35 s to about 0.25 s.
- Measured on synthetic 10,000 and 35,000 activity schedules: see the performance note. No web worker was added because no freeze was found (see message).
