import { randomBytes } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isConfigError, requireAdmin } from "@/lib/api/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/database.types";

type StaffMember = {
  id: string;
  email: string | null;
  full_name: string;
  role: Extract<UserRole, "admin" | "barangay_official">;
  barangay_id: string | null;
  barangay_name: string | null;
  created_at: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Generate a strong one-time password. The prefix guarantees an uppercase
 * letter, lowercase letter, digit and symbol regardless of the random part.
 */
function generateTemporaryPassword() {
  return `Civic1!${randomBytes(18).toString("base64url")}`;
}

function safeError(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}

function barangayLabel(barangay: { name: string; city: string | null }) {
  return barangay.city ? `${barangay.name}, ${barangay.city}` : barangay.name;
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const admin = createAdminClient();
    // Database reads use the verified admin's session so RLS authorizes them;
    // only Auth admin operations need the service-role client.
    const supabase = await createClient();
    const [usersResult, profilesResult, barangaysResult] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
      supabase
        .from("profiles")
        .select("id, full_name, role, barangay_id, created_at")
        .in("role", ["admin", "barangay_official"])
        .order("full_name"),
      supabase.from("barangays").select("id, name, city"),
    ]);

    if (usersResult.error || profilesResult.error || barangaysResult.error) {
      console.error(
        "Could not load staff accounts:",
        usersResult.error ?? profilesResult.error ?? barangaysResult.error,
      );
      return NextResponse.json(
        { error: "Could not load staff accounts." },
        { status: 500 },
      );
    }

    const emails = new Map(
      usersResult.data.users.map((user) => [user.id, user.email ?? null]),
    );
    const barangays = new Map(
      (barangaysResult.data ?? []).map((barangay) => [
        barangay.id,
        barangayLabel(barangay),
      ]),
    );

    const staff: StaffMember[] = (profilesResult.data ?? []).map((profile) => ({
      id: profile.id,
      email: emails.get(profile.id) ?? null,
      full_name: profile.full_name,
      role: profile.role as StaffMember["role"],
      barangay_id: profile.barangay_id,
      barangay_name: profile.barangay_id
        ? barangays.get(profile.barangay_id) ?? null
        : null,
      created_at: profile.created_at,
    }));

    return NextResponse.json({ staff });
  } catch (error) {
    console.error("Unexpected staff lookup error:", error);
    return NextResponse.json(
      { error: "Could not load staff accounts." },
      { status: 500 },
    );
  }
}

/**
 * Create a Barangay Official without sending email. The server generates a
 * temporary password that the administrator hands to the official in person;
 * a metadata flag forces a password change on their first protected page.
 */
export async function POST(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as {
      email?: unknown;
      fullName?: unknown;
      barangayId?: unknown;
    };
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const barangayId =
      typeof body.barangayId === "string" ? body.barangayId.trim() : "";

    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    }
    if (fullName.length < 2 || fullName.length > 100) {
      return NextResponse.json(
        { error: "Enter a full name between 2 and 100 characters." },
        { status: 400 },
      );
    }
    if (!barangayId) {
      return NextResponse.json(
        { error: "Select the barangay this official will manage." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const supabase = await createClient();
    const { data: barangay, error: barangayError } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("id", barangayId)
      .eq("is_active", true)
      .maybeSingle();

    if (barangayError || !barangay) {
      return NextResponse.json(
        { error: "Choose an active barangay from the list." },
        { status: 400 },
      );
    }

    const label = barangayLabel(barangay);
    const temporaryPassword = generateTemporaryPassword();
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          barangay: label,
          must_change_password: true,
        },
      });

    if (createError || !created.user) {
      if (
        /already registered|already exists|already a user/i.test(
          createError?.message ?? "",
        )
      ) {
        return NextResponse.json(
          {
            error:
              "An account with this email already exists. Use a different email or promote the existing resident in Supabase.",
          },
          { status: 409 },
        );
      }
      console.error("Could not create barangay official:", createError);
      return NextResponse.json(
        {
          error:
            "Could not create the account. Check that the email is valid and that server credentials are configured.",
        },
        { status: 500 },
      );
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        role: "barangay_official",
        barangay_id: barangay.id,
        barangay: label,
        department_id: null,
        department_name: null,
      })
      .eq("id", created.user.id);

    if (profileError) {
      // Do not leave an orphaned unprivileged auth account behind.
      await admin.auth.admin.deleteUser(created.user.id);
      console.error("Could not assign official role:", profileError);
      return NextResponse.json(
        { error: "Could not assign the official role. No account was created." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        staff: {
          id: created.user.id,
          email,
          full_name: fullName,
          role: "barangay_official",
          barangay_id: barangay.id,
          barangay_name: label,
          created_at: created.user.created_at ?? new Date().toISOString(),
        } satisfies StaffMember,
        message: `Account created for ${email}. Give the temporary password below to the official in person.`,
        temporaryPassword,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = safeError(error);
    console.error("Unexpected staff creation error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not create the staff account.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as {
      userId?: unknown;
      role?: unknown;
      barangayId?: unknown;
      resetPassword?: unknown;
    };
    const userId = typeof body.userId === "string" ? body.userId : "";
    const role = body.role === "citizen" || body.role === "barangay_official"
      ? body.role
      : null;
    const barangayId =
      typeof body.barangayId === "string" ? body.barangayId.trim() : "";
    const resetPassword = body.resetPassword === true;

    if (!userId) {
      return NextResponse.json({ error: "Missing account id." }, { status: 400 });
    }
    if (userId === authorized.userId) {
      return NextResponse.json(
        { error: "You cannot change your own administrator account here." },
        { status: 403 },
      );
    }

    const admin = createAdminClient();
    const supabase = await createClient();
    const { data: target, error: targetError } = await supabase
      .from("profiles")
      .select("id, role, barangay_id")
      .eq("id", userId)
      .maybeSingle();

    if (targetError || !target) {
      return NextResponse.json(
        { error: "That account does not exist." },
        { status: 404 },
      );
    }
    if (target.role === "admin") {
      return NextResponse.json(
        { error: "Administrator accounts are managed outside this panel." },
        { status: 403 },
      );
    }

    if (resetPassword) {
      const { data: authUser, error: userError } =
        await admin.auth.admin.getUserById(userId);
      if (userError || !authUser.user) {
        return NextResponse.json(
          { error: "That account does not exist." },
          { status: 404 },
        );
      }

      const temporaryPassword = generateTemporaryPassword();
      const { error: passwordError } = await admin.auth.admin.updateUserById(
        userId,
        {
          password: temporaryPassword,
          user_metadata: {
            ...authUser.user.user_metadata,
            must_change_password: true,
          },
        },
      );

      if (passwordError) {
        console.error("Could not reset staff password:", passwordError);
        return NextResponse.json(
          { error: "Could not generate a new temporary password." },
          { status: 500 },
        );
      }

      return NextResponse.json({
        message: `New temporary password generated for ${authUser.user.email ?? "this account"}.`,
        temporaryPassword,
      });
    }

    const nextRole = role ?? target.role;
    const resolvedBarangayId = barangayId || target.barangay_id;
    if (nextRole === "barangay_official" && !resolvedBarangayId) {
      return NextResponse.json(
        { error: "Barangay officials must have an assigned barangay." },
        { status: 400 },
      );
    }

    const update: {
      role?: UserRole;
      barangay_id?: string | null;
      barangay?: string | null;
      department_id?: null;
      department_name?: null;
    } = {};
    if (role) update.role = role;
    if (barangayId) {
      const { data: barangay, error: barangayError } = await supabase
        .from("barangays")
        .select("id, name, city")
        .eq("id", barangayId)
        .eq("is_active", true)
        .maybeSingle();
      if (barangayError || !barangay) {
        return NextResponse.json(
          { error: "Choose an active barangay from the list." },
          { status: 400 },
        );
      }
      update.barangay_id = barangay.id;
      update.barangay = barangayLabel(barangay);
    }
    if (role === "citizen") {
      update.barangay_id = null;
      update.barangay = null;
      update.department_id = null;
      update.department_name = null;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", userId);

    if (updateError) {
      console.error("Could not update staff account:", updateError);
      return NextResponse.json(
        { error: "Could not update the account." },
        { status: 500 },
      );
    }

    return NextResponse.json({ message: "Account updated." });
  } catch (error) {
    const message = safeError(error);
    console.error("Unexpected staff update error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not update the account.",
      },
      { status: 500 },
    );
  }
}
