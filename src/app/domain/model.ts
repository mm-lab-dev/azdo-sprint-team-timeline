import type { Diagnostic } from "../i18n/messages";
export interface Sprint {
  id: string;
  name: string;
  path: string;
  start: string;
  finish: string;
}
export interface Area {
  path: string;
  includeChildren: boolean;
}
export interface Team {
  id: string;
  name: string;
}
export interface Item {
  id: number;
  type: string;
  title: string;
  state: string;
  iterationPath: string;
  areaPath: string;
  project: string;
  parentId?: number;
  assignedTo?: string;
  assignedToId?: string;
  assignedToAvatar?: string;
  remainingWork?: number;
  originalEstimate?: number;
  role?: BacklogRole;
}
export type WorkItemType = string;
export type BacklogRole = "portfolio" | "requirement" | "task" | "unsupported";
export interface BacklogType {
  name: string;
  role: BacklogRole;
  levelId: string;
  levelName: string;
  rank: number;
  color: string;
  states?: { name: string; color: string }[];
}
export interface PlanOptions {
  types?: readonly BacklogType[];
}
export interface Assignee {
  id: string;
  name: string;
  imageUrl?: string;
}
export type Interval = [number, number];
export interface Effort {
  remaining: number;
  original: number;
  estimatedCount: number;
  missingCount: number;
}
export interface PlanNode {
  item: Item;
  children: PlanNode[];
  activeSprints: number[];
  taskSprints: number[];
  interval: Interval | null;
  visibleInterval: Interval | null;
  orphan: boolean;
  effort: Effort;
  taskEffortBySprint: ReadonlyMap<number, Effort>;
}
export interface Plan {
  roots: PlanNode[];
  warnings: Diagnostic[];
  hierarchyWarnings: Diagnostic[];
}
export interface GraphResult {
  items: Item[];
  seedIds: number[];
  warnings: Diagnostic[];
}
export interface TeamSettings {
  sprints: Sprint[];
  areas: Area[];
  warnings: Diagnostic[];
  types: BacklogType[];
}
export interface Filters {
  search: string;
  excludedTypes: WorkItemType[];
  excludedStates: string[];
  excludedAssignees: string[];
}
export interface Row {
  key: string;
  node: PlanNode;
  members: PlanNode[];
  depth: number;
  hasChildren: boolean;
  orphanGroupStart?: boolean;
}
