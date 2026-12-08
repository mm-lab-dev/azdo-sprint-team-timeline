import { Localization } from "../../i18n/localization";
import { VIEW_MODE } from "../../dashboard/view-mode";
import {
  defaultWidgetOptions,
  parseWidgetOptions,
  validSprintCount,
  WidgetOptions,
  widgetRange,
} from "../../dashboard/settings";
import {
  defaultFilters,
  FilterPreferences,
  FilterScope,
} from "../../preferences/filter-preferences";
import {
  Diagnostic,
  Message,
  MessageKey,
  message,
  translate,
  uniqueMessages,
} from "../../i18n/messages";
import {
  Component,
  ElementRef,
  InjectionToken,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { InputTextModule } from "primeng/inputtext";
import { PlanRepository } from "../../data/repository";
import {
  Filters,
  Assignee,
  GraphResult,
  Interval,
  PlanNode,
  Row,
  Sprint,
  Team,
  WorkItemType,
  BacklogType,
} from "../../domain/model";
import { roleOf, stateColor } from "../../domain/backlogs";
import { assigneeOf, unassignedId } from "../../domain/assignee";
import { barEffort, completionPercent } from "../../domain/effort";
import { AssigneeAvatar } from "../../shared/assignee-avatar";
import {
  buildPlan,
  day,
  initialRange,
  sortSprints,
  todayDay,
  visibleRows,
} from "../../domain/plan";
export const REPOSITORY = new InjectionToken<PlanRepository>("repository");
export const MOCK_MODE = new InjectionToken<boolean>("mock");
export const FILTER_SCOPE = new InjectionToken<FilterScope>("filter scope");
export function errorMessage(
  error: unknown,
  language: "ja" | "en" = "ja",
): string {
  const e = error as { status?: number; statusCode?: number };
  const status = e?.status ?? e?.statusCode;
  const text = translate(
    status === 403 || status === 401
      ? "permissionError"
      : status === 429
        ? "rateLimitError"
        : "networkError",
    language,
  );
  return typeof status === "number" && status > 0
    ? text + translate("httpStatus", language, { status })
    : text;
}
@Component({
  selector: "app-root",
  host: {
    "(document:click)": "dismissFilterMenus($event)",
    "(document:keydown.escape)": "escapeFilterMenus()",
  },
  standalone: true,
  imports: [FormsModule, InputTextModule, AssigneeAvatar],
  templateUrl: "./app.html",
})
export class App {
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly viewMode = inject(VIEW_MODE);
  readonly isWidget = this.viewMode === "widget";
  readonly isConfiguration = this.viewMode === "configuration";
  readonly widgetTitle = signal("Sprint Team Timeline");
  readonly widgetUnconfigured = signal(false);
  readonly timelineViewport =
    viewChild<ElementRef<HTMLElement>>("timelineViewport");
  private readonly widgetWidth = signal(0);
  readonly widgetScale = computed(() => {
    const width = this.widgetWidth();
    return width > 0
      ? Math.min(1, width / (220 + 100 * this.selectedSprints().length))
      : 1;
  });
  readonly sprintCount = signal(4);
  readonly dashboardExpandAll = signal(true);
  dashboardChange?: () => void;
  private readonly repository = inject(REPOSITORY);
  private readonly preferences = new FilterPreferences(inject(FILTER_SCOPE));
  private preferenceTeam = "";
  private readonly savedAssigneeNames = signal<Record<string, string>>({});
  readonly i18n = inject(Localization);
  readonly t = this.i18n.t;
  readonly mock = inject(MOCK_MODE);
  readonly teams = signal<Team[]>([]);
  readonly sprints = signal<Sprint[]>([]);
  readonly teamId = signal("");
  readonly range = signal<Interval>([0, 0]);
  readonly graph = signal<GraphResult>({
    items: [],
    seedIds: [],
    warnings: [],
  });
  readonly loading = signal(true);
  readonly error = signal<{
    cause?: unknown;
    stage?: MessageKey;
    range?: boolean;
    message?: Message;
  } | null>(null);
  readonly errorText = computed(() => {
    const error = this.error();
    if (!error) return "";
    if (error.message) return this.i18n.format(error.message);
    if (error.range) return this.t("rangeError");
    return (
      (error.stage ? this.t(error.stage) + ": " : "") +
      errorMessage(error.cause, this.i18n.language())
    );
  });
  readonly settingsWarnings = signal<Diagnostic[]>([]);
  readonly notice = signal<Message | null>(null);
  readonly filters = signal<Filters>({
    search: "",
    ...defaultFilters(),
  });
  readonly backlogTypes = signal<BacklogType[]>([]);
  readonly typeOptions = computed(() =>
    this.backlogTypes().map((type) => ({
      type: type.name,
      label: type.name,
      color: type.color,
    })),
  );
  readonly itemChoices = signal<PlanNode[]>([]);
  readonly itemDialog = viewChild<ElementRef<HTMLDialogElement>>("itemDialog");
  readonly expanded = signal<Set<number>>(new Set());
  private generation = 0;
  readonly plan = computed(() =>
    buildPlan(this.graph(), this.sprints(), this.range(), {
      types: this.backlogTypes(),
    }),
  );
  readonly rows = computed(() =>
    visibleRows(this.plan(), this.filters(), this.expanded()),
  );
  readonly hasPartialEffort = computed(() =>
    this.rows().some((row) =>
      this.selectedSprints().some((_, i) => {
        const absolute = this.range()[0] + i;
        const p = this.progress(this.cellMembers(row, absolute), absolute);
        return p.partial && p.percent !== null;
      }),
    ),
  );
  readonly selectedSprints = computed(() =>
    this.sprints().slice(this.range()[0], this.range()[1] + 1),
  );
  readonly grid = computed(
    () =>
      `var(--item-column, 420px) repeat(${this.selectedSprints().length}, var(--sprint-column, 150px))`,
  );
  readonly plannedItems = computed(() => {
    const items = [];
    const pending = [...this.plan().roots];
    while (pending.length) {
      const node = pending.pop()!;
      items.push(node.item);
      pending.push(...node.children);
    }
    return items;
  });
  readonly states = computed(() =>
    [
      ...new Set([
        ...this.plannedItems().map((i) => i.state),
        ...this.filters().excludedStates,
      ]),
    ].sort(),
  );
  readonly assignees = computed(() => {
    const people = new Map(
      this.plannedItems().map((i) => {
        const person = this.localizedPerson(i);
        return [person.id, person] as const;
      }),
    );
    for (const id of this.filters().excludedAssignees) {
      if (!people.has(id))
        people.set(id, {
          id,
          name:
            id === unassignedId
              ? this.t("unassigned")
              : this.savedAssigneeNames()[id] || id,
        });
    }
    return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
  });
  readonly retrievalWarnings = computed(() =>
    uniqueMessages(this.graph().warnings),
  );
  readonly hierarchyWarnings = computed(() => this.plan().hierarchyWarnings);
  readonly hasFilters = computed(
    () =>
      !!(
        this.filters().search ||
        this.filters().excludedStates.length > 0 ||
        this.filters().excludedAssignees.length > 0
      ),
  );
  constructor() {
    if (this.viewMode === "hub") void this.initialize();
    effect((onCleanup) => {
      const viewport = this.timelineViewport()?.nativeElement;
      if (!this.isWidget || !viewport) return;
      const observer = new ResizeObserver(([entry]) => {
        this.widgetWidth.set(entry.contentRect.width);
      });
      observer.observe(viewport);
      onCleanup(() => observer.disconnect());
    });
  }
  dismissFilterMenus(event?: Event) {
    // Widget configuration displays these as expanded sections, not popups.
    if (this.isConfiguration) return;
    const target = event?.target;
    for (const menu of Array.from(
      this.hostElement.nativeElement.querySelectorAll<HTMLDetailsElement>(
        "details.multi-filter[open]",
      ),
    )) {
      if (target instanceof Node && menu.contains(target)) continue;
      menu.open = false;
    }
  }
  escapeFilterMenus() {
    if (this.isConfiguration) return;
    const host = this.hostElement.nativeElement;
    const active = host.ownerDocument.activeElement;
    const focusedMenu = Array.from(
      host.querySelectorAll<HTMLDetailsElement>("details.multi-filter[open]"),
    ).find((menu) => menu.contains(active));
    this.dismissFilterMenus();
    focusedMenu?.querySelector("summary")?.focus();
  }
  async loadDashboard(data: string) {
    const version = ++this.generation;
    const saved = parseWidgetOptions(data);
    this.widgetUnconfigured.set(!saved && this.isWidget);
    this.error.set(null);
    this.graph.set({ items: [], seedIds: [], warnings: [] });
    this.sprints.set([]);
    this.teamId.set("");
    if (this.widgetUnconfigured()) {
      this.loading.set(false);
      return;
    }
    const options = saved ?? defaultWidgetOptions();
    this.filters.set({ ...options.filters });
    this.savedAssigneeNames.set(options.assigneeNames);
    this.sprintCount.set(options.sprintCount);
    this.dashboardExpandAll.set(options.expandAll);
    this.loading.set(true);
    try {
      const teams = await this.repository.teams();
      if (version !== this.generation) return;
      this.teams.set(teams);
      const teamId = options.teamId || teams[0]?.id || "";
      if (!teams.some((t) => t.id === teamId)) {
        this.teamId.set(teamId);
        this.error.set({ message: message("widgetTeamUnavailable") });
        this.loading.set(false);
        return;
      }
      await this.changeTeam(teamId);
    } catch (cause) {
      if (version === this.generation) {
        this.error.set({ cause, stage: "teamsStage" });
        this.loading.set(false);
      }
    }
  }
  dashboardOptions(): WidgetOptions {
    return {
      version: 2,
      teamId: this.teamId(),
      sprintCount: this.sprintCount(),
      expandAll: this.dashboardExpandAll(),
      filters: this.filters(),
      assigneeNames: Object.fromEntries(
        this.assignees()
          .filter(
            (p) =>
              p.id !== unassignedId &&
              this.filters().excludedAssignees.includes(p.id),
          )
          .map((p) => [p.id, p.name]),
      ),
    };
  }
  dashboardValid() {
    return (
      !this.loading() &&
      !this.errorText() &&
      validSprintCount(this.sprintCount()) &&
      this.sprints().length > 0 &&
      this.teams().some((t) => t.id === this.teamId())
    );
  }
  validWidgetCount() {
    return validSprintCount(this.sprintCount());
  }
  async changeSprintCount(value: number | string) {
    this.sprintCount.set(Number(value));
    if (!this.validWidgetCount()) return;
    this.range.set(
      widgetRange(
        this.sprints(),
        this.sprintCount(),
        this.mock ? "2026-11-16" : undefined,
      ),
    );
    await this.refresh();
    this.dashboardChange?.();
  }
  changeDashboardExpansion(value: boolean) {
    this.dashboardExpandAll.set(value);
    if (value) this.expandAll();
    else this.collapseAll();
    this.dashboardChange?.();
  }
  async initialize() {
    const version = ++this.generation;
    this.loading.set(true);
    this.error.set(null);
    try {
      const teams = await this.repository.teams();
      if (version !== this.generation) return;
      this.teams.set(teams);
      if (teams.length) await this.changeTeam(this.teamId() || teams[0].id);
      else {
        this.teamId.set("");
        this.sprints.set([]);
        this.loading.set(false);
      }
    } catch (e) {
      if (version === this.generation) {
        this.error.set({ cause: e, stage: "teamsStage" });
        this.loading.set(false);
      }
    }
  }
  async changeTeam(id: string) {
    const version = ++this.generation;
    if (this.isConfiguration && this.teamId() && id !== this.teamId()) {
      this.filters.update((f) => ({
        ...f,
        excludedStates: [],
        excludedAssignees: [],
      }));
      this.savedAssigneeNames.set({});
    }
    if (this.viewMode === "hub" && id !== this.preferenceTeam) {
      const saved = this.preferences.read(id);
      this.savedAssigneeNames.set(saved.assigneeNames);
      this.filters.update((f) => ({
        ...f,
        excludedTypes: saved.excludedTypes,
        excludedStates: saved.excludedStates,
        excludedAssignees: saved.excludedAssignees,
      }));
      this.preferenceTeam = id;
    }
    this.teamId.set(id);
    this.loading.set(true);
    this.error.set(null);
    this.graph.set({ items: [], seedIds: [], warnings: [] });
    this.sprints.set([]);
    this.settingsWarnings.set([]);
    this.backlogTypes.set([]);
    try {
      const settings = await this.repository.settings(id);
      if (version !== this.generation) return;
      const sorted = sortSprints(settings.sprints);
      this.sprints.set(sorted);
      this.backlogTypes.set(settings.types);
      this.settingsWarnings.set(settings.warnings);
      if (this.viewMode !== "hub" && !this.validWidgetCount()) {
        this.loading.set(false);
        return;
      }
      // Fixed fixture clock makes mock demonstrations reproducible.
      this.range.set(
        this.viewMode === "hub"
          ? initialRange(sorted, this.mock ? "2026-11-16" : undefined)
          : widgetRange(
              sorted,
              this.sprintCount(),
              this.mock ? "2026-11-16" : undefined,
            ),
      );
      await this.refresh();
      if (this.isConfiguration) this.dashboardChange?.();
    } catch (e) {
      if (version === this.generation) {
        this.error.set({ cause: e, stage: "settingsStage" });
        this.loading.set(false);
      }
    }
  }
  async changeRange(edge: 0 | 1, value: string) {
    const range: Interval = [...this.range()];
    range[edge] = Number(value);
    this.range.set(range);
    await this.refresh();
  }
  async refresh() {
    if (!this.teams().length) {
      await this.initialize();
      return;
    }
    const version = ++this.generation;
    this.error.set(null);
    this.notice.set(null);
    this.graph.set({ items: [], seedIds: [], warnings: [] });
    if (this.range()[0] > this.range()[1]) {
      this.error.set({ range: true });
      this.loading.set(false);
      return;
    }
    if (!this.sprints().length) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      const result = await this.repository.load(
        this.teamId(),
        this.selectedSprints(),
      );
      if (version !== this.generation) return;
      this.graph.set(result);
      this.expanded.set(
        new Set(
          result.items
            .filter(
              (i) =>
                (this.viewMode !== "hub" && this.dashboardExpandAll()) ||
                this.backlogTypes().some(
                  (t) => t.name === i.type && t.role === "portfolio",
                ),
            )
            .map((i) => i.id),
        ),
      );
    } catch (e) {
      if (version === this.generation) this.error.set({ cause: e });
    } finally {
      if (version === this.generation) this.loading.set(false);
    }
  }
  retry() {
    if (this.viewMode !== "hub")
      return this.loadDashboard(JSON.stringify(this.dashboardOptions()));
    return this.teams().length
      ? this.changeTeam(this.teamId())
      : this.initialize();
  }
  updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    this.filters.update((f) => ({ ...f, [key]: value }));
    if (key !== "search" || this.isConfiguration) this.saveFilters();
  }
  toggleType(type: WorkItemType) {
    this.filters.update((f) => ({
      ...f,
      excludedTypes: f.excludedTypes.includes(type)
        ? f.excludedTypes.filter((t) => t !== type)
        : [...f.excludedTypes, type],
    }));
    this.saveFilters();
  }
  checked(key: "excludedStates" | "excludedAssignees", value: string) {
    return !this.filters()[key].includes(value);
  }
  toggleFilter(key: "excludedStates" | "excludedAssignees", value: string) {
    this.filters.update((f) => {
      const current = f[key];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...f, [key]: next };
    });
    this.saveFilters();
  }
  private saveFilters() {
    if (this.viewMode !== "hub") {
      this.savedAssigneeNames.set(
        Object.fromEntries(
          this.assignees()
            .filter(
              (p) =>
                p.id !== unassignedId &&
                this.filters().excludedAssignees.includes(p.id),
            )
            .map((p) => [p.id, p.name]),
        ),
      );
      this.dashboardChange?.();
      return;
    }
    if (!this.teamId()) return;
    const saved = this.preferences.save(
      this.teamId(),
      this.filters(),
      this.assignees(),
    );
    this.savedAssigneeNames.set(saved.assigneeNames);
  }
  clearFilter(key: "excludedStates" | "excludedAssignees") {
    this.updateFilter(
      key,
      key === "excludedStates"
        ? this.states()
        : this.assignees().map((a) => a.id),
    );
  }
  filterCaption(key: "excludedStates" | "excludedAssignees") {
    const excluded = this.filters()[key];
    const available =
      key === "excludedStates"
        ? this.states()
        : this.assignees().map((a) => a.id);
    const selected = available.filter(
      (value) => !excluded.includes(value),
    ).length;
    return excluded.length === 0
      ? this.t("all")
      : selected
        ? this.t("selected", { count: selected })
        : this.t("noneSelected");
  }
  isExpanded(row: Row) {
    return row.members.some((n) => this.expanded().has(n.item.id));
  }
  toggle(row: Row) {
    const collapse = this.isExpanded(row);
    this.expanded.update((old) => {
      const next = new Set(old);
      for (const member of row.members) {
        if (collapse) next.delete(member.item.id);
        else next.add(member.item.id);
      }
      return next;
    });
  }
  expandAll() {
    this.expanded.set(new Set(this.graph().items.map((i) => i.id)));
  }
  collapseAll() {
    this.expanded.set(new Set());
  }
  current(s: Sprint) {
    const today = this.mock ? "2026-11-16" : todayDay();
    return day(s.start) <= today && today <= day(s.finish);
  }
  date(s: string) {
    return day(s).replaceAll("-", "/").slice(5);
  }
  kind(n: PlanNode) {
    if (n.item.type === "Epic") return "epic";
    if (n.item.type === "Bug") return "bug";
    const role = roleOf(n.item);
    return role === "portfolio"
      ? "feature"
      : role === "requirement"
        ? "story"
        : "task";
  }
  typeColor(type: string) {
    return this.backlogTypes().find((t) => t.name === type)?.color ?? "#808080";
  }
  typeInk(type: string) {
    const color = this.typeColor(type).slice(1);
    const channel = (offset: number) =>
      parseInt(color.slice(offset, offset + 2), 16) / 255;
    const linear = (value: number) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    const luminance =
      0.2126 * linear(channel(0)) +
      0.7152 * linear(channel(2)) +
      0.0722 * linear(channel(4));
    return luminance > 0.179 ? "#182030" : "#ffffff";
  }

  cellMembers(row: Row, absolute: number) {
    return row.members.filter(
      (n) =>
        !!n.visibleInterval &&
        absolute >= n.visibleInterval[0] &&
        absolute <= n.visibleInterval[1],
    );
  }
  occupied(row: Row, absolute: number) {
    return this.cellMembers(row, absolute).length > 0;
  }
  gap(row: Row, absolute: number) {
    return this.cellMembers(row, absolute).every(
      (n) => !n.taskSprints.includes(absolute),
    );
  }
  cellAssignees(members: PlanNode[]): Assignee[] {
    return [
      ...new Map(
        members.map((n) => {
          const p = this.localizedPerson(n.item);
          return [p.id, p] as const;
        }),
      ).values(),
    ].filter((person) => person.id !== unassignedId);
  }
  private localizedPerson(item: PlanNode["item"]): Assignee {
    const person = assigneeOf(item);
    return person.id === unassignedId
      ? { ...person, name: this.t("unassigned") }
      : person;
  }
  personOf(node: PlanNode) {
    return this.localizedPerson(node.item);
  }
  memberIds(row: Row) {
    return row.members.map((n) => n.item.id).join(" ");
  }
  ids(members: PlanNode[]) {
    return members.map((n) => "#" + n.item.id).join(", ");
  }
  rowIds(row: Row) {
    return this.ids(row.members);
  }
  rowStates(row: Row) {
    return [...new Set(row.members.map((n) => n.item.state))];
  }
  stateColor(type: string, state: string) {
    return stateColor(this.backlogTypes(), type, state) ?? null;
  }
  progress(members: PlanNode[], sprint?: number) {
    const effort = barEffort(members, sprint);
    const percent = completionPercent(effort);
    return {
      ...effort,
      percent,
      label: percent === null ? "" : `${Math.round(percent * 10) / 10}%`,
      fill: percent === null ? 0 : Math.max(0, Math.min(100, percent)),
      partial: effort.missingCount > 0,
      outside: percent !== null && (percent < 0 || percent > 100),
    };
  }
  progressTitle(members: PlanNode[], sprint?: number) {
    const p = this.progress(members, sprint);
    if (p.percent === null && !members.every((n) => roleOf(n.item) === "task"))
      return "";
    return p.percent === null
      ? this.t("progressUnavailable")
      : (members.every((n) => roleOf(n.item) === "requirement") &&
        sprint !== undefined
          ? this.t("sprintCompletion", { sprint: this.sprints()[sprint].name })
          : "") +
          this.t("progressDetails", {
            value: p.label,
            original: p.original,
            remaining: p.remaining,
          }) +
          (p.partial
            ? this.t("partialProgress", { count: p.missingCount })
            : "");
  }

  rowTooltip(row: Row) {
    return row.members.map((n) => this.tooltip(n)).join("\n\n");
  }
  continuesBefore(members: PlanNode[]) {
    return members.some((n) => n.interval && n.interval[0] < this.range()[0]);
  }
  continuesAfter(members: PlanNode[]) {
    return members.some((n) => n.interval && n.interval[1] > this.range()[1]);
  }
  openMembers(members: PlanNode[]) {
    if (members.length === 1) {
      void this.open(members[0].item.id);
      return;
    }
    this.itemChoices.set(members);
    this.itemDialog()?.nativeElement.showModal();
  }
  chooseItem(id: number) {
    this.itemDialog()?.nativeElement.close();
    void this.open(id);
  }
  tooltip(n: PlanNode) {
    const names = n.activeSprints
      .map((i) => this.sprints()[i]?.name)
      .join(", ");
    return [
      n.item.type + " #" + n.item.id + ": " + n.item.title,
      this.t("tooltipState", {
        state: n.item.state,
        name: this.personOf(n).name,
      }),
      this.t("tooltipIteration", { path: n.item.iterationPath }),
      this.t("tooltipPeriod", {
        period: n.interval
          ? this.sprints()[n.interval[0]]?.start +
            " ～ " +
            this.sprints()[n.interval[1]]?.finish
          : this.t("unplanned"),
      }),
      this.t("tooltipSprints", { names }),
      ...(roleOf(n.item) === "task" ? [this.progressTitle([n])] : []),
      this.t("tooltipScope"),
    ].join("\n");
  }

  async open(id: number) {
    try {
      await this.repository.openItem(id);
      if (this.mock) this.notice.set(message("mockOpened", { id }));
    } catch {
      this.notice.set(message("openFailed"));
    }
  }
}
