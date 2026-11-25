import type { Role } from "@/lib/appState";

/** Subjek pengecekan izin: cukup role + status tautan parent. */
export interface Actor {
  role: Role;
  parentWebId?: string | null;
}

export type Action =
  | "view"
  | "like"
  | "comment"
  | "follow"
  | "chat"
  | "upload"
  | "family"
  | "profile"
  | "requestParent"
  | "requestLink"
  | "manageChildren"
  | "monitorChildren"
  | "moderate";

const isLinkedChild = (a: Actor) => a.role === "Child" && !!a.parentWebId;
/** Boleh berinteraksi sosial: Parent, atau Child yang sudah punya parent. */
const interactive = (a: Actor) => a.role === "Parent" || isLinkedChild(a);

const rules: Record<Action, (a: Actor) => boolean> = {
  view: () => true,
  like: interactive,
  comment: interactive,
  follow: interactive,
  chat: interactive,
  upload: (a) => a.role === "Parent" || a.role === "Admin",
  family: (a) => a.role === "Parent" || a.role === "Child",
  profile: interactive,
  requestParent: (a) => a.role === "Child",
  requestLink: (a) => a.role === "Child" && !a.parentWebId,
  manageChildren: (a) => a.role === "Parent",
  monitorChildren: (a) => a.role === "Parent",
  moderate: (a) => a.role === "Admin",
};

export function can(actor: Actor | null | undefined, action: Action): boolean {
  return !!actor && rules[action](actor);
}

export class PermissionError extends Error {
  readonly action: Action;
  constructor(action: Action) {
    super(`Tidak diizinkan: ${action}`);
    this.name = "PermissionError";
    this.action = action;
  }
}

export function assertCan(actor: Actor | null | undefined, action: Action): void {
  if (!can(actor, action)) throw new PermissionError(action);
}