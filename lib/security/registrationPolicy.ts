/**
 * Public (self-service) registration role policy.
 *
 * SECURITY (C2 — privilege escalation):
 * Public registration input must NEVER be trusted for role assignment. The only
 * role a public caller may receive is the default student role. Elevated roles
 * (MENTOR, FACULTY, HOD, PLACEMENT_CELL, ADMIN, SUPER_ADMIN) may only be
 * granted through a separately authorised administrative workflow — never from
 * client-supplied registration input.
 *
 * This module is pure (no database, no env) so the decision can be unit-tested
 * deterministically.
 */

export const PUBLIC_REGISTRATION_DEFAULT_ROLE = 'STUDENT' as const;

/** Roles that may never be self-assigned through public registration. */
export const PRIVILEGED_ROLES = [
  'MENTOR',
  'FACULTY',
  'HOD',
  'PLACEMENT_CELL',
  'ADMIN',
  'SUPER_ADMIN',
] as const;

export type PublicRegistrationRole = typeof PUBLIC_REGISTRATION_DEFAULT_ROLE;

export type RoleResolution =
  | { ok: true; role: PublicRegistrationRole }
  | { ok: false; requestedRole: string; error: string };

function normalizeRole(role: unknown): string {
  return typeof role === 'string' ? role.trim().toUpperCase() : '';
}

/** True when the (already normalised) value is an elevated / privileged role. */
export function isPrivilegedRole(role: unknown): boolean {
  const normalized = normalizeRole(role);
  return (PRIVILEGED_ROLES as readonly string[]).includes(normalized);
}

/**
 * Resolve the role to assign for a public registration request.
 *
 * - omitted / empty / `STUDENT` → the default student role
 * - anything else (privileged or unknown) → rejected
 */
export function resolvePublicRegistrationRole(role: unknown): RoleResolution {
  const normalized = normalizeRole(role);

  if (normalized === '' || normalized === PUBLIC_REGISTRATION_DEFAULT_ROLE) {
    return { ok: true, role: PUBLIC_REGISTRATION_DEFAULT_ROLE };
  }

  return {
    ok: false,
    requestedRole: normalized,
    error:
      `Role '${normalized}' cannot be self-assigned. Public registration only ` +
      `creates ${PUBLIC_REGISTRATION_DEFAULT_ROLE} accounts; privileged roles ` +
      `must be granted through an authorised administrative workflow.`,
  };
}
