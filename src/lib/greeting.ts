/**
 * "Hi Gagana": every dashboard greets the person by the name they gave
 * (a student's name at sign-up, a staff member's full name on Staff & Roles).
 * The name is shown as typed, so surname-first names stay right.
 */
export function greeting(name: string | null | undefined) {
  const n = name?.trim().replace(/\s+/g, " ");
  return n ? `Hi ${n}` : "Hi there";
}
