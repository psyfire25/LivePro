import type {
  Menu,
  MenuCategory,
  MenuItem,
  MenuItemInput,
  Order,
  OrderInput,
  OrderStatus,
  SalesReport,
  StockItem,
  StockItemInput,
  StockMovement,
  StockReason,
  SyncResult,
} from "./traders";
import type {
  Artist,
  ArtistDetail,
  ArtistInput,
  ArtistSummary,
  BudgetLine,
  Booking,
  BookingInput,
  ContractFile,
  ContractUpload,
  EntryKind,
  EventFinance,
  FinanceEntry,
  FinanceEntryInput,
  FinanceOverview,
} from "./talent-finance";
import type {
  CreatedInvite,
  DeletionPlan,
  Event,
  EventDetail,
  EventInput,
  Invite,
  InvitePreview,
  Me,
  ModuleName,
  Notification,
  RosterEntry,
  ScheduleItem,
  ScheduleItemInput,
  Shift,
  ShiftInput,
  Stage,
  StaffingRequest,
  StaffingRequestStatus,
  StaffingRequestInput,
  Task,
  TaskInput,
  TaskStatus,
  TeamMember,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSummary,
} from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  /** Returns the current Clerk session token (or null when signed out). */
  getToken: () => Promise<string | null | undefined>;
  fetch?: typeof fetch;
}

/**
 * Typed client for the LivePro API. Platform-agnostic: the web app passes
 * Clerk's browser getToken, the mobile app passes Clerk Expo's.
 */
export function createApiClient({ baseUrl, getToken, fetch: f = fetch }: ApiClientOptions) {
  const base = baseUrl.replace(/\/+$/, "");

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const res = await f(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = text ? safeJson(text) : undefined;
    if (!res.ok) {
      const msg =
        data && typeof data === "object" && "message" in data
          ? String((data as { message: unknown }).message)
          : `${method} ${path} failed (${res.status})`;
      throw new ApiError(res.status, msg, data);
    }
    return data as T;
  }

  const q = (params: Record<string, string | undefined>) => {
    const s = new URLSearchParams(
      Object.entries(params).filter((e): e is [string, string] => !!e[1]),
    ).toString();
    return s ? `?${s}` : "";
  };
  const e = encodeURIComponent;

  return {
    me: () => request<Me>("GET", "/me"),

    account: {
      deletionPlan: () => request<DeletionPlan>("GET", "/me/deletion"),
      /** Deletes your data and your sign-in. Sign out locally afterwards. */
      remove: () => request<void>("DELETE", "/me"),
    },

    workspaces: {
      list: () => request<WorkspaceSummary[]>("GET", "/workspaces"),
      get: (id: string) => request<WorkspaceSummary>("GET", `/workspaces/${e(id)}`),
      create: (name: string, modules?: ModuleName[]) =>
        request<WorkspaceSummary>("POST", "/workspaces", { name, modules }),
      /** A workspace full of sample data; asking again returns the same one. */
      createSample: () => request<WorkspaceSummary>("POST", "/workspaces/sample"),
      myMembership: (id: string) =>
        request<WorkspaceMember>("GET", `/workspaces/${e(id)}/members/me`),
      setMember: (id: string, userId: string, role: WorkspaceRole) =>
        request<WorkspaceMember>("POST", `/workspaces/${e(id)}/members`, { userId, role }),
      update: (id: string, input: { name?: string; currency?: string }) =>
        request<WorkspaceSummary>("PATCH", `/workspaces/${e(id)}`, input),
      setModules: (id: string, modules: ModuleName[]) =>
        request<WorkspaceSummary>("PUT", `/workspaces/${e(id)}/modules`, { modules }),
      remove: (id: string) => request<void>("DELETE", `/workspaces/${e(id)}`),
    },

    team: {
      members: (workspaceId: string) =>
        request<TeamMember[]>("GET", `/workspaces/${e(workspaceId)}/members`),
      setRole: (workspaceId: string, userId: string, role: WorkspaceRole) =>
        request<WorkspaceMember>("PATCH", `/workspaces/${e(workspaceId)}/members/${e(userId)}`, { role }),
      /** Remove someone, or pass "me" to leave. */
      remove: (workspaceId: string, userId: string) =>
        request<void>("DELETE", `/workspaces/${e(workspaceId)}/members/${e(userId)}`),
      invites: (workspaceId: string) => request<Invite[]>("GET", `/workspaces/${e(workspaceId)}/invites`),
      invite: (workspaceId: string, role: WorkspaceRole, label?: string | null) =>
        request<CreatedInvite>("POST", `/workspaces/${e(workspaceId)}/invites`, { role, label }),
      revokeInvite: (workspaceId: string, id: string) =>
        request<void>("DELETE", `/workspaces/${e(workspaceId)}/invites/${e(id)}`),
      previewInvite: (token: string) => request<InvitePreview>("GET", `/invites/${e(token)}`),
      acceptInvite: (token: string) =>
        request<{ workspaceId: string; role: WorkspaceRole }>("POST", `/invites/${e(token)}/accept`),
    },

    events: {
      list: (workspaceId?: string) => request<Event[]>("GET", `/events${q({ workspaceId })}`),
      get: (id: string) => request<EventDetail>("GET", `/events/${e(id)}`),
      create: (input: EventInput) => request<Event>("POST", "/events", input),
      update: (id: string, input: Partial<Omit<EventInput, "workspaceId">>) =>
        request<Event>("PATCH", `/events/${e(id)}`, input),
      /** Directors only: removes everything planned for the event. */
      remove: (id: string) => request<{ ok: true }>("DELETE", `/events/${e(id)}`),
    },

    stages: {
      list: (eventId: string) => request<Stage[]>("GET", `/events/${e(eventId)}/stages`),
      create: (eventId: string, name: string, notes?: string) =>
        request<Stage>("POST", `/events/${e(eventId)}/stages`, { name, notes }),
      update: (eventId: string, id: string, input: { name?: string; notes?: string | null }) =>
        request<Stage>("PATCH", `/events/${e(eventId)}/stages/${e(id)}`, input),
      remove: (eventId: string, id: string) =>
        request<{ ok: true }>("DELETE", `/events/${e(eventId)}/stages/${e(id)}`),
    },

    tasks: {
      list: (eventId: string) => request<Task[]>("GET", `/events/${e(eventId)}/tasks`),
      create: (eventId: string, input: TaskInput) =>
        request<Task>("POST", `/events/${e(eventId)}/tasks`, input),
      setStatus: (eventId: string, taskId: string, status: TaskStatus) =>
        request<Task>("PATCH", `/events/${e(eventId)}/tasks/${e(taskId)}/status`, { status }),
      update: (eventId: string, taskId: string, input: Partial<TaskInput>) =>
        request<Task>("PATCH", `/events/${e(eventId)}/tasks/${e(taskId)}`, input),
      remove: (eventId: string, taskId: string) =>
        request<{ ok: true }>("DELETE", `/events/${e(eventId)}/tasks/${e(taskId)}`),
    },

    schedule: {
      list: (eventId: string) => request<ScheduleItem[]>("GET", `/events/${e(eventId)}/schedule`),
      create: (eventId: string, input: ScheduleItemInput) =>
        request<ScheduleItem>("POST", `/events/${e(eventId)}/schedule`, input),
      update: (eventId: string, id: string, input: Partial<ScheduleItemInput>) =>
        request<ScheduleItem>("PATCH", `/events/${e(eventId)}/schedule/${e(id)}`, input),
      remove: (eventId: string, id: string) =>
        request<{ ok: true }>("DELETE", `/events/${e(eventId)}/schedule/${e(id)}`),
    },

    staffing: {
      roster: (workspaceId?: string) =>
        request<RosterEntry[]>("GET", `/staffing/roster${q({ workspaceId })}`),
      shifts: (filter: { userId?: string | "me"; eventId?: string } = {}) =>
        request<Shift[]>("GET", `/staffing/shifts${q(filter)}`),
      myShifts: () => request<Shift[]>("GET", `/staffing/shifts?userId=me`),
      createShift: (input: ShiftInput) => request<Shift>("POST", "/staffing/shifts", input),
      updateShift: (id: string, input: Partial<Pick<ShiftInput, "startAt" | "endAt" | "role" | "notes">>) =>
        request<Shift>("PATCH", `/staffing/shifts/${e(id)}`, input),
      deleteShift: (id: string) => request<{ ok: true }>("DELETE", `/staffing/shifts/${e(id)}`),
      requests: () => request<StaffingRequest[]>("GET", "/staffing/requests"),
      createRequest: (input: StaffingRequestInput) =>
        request<StaffingRequest>("POST", "/staffing/requests", input),
      /** Managers approve or decline a request. */
      setRequestStatus: (id: string, status: StaffingRequestStatus) =>
        request<StaffingRequest>("PATCH", `/staffing/requests/${e(id)}/status`, { status }),
      deleteRequest: (id: string) => request<{ ok: true }>("DELETE", `/staffing/requests/${e(id)}`),
    },

    notifications: {
      list: (limit = 20) => request<Notification[]>("GET", `/notifications/user/me?limit=${limit}`),
      unreadCount: () => request<number>("GET", "/notifications/user/me/count"),
      markRead: (id: string) => request<void>("PATCH", `/notifications/${e(id)}/read`),
      markAllRead: () => request<void>("PATCH", "/notifications/user/me/mark-all-read"),
    },

    /** Traders endpoints for one workspace (needs the TRADERS module). */
    traders: (workspaceId: string) => {
      const b = `/workspaces/${e(workspaceId)}/traders`;
      return {
        settings: () => request<{ currency: string }>("GET", `${b}/settings`),
        updateSettings: (currency: string) => request<{ currency: string }>("PATCH", `${b}/settings`, { currency }),

        menu: () => request<Menu>("GET", `${b}/menu`),
        createCategory: (name: string, sortOrder?: number) =>
          request<MenuCategory>("POST", `${b}/menu/categories`, { name, sortOrder }),
        updateCategory: (id: string, input: { name?: string; sortOrder?: number }) =>
          request<MenuCategory>("PATCH", `${b}/menu/categories/${e(id)}`, input),
        deleteCategory: (id: string) => request<{ ok: true }>("DELETE", `${b}/menu/categories/${e(id)}`),
        createItem: (input: MenuItemInput) => request<MenuItem>("POST", `${b}/menu/items`, input),
        updateItem: (id: string, input: Partial<MenuItemInput>) =>
          request<MenuItem>("PATCH", `${b}/menu/items/${e(id)}`, input),
        deleteItem: (id: string) => request<{ ok: true }>("DELETE", `${b}/menu/items/${e(id)}`),

        stock: () => request<StockItem[]>("GET", `${b}/stock`),
        createStock: (input: StockItemInput) => request<StockItem>("POST", `${b}/stock`, input),
        updateStock: (id: string, input: Partial<Omit<StockItemInput, "quantity">>) =>
          request<StockItem>("PATCH", `${b}/stock/${e(id)}`, input),
        adjustStock: (id: string, delta: number, reason: Exclude<StockReason, "SALE">) =>
          request<StockItem>("POST", `${b}/stock/${e(id)}/adjust`, { delta, reason }),
        stockMovements: (id: string) => request<StockMovement[]>("GET", `${b}/stock/${e(id)}/movements`),
        deleteStock: (id: string) => request<{ ok: true }>("DELETE", `${b}/stock/${e(id)}`),

        orders: (filter: { status?: OrderStatus[]; since?: string; limit?: number } = {}) =>
          request<Order[]>(
            "GET",
            `${b}/orders${q({ status: filter.status?.join(","), since: filter.since, limit: filter.limit?.toString() })}`,
          ),
        createOrder: (input: OrderInput) => request<Order>("POST", `${b}/orders`, input),
        syncOrders: (orders: OrderInput[]) =>
          request<{ results: SyncResult[] }>("POST", `${b}/orders/sync`, { orders }).then((r) => r.results),
        setOrderStatus: (id: string, status: OrderStatus) =>
          request<Order>("PATCH", `${b}/orders/${e(id)}/status`, { status }),

        sales: (range: { from?: string; to?: string } = {}) =>
          request<SalesReport>("GET", `${b}/reports/sales${q(range)}`),
      };
    },

    /** Artists and bookings for one workspace (needs the TALENT module). */
    talent: (workspaceId: string) => {
      const b = `/workspaces/${e(workspaceId)}/talent`;
      return {
        artists: () => request<ArtistSummary[]>("GET", `${b}/artists`),
        artist: (id: string) => request<ArtistDetail>("GET", `${b}/artists/${e(id)}`),
        createArtist: (input: ArtistInput) => request<Artist>("POST", `${b}/artists`, input),
        updateArtist: (id: string, input: Partial<ArtistInput>) =>
          request<Artist>("PATCH", `${b}/artists/${e(id)}`, input),
        deleteArtist: (id: string) => request<{ ok: true }>("DELETE", `${b}/artists/${e(id)}`),

        bookings: (filter: { eventId?: string; artistId?: string } = {}) =>
          request<Booking[]>("GET", `${b}/bookings${q(filter)}`),
        createBooking: (input: BookingInput) => request<Booking>("POST", `${b}/bookings`, input),
        updateBooking: (id: string, input: Partial<Omit<BookingInput, "artistId" | "eventId">>) =>
          request<Booking>("PATCH", `${b}/bookings/${e(id)}`, input),
        deleteBooking: (id: string) => request<{ ok: true }>("DELETE", `${b}/bookings/${e(id)}`),

        /** Sends a contract file straight to storage, then confirms it. */
        uploadContract: async (bookingId: string, file: Blob & { name: string }) => {
          const up = await request<ContractUpload>("POST", `${b}/bookings/${e(bookingId)}/files`, {
            name: file.name,
            size: file.size,
          });
          const res = await f(up.url, { method: "PUT", headers: up.headers, body: file });
          if (!res.ok) throw new ApiError(res.status, "The file could not be stored. Please try again.");
          return request<ContractFile>("POST", `${b}/files/${e(up.id)}/complete`);
        },
        contractLink: (fileId: string) => request<{ url: string }>("GET", `${b}/files/${e(fileId)}/link`),
        deleteContract: (fileId: string) => request<{ ok: true }>("DELETE", `${b}/files/${e(fileId)}`),
      };
    },

    /** The books for one workspace (needs the FINANCE module and MANAGER role). */
    finance: (workspaceId: string) => {
      const b = `/workspaces/${e(workspaceId)}/finance`;
      return {
        overview: (range: { from?: string; to?: string } = {}) =>
          request<FinanceOverview>("GET", `${b}/overview${q(range)}`),
        event: (eventId: string) => request<EventFinance>("GET", `${b}/events/${e(eventId)}`),
        budget: (eventId: string) => request<BudgetLine[]>("GET", `${b}/events/${e(eventId)}/budget`),
        setBudget: (eventId: string, lines: BudgetLine[]) =>
          request<BudgetLine[]>("PUT", `${b}/events/${e(eventId)}/budget`, { lines }),

        entries: (filter: { eventId?: string; kind?: EntryKind; from?: string; to?: string; unpaid?: boolean } = {}) =>
          request<FinanceEntry[]>(
            "GET",
            `${b}/entries${q({ ...filter, unpaid: filter.unpaid ? "true" : undefined })}`,
          ),
        createEntry: (input: FinanceEntryInput) => request<FinanceEntry>("POST", `${b}/entries`, input),
        updateEntry: (id: string, input: Partial<FinanceEntryInput>) =>
          request<FinanceEntry>("PATCH", `${b}/entries/${e(id)}`, input),
        deleteEntry: (id: string) => request<{ ok: true }>("DELETE", `${b}/entries/${e(id)}`),
      };
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
