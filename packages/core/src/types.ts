// Shapes returned by the LivePro API. Dates arrive as ISO strings.

export type WorkspaceRole = "DIRECTOR" | "MANAGER" | "LEAD" | "STAFF";
export type ModuleName = "PRODUCTION" | "STAFFING" | "TALENT" | "FINANCE" | "DOCS" | "TRADERS";
export type EventType = "CLUB_NIGHT" | "CONCERT" | "FESTIVAL" | "CONFERENCE" | "PRIVATE";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "BLOCKED" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ScheduleKind = "DOORS" | "PERFORMANCE" | "CHANGEOVER" | "CURFEW" | "NOTE";

export interface Me {
  id: string;
  email: string;
  name: string | null;
}

/** What deleting your account would do. */
export interface DeletionPlan {
  /** Workspaces only you are in: deleted with your account. */
  deletes: { id: string; name: string }[];
  /** Workspaces where you're the only director: hand over or delete them first. */
  blockers: { id: string; name: string }[];
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
  modules: ModuleName[];
  /** ISO 4217 code for money in this workspace. */
  currency: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

/** A row on the Team page. */
export interface TeamMember {
  userId: string;
  role: WorkspaceRole;
  name: string | null;
  email: string | null;
  joinedAt: string;
}

export interface Invite {
  id: string;
  role: WorkspaceRole;
  label: string | null;
  expiresAt: string;
  createdAt?: string;
}

/** Returned once, when an invite is made: the token is not stored. */
export interface CreatedInvite extends Invite {
  token: string;
}

export interface InvitePreview {
  workspace: { id: string; name: string };
  role: WorkspaceRole;
  invitedBy: string | null;
  expiresAt: string;
  /** open: can join; member: already in; used/expired: ask for a new link. */
  status: "open" | "member" | "used" | "expired";
}

export interface Event {
  id: string;
  workspaceId: string;
  name: string;
  type: EventType;
  startAt: string;
  endAt: string;
  location: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Stage {
  id: string;
  eventId: string;
  name: string;
  notes: string | null;
}

export interface Task {
  id: string;
  eventId: string;
  stageId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleItem {
  id: string;
  eventId: string;
  stageId: string | null;
  title: string;
  kind: ScheduleKind;
  startAt: string;
  endAt: string;
  notes: string | null;
  artist: string | null;
  /** Set when the slot comes from a confirmed Talent booking; change it there. */
  bookingId: string | null;
}

export interface EventDetail extends Event {
  stages: Stage[];
  tasks: Task[];
  scheduleItems: ScheduleItem[];
}

export interface PublicUser {
  id: string;
  name: string | null;
  email: string;
}

export interface Shift {
  id: string;
  userId: string;
  eventId: string | null;
  startAt: string;
  endAt: string;
  role: string;
  notes: string | null;
  user?: PublicUser;
  event?: Event | null;
}

export type StaffingRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface StaffingRequest {
  id: string;
  eventId: string;
  role: string;
  quantity: number;
  status: StaffingRequestStatus;
  event?: Event;
}

export interface RosterEntry extends PublicUser {
  shifts: Shift[];
}

export interface Notification {
  id: string;
  type: string;
  severity: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  createdAt: string;
}

// Inputs
export interface EventInput {
  name: string;
  type: EventType;
  startAt: string;
  endAt: string;
  location?: string | null;
  workspaceId?: string;
}
export interface TaskInput {
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  dueAt?: string | null;
  stageId?: string | null;
}
export interface ScheduleItemInput {
  title: string;
  kind: ScheduleKind;
  startAt: string;
  endAt: string;
  stageId?: string | null;
  notes?: string;
  artist?: string;
}
export interface ShiftInput {
  userId: string;
  eventId?: string;
  startAt: string;
  endAt: string;
  role: string;
  notes?: string | null;
}
export interface StaffingRequestInput {
  eventId: string;
  role: string;
  quantity: number;
}
