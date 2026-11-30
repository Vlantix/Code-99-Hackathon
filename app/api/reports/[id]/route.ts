import { connection, NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  STATUS_LABELS,
  getReportDetail,
} from "@/lib/reports";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";

type UpdateBody = {
  status?: unknown;
  priority?: unknown;
  category?: unknown;
  note?: unknown;
  unmerge?: unknown;
};

function isStatus(value: unknown): value is ComplaintStatus {
  return (
    typeof value === "string" &&
    (COMPLAINT_STATUSES as string[]).includes(value)
  );
}

function isPriority(value: unknown): value is ComplaintPriority {
  return (
    typeof value === "string" &&
    (COMPLAINT_PRIORITIES as string[]).includes(value)
  );
}

function isCategory(value: unknown): value is ComplaintCategory {
  return (
    typeof value === "string" &&
    (COMPLAINT_CATEGORIES as string[]).includes(value)
  );
}

/** Detail payload (evidence links + update timeline) for the triage pane. */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Sign in to view this report." }, { status: 401 });
  }

  const detail = await getReportDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "That report does not exist." }, { status: 404 });
  }

  return NextResponse.json({ report: detail });
}

/**
 * Triage a report. Officials can only touch reports in their own barangay and
 * administrators cover the whole city; row-level security enforces the same
 * boundary underneath this check.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();

  const { id } = await context.params;

  try {
    const origin = request.headers.get("origin");
    const expectedOrigin =
      process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
    if (origin && origin !== expectedOrigin && origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to update this report." },
        { status: 401 },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, barangay_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Your account profile could not be verified." },
        { status: 403 },
      );
    }

    if (profile.role !== "admin" && profile.role !== "barangay_official") {
      return NextResponse.json(
        { error: "Only barangay officials and administrators can update reports." },
        { status: 403 },
      );
    }

    const { data: report, error: reportError } = await supabase
      .from("complaints")
      .select("id, barangay_id, status, priority, category")
      .eq("id", id)
      .maybeSingle();

    if (reportError) {
      console.error("Could not load report for update:", reportError.message);
      return NextResponse.json(
        { error: "Could not load that report." },
        { status: 500 },
      );
    }
    if (!report) {
      return NextResponse.json({ error: "That report does not exist." }, { status: 404 });
    }

    const inScope =
      profile.role === "admin" ||
      (profile.barangay_id !== null &&
        report.barangay_id !== null &&
        report.barangay_id === profile.barangay_id);

    if (!inScope) {
      return NextResponse.json(
        { error: "This report belongs to another barangay." },
        { status: 403 },
      );
    }

    let body: UpdateBody;
    try {
      body = (await request.json()) as UpdateBody;
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    // Split a duplicate back out of its master ticket.
    if (body.unmerge === true) {
      const { error: unmergeError } = await supabase
        .from("complaints")
        .update({ duplicate_of: null })
        .eq("id", id);

      if (unmergeError) {
        console.error("Could not unmerge report:", unmergeError.message);
        return NextResponse.json(
          { error: "Could not unmerge that report." },
          { status: 500 },
        );
      }

      return NextResponse.json({ report: { id, duplicateOf: null } });
    }

    const nextStatus = isStatus(body.status) ? body.status : undefined;
    const nextPriority = isPriority(body.priority) ? body.priority : undefined;
    const nextCategory = isCategory(body.category) ? body.category : undefined;
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (body.status !== undefined && !nextStatus) {
      return NextResponse.json({ error: "Unknown status." }, { status: 400 });
    }
    if (body.priority !== undefined && !nextPriority) {
      return NextResponse.json({ error: "Unknown priority." }, { status: 400 });
    }
    if (body.category !== undefined && !nextCategory) {
      return NextResponse.json({ error: "Unknown category." }, { status: 400 });
    }
    if (note.length > 2000) {
      return NextResponse.json(
        { error: "Keep the update under 2000 characters." },
        { status: 400 },
      );
    }

    const statusChanged = nextStatus !== undefined && nextStatus !== report.status;
    if (!nextStatus && !nextPriority && !nextCategory && note.length === 0) {
      return NextResponse.json(
        { error: "Change a field or add an update before saving." },
        { status: 400 },
      );
    }

    const update: {
      status?: ComplaintStatus;
      priority?: ComplaintPriority;
      category?: ComplaintCategory;
      resolved_at?: string | null;
    } = {};

    if (nextStatus) update.status = nextStatus;
    if (nextPriority) update.priority = nextPriority;
    if (nextCategory) update.category = nextCategory;
    if (nextStatus === "resolved" && report.status !== "resolved") {
      update.resolved_at = new Date().toISOString();
    } else if (nextStatus && nextStatus !== "resolved" && nextStatus !== "closed") {
      update.resolved_at = null;
    }

    if (Object.keys(update).length > 0) {
      const { error: updateError } = await supabase
        .from("complaints")
        .update(update)
        .eq("id", id);

      if (updateError) {
        console.error("Could not update report:", updateError.message);
        return NextResponse.json(
          { error: "Could not save those changes." },
          { status: 500 },
        );
      }
    }

    const timelineMessage =
      note ||
      (statusChanged
        ? `Status changed to ${STATUS_LABELS[nextStatus as ComplaintStatus]}.`
        : "");

    if (timelineMessage) {
      const { error: timelineError } = await supabase
        .from("complaint_updates")
        .insert({
          complaint_id: id,
          author_id: user.id,
          message: timelineMessage,
          status: nextStatus ?? report.status,
          is_public: true,
        });

      if (timelineError) {
        console.error("Could not record report update:", timelineError.message);
      }
    }

    return NextResponse.json({
      report: {
        id,
        status: nextStatus ?? report.status,
        priority: nextPriority ?? report.priority,
        category: nextCategory ?? report.category,
      },
    });
  } catch (error) {
    console.error("Unexpected report update error:", error);
    return NextResponse.json(
      { error: "Could not update this report." },
      { status: 500 },
    );
  }
}
