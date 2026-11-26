import { connection, NextResponse, type NextRequest } from "next/server";
import { isConfigError, requireAdmin } from "@/lib/api/admin";
import { createClient } from "@/lib/supabase/server";

type Barangay = {
  id: string;
  name: string;
  city: string | null;
  is_active: boolean;
};

export async function POST(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as {
      name?: unknown;
      city?: unknown;
    };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: "Enter a barangay name between 2 and 120 characters." },
        { status: 400 },
      );
    }
    if (city.length > 120) {
      return NextResponse.json(
        { error: "City must be 120 characters or fewer." },
        { status: 400 },
      );
    }

    // Use the verified admin's session rather than the service-role client.
    // RLS already grants admins full barangay access, so this works even when
    // the optional service_role table grants have not been applied.
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("barangays")
      .insert({ name, city: city || null, is_active: true })
      .select("id, name, city, is_active")
      .single();

    if (error) {
      if (/duplicate|unique|already exists/i.test(error.message)) {
        return NextResponse.json(
          { error: "A barangay with that name already exists." },
          { status: 409 },
        );
      }
      console.error("Could not add barangay:", error.message);
      return NextResponse.json(
        {
          error: /permission denied|row-level security|does not exist/i.test(
            error.message,
          )
            ? "Barangay access is not configured in Supabase. Apply the CivicLink migrations and try again."
            : "Could not add the barangay.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        barangay: data as Barangay,
        message: `${data.name} is now available for official assignments.`,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    console.error("Unexpected barangay creation error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not add the barangay.",
      },
      { status: 500 },
    );
  }
}
