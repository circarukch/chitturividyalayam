/** What a student fills in at sign-up so an admin can decide on it. */
export type StudentDetails = {
  student_name: string | null;
  parent_name: string | null;
  parent_mobile: string | null;
  parent_email: string | null;
  school_name: string | null;
  school_id_path: string | null;
  school_id_name: string | null;
  details_updated_at: string | null;
};

export const DETAIL_COLUMNS =
  "student_name, parent_name, parent_mobile, parent_email, school_name, school_id_path, school_id_name, details_updated_at";

export const TEXT_FIELDS = [
  { name: "student_name", label: "Student name", max: 100, autoComplete: "name" },
  { name: "parent_name", label: "Parent name", max: 100, autoComplete: "off" },
  { name: "parent_mobile", label: "Parent mobile number", max: 20, autoComplete: "tel" },
  { name: "parent_email", label: "Parent email", max: 254, autoComplete: "off" },
  { name: "school_name", label: "Current school name", max: 150, autoComplete: "organization" },
] as const;

export type TextField = (typeof TEXT_FIELDS)[number]["name"];
export type DetailsInput = Record<TextField, string>;

export const ID_MAX_BYTES = 10 * 1024 * 1024;
export const ID_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
export const ID_ACCEPT = ".jpg,.jpeg,.png,.webp,.heic,.heif,.pdf,image/*,application/pdf";

export const hasDetails = (d: Partial<StudentDetails>) => Boolean(d.student_name && d.school_id_path);
export const isPdf = (name?: string | null) => Boolean(name?.toLowerCase().endsWith(".pdf"));

/** Indian mobiles are kept as 10 digits; other countries need a leading +. Returns null when it doesn't look right. */
export function normalizeMobile(raw: string): string | null {
  const s = raw.replace(/[\s\-().]/g, "");
  const india = s.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (india) return india[1];
  if (/^\+\d{8,15}$/.test(s)) return s;
  return null;
}

/** Tidies and checks the text details. Returns the clean values or a message for the student. */
export function checkDetails(form: FormData | Record<string, unknown>): { values: DetailsInput } | { error: string } {
  const get = (k: string) =>
    String((form instanceof FormData ? form.get(k) : form[k]) ?? "").replace(/\s+/g, " ").trim();
  const values = Object.fromEntries(TEXT_FIELDS.map((f) => [f.name, get(f.name).slice(0, f.max)])) as DetailsInput;
  for (const f of TEXT_FIELDS) {
    if (f.name !== "parent_mobile" && f.name !== "parent_email" && values[f.name].length < 2) return { error: `Please enter the ${f.label.toLowerCase()}.` };
  }
  const mobile = normalizeMobile(values.parent_mobile);
  if (!mobile) return { error: "Please enter the parent's 10-digit mobile number (add + and the country code if outside India)." };
  values.parent_mobile = mobile;
  const email = normalizeEmail(values.parent_email);
  if (!email) return { error: "Please enter the parent's email address. We send them the consent link there." };
  values.parent_email = email;
  return { values };
}

/** Lower-case and trimmed, or null when it doesn't look like an email address. */
export function normalizeEmail(raw: string): string | null {
  const s = raw.replace(/\s+/g, "").toLowerCase();
  return s.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? s : null;
}

/** Shows 9876543210 as 98765 43210. */
export const formatMobile = (m?: string | null) => (m && /^\d{10}$/.test(m) ? `${m.slice(0, 5)} ${m.slice(5)}` : m ?? "");
