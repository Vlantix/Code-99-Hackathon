import { randomBytes } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { isConfigError, requireAdmin } from "@/lib/api/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Import ceiling: one CSV keeps the batch reviewable in a single pass. */
const MAX_ROWS = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RowResult = {
  email: string;
  name: string;
  status: "created" | "failed";
  error?: string;
  temporaryPassword?: string;
};

function generateTemporaryPassword() {
  return `Civic1!${randomBytes(18).toString("base64url")}`;
}

function safeError(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}

/** Accept the spellings an administrator is likely to type in a spreadsheet. */
function normalizeRole(value: string): "admin" | "barangay_official" | null {
  const role = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (role === "admin" || role === "administrator") return "admin";
  if (
    role === "barangay_official" ||
    role === "official" ||
    role === "barangay_officer" ||
    role === "staff"
  ) {
    return "barangay_official";
  }
  return null;
}

function normalizeDepartment(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^(barangay|baranggay|brgy\.?|bgy\.?)\s+/i, "")
    .replace(/\s+/g, " ");
}

function barangayLabel(barangay: { name: string; city: string | null }) {
  return barangay.city ? `${barangay.name}, ${barangay.city}` : barangay.name;
}

export async function POST(request: NextRequest) {
  await connection();

  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Cross-site request refused." },
      { status: 403 },
    );
  }

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as { rows?: unknown };
    if (!Array.isArray(body.rows) || body.rows.length === 0) {
      return NextResponse.json(
        { error: "The CSV file had no account rows." },
        { status: 400 },
      );
    }
    if (body.rows.length > MAX_ROWS) {
      return NextResponse.json(
        { error: `Import at most ${MAX_ROWS} accounts at a time.` },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const supabase = await createClient();
    const { data: barangayRows, error: barangayError } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("is_active", true);

    if (barangayError) {
      console.error("Could not load barangays for import:", barangayError);
      return NextResponse.json(
        { error: "Could not load the barangay directory." },
        { status: 500 },
      );
    }

    const barangays = barangayRows ?? [];
    const seen = new Set<string>();
    const results: RowResult[] = [];

    // Sequential on purpose: one bad row must not abort the rest, and the
    // administrator needs a per-row reason for every failure.
    for (const raw of body.rows) {
      const row = (raw ?? {}) as Record<string, unknown>;
      const name = typeof row.name === "string" ? row.name.trim() : "";
      const email =
        typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
      const roleValue = typeof row.role === "string" ? row.role : "";
      const department =
        typeof row.department === "string" ? row.department.trim() : "";
      const role = normalizeRole(roleValue);

      const fail = (error: string) => {
        results.push({ email: email || "(missing email)", name, status: "failed", error });
      };

      if (name.length < 2 || name.length > 100) {
        fail("Enter a full name between 2 and 100 characters.");
        continue;
      }
      if (!EMAIL_PATTERN.test(email)) {
        fail("Enter a valid email address.");
        continue;
      }
      if (seen.has(email)) {
        fail("This email appears twice in the file.");
        continue;
      }
      seen.add(email);
      if (!role) {
        fail("Role must be barangay_official or admin.");
        continue;
      }

      const barangay =
        role === "barangay_official"
          ? barangays.find(
              (option) =>
                normalizeDepartment(option.name) === normalizeDepartment(department),
            )
          : undefined;

      if (role === "barangay_official" && !barangay) {
        fail(
          department
            ? `"${department}" is not an active barangay. Add it first or fix the spelling.`
            : "Barangay officials need a department (barangay) value.",
        );
        continue;
      }

      const temporaryPassword = generateTemporaryPassword();
      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email,
          password: temporaryPassword,
          email_confirm: true,
          user_metadata: {
            full_name: name,
            barangay: barangay ? barangayLabel(barangay) : department || null,
            must_change_password: true,
          },
        });

      if (createError || !created.user) {
        results.push({
          email,
          name,
          status: "failed",
          error: /already registered|already exists|already a user/i.test(
            createError?.message ?? "",
          )
            ? "An account with this email already exists."
            : "Could not create the account.",
        });
        continue;
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          role,
          barangay_id: barangay?.id ?? null,
          barangay: barangay ? barangayLabel(barangay) : null,
          department_id: null,
          department_name: department || null,
        })
        .eq("id", created.user.id);

      if (profileError) {
        // Never leave an account behind with the wrong role.
        await admin.auth.admin.deleteUser(created.user.id);
        console.error("Could not assign imported role:", profileError);
        results.push({
          email,
          name,
          status: "failed",
          error: "Could not assign the role. No account was created.",
        });
        continue;
      }

      results.push({
        email,
        name,
        status: "created",
        temporaryPassword,
      });
    }

    const created = results.filter((row) => row.status === "created").length;

    return NextResponse.json(
      {
        results,
        created,
        failed: results.length - created,
        message: `${created} account${created === 1 ? "" : "s"} created${
          results.length - created > 0
            ? `, ${results.length - created} skipped`
            : ""
        }.`,
      },
      { status: created > 0 ? 201 : 400 },
    );
  } catch (error) {
    const message = safeError(error);
    console.error("Unexpected staff import error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not import the staff accounts.",
      },
      { status: 500 },
    );
  }
}
