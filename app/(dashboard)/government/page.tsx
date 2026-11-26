"use client";

import React, { Suspense, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldAlert,
  UserCheck,
  Clock,
  Activity,
  CheckCircle,
  Search,
  Filter,
  ArrowUpDown,
  Building,
  CheckSquare,
  AlertTriangle,
  Zap,
  Waves,
  Construction,
  Droplets,
  Trash2,
  HelpCircle,
  ChevronRight,
  Sparkles,
  BarChart3,
  ListFilter,
  Check,
  UserPlus,
  Copy,
  KeyRound,
  RotateCcw,
} from "lucide-react";

import {
  Complaint,
  ComplaintCategory,
  PriorityLevel,
  ComplaintStatus,
} from "@/lib/types";
import type { UserRole } from "@/lib/types";
import { mockComplaints } from "@/lib/mock-data";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { PriorityBadge } from "@/components/priority-badge";
import { StatusBadge } from "@/components/status-badge";
import { CategoryIcon } from "@/components/category-icon";
import { StatsCard } from "@/components/stats-card";
import { cn } from "@/lib/utils";

type StaffMember = {
  id: string;
  email: string | null;
  full_name: string;
  role: "admin" | "barangay_official";
  barangay_id: string | null;
  barangay_name: string | null;
  created_at: string;
};

type StaffBarangay = { id: string; name: string; city: string | null };

type StaffDraft = {
  role: StaffMember["role"] | "citizen";
  barangayId: string;
};

const priorityWeight: Record<PriorityLevel, number> = {
  critical: 4,
  high: 3,
  normal: 2,
  low: 1,
};

const categoryLabels: Record<string, string> = {
  electricity: "Electricity",
  flooding: "Flooding",
  road_damage: "Road Damage",
  water_supply: "Water Supply",
  waste_management: "Waste Management",
  public_safety: "Public Safety",
  illegal_logging: "Illegal Logging",
  noise_complaint: "Noise Complaint",
  infrastructure: "Infrastructure",
  other: "Other",
};

function GovernmentDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [complaints, setComplaints] = useState<Complaint[]>(mockComplaints);
  const [role, setRole] = useState<UserRole | null>(null);
  const [assignedBarangay, setAssignedBarangay] = useState<string | null>(null);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [manualTab, setManualTab] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Multi-select state for Tab "manage"
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<string>("");
  const [bulkDepartment, setBulkDepartment] = useState<string>("");
  const [bulkSuccessMessage, setBulkSuccessMessage] = useState<string | null>(
    null
  );

  // Admin-only staff management state.
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [staffBarangays, setStaffBarangays] = useState<StaffBarangay[]>([]);
  const [staffDrafts, setStaffDrafts] = useState<Record<string, StaffDraft>>({});
  const [staffReloadKey, setStaffReloadKey] = useState(0);
  const staffLoading = staff === null;
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffNotice, setStaffNotice] = useState<string | null>(null);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [resettingPasswordFor, setResettingPasswordFor] = useState<string | null>(
    null,
  );
  const [temporaryCredentials, setTemporaryCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [newStaff, setNewStaff] = useState({
    fullName: "",
    email: "",
    barangayId: "",
  });
  const [newBarangay, setNewBarangay] = useState({ name: "", city: "" });
  const [creatingBarangay, setCreatingBarangay] = useState(false);

  // Derive the visible tab during render rather than syncing it in an effect.
  const requestedTab = searchParams.get("tab");
  const urlTab =
    requestedTab === "analytics" ||
    requestedTab === "staff" ||
    requestedTab === "manage"
      ? requestedTab
      : "queue";
  const activeTab = manualTab ?? (role === "admin" ? urlTab : "queue");

  useEffect(() => {
    let active = true;

    const loadStaffScope = async () => {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) return;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, barangay_id")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      let barangayName: string | null = null;
      if (profile.barangay_id) {
        const { data: barangay, error: barangayError } = await supabase
          .from("barangays")
          .select("name, city")
          .eq("id", profile.barangay_id)
          .single();

        if (barangayError) throw barangayError;
        barangayName = barangay.city
          ? `${barangay.name}, ${barangay.city}`
          : barangay.name;
      }

      if (active) {
        setRole(profile.role);
        setAssignedBarangay(barangayName);
      }
    };

    void loadStaffScope().catch((error: unknown) => {
      console.error("Could not load government dashboard access:", error);
      if (active) {
        setScopeError("Could not load your role and barangay assignment. Refresh the page or contact an administrator.");
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (role !== "admin") return;
    let active = true;

    const loadStaff = async () => {
      try {
        const [staffResponse, barangayResponse] = await Promise.all([
          fetch("/api/admin/staff", { cache: "no-store" }),
          fetch("/api/barangays", { cache: "no-store" }),
        ]);
        const staffJson = await staffResponse.json();
        const barangayJson = await barangayResponse.json();
        if (!active) return;
        setStaffError(null);
        if (!staffResponse.ok) {
          throw new Error(staffJson.error ?? "Could not load staff accounts.");
        }
        if (!barangayResponse.ok) {
          throw new Error(barangayJson.error ?? "Could not load barangays.");
        }
        setStaff(staffJson.staff ?? []);
        setStaffBarangays(barangayJson.barangays ?? []);
        setStaffDrafts({});
      } catch (error) {
        if (!active) return;
        setStaff([]);
        setStaffError(
          error instanceof Error ? error.message : "Could not load staff accounts.",
        );
      }
    };

    void loadStaff();

    return () => {
      active = false;
    };
  }, [role, staffReloadKey]);

  const scopedComplaints = useMemo(() => {
    if (role === "admin") return complaints;
    if (role !== "barangay_official" || !assignedBarangay) return [];

    const normalizeBarangay = (name: string) =>
      name
        .toLowerCase()
        .split(",")
        .map((part) =>
          part
            .trim()
            .replace(/^(barangay|brgy\.?)\s*/, ""),
        )
        .join(",");
    const assignedName = normalizeBarangay(assignedBarangay);

    return complaints.filter(
      (complaint) =>
        complaint.location.barangay &&
        normalizeBarangay(complaint.location.barangay) === assignedName,
    );
  }, [complaints, role, assignedBarangay]);

  // Sorting for Queue: critical first
  const sortedComplaints = useMemo(() => {
    return [...scopedComplaints].sort((a, b) => {
      const pDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
      if (pDiff !== 0) return pDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [scopedComplaints]);

  // Filtered complaints for Queue view
  const filteredQueueComplaints = useMemo(() => {
    return sortedComplaints.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.address.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        categoryFilter === "all" || item.category === categoryFilter;
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [sortedComplaints, searchQuery, categoryFilter, statusFilter]);

  // Bulk actions handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(scopedComplaints.map((c) => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleApplyBulk = () => {
    if (selectedIds.length === 0) return;
    if (!bulkStatus && !bulkDepartment) return;

    setComplaints((prev) =>
      prev.map((c) => {
        if (!selectedIds.includes(c.id)) return c;
        return {
          ...c,
          status: (bulkStatus as ComplaintStatus) || c.status,
          assignedDepartment: bulkDepartment || c.assignedDepartment,
          updatedAt: new Date().toISOString(),
        };
      })
    );

    const count = selectedIds.length;
    setBulkSuccessMessage(
      `Successfully updated ${count} complaint${count > 1 ? "s" : ""}: ${
        bulkStatus ? `Status -> ${bulkStatus.replace(/_/g, " ")}` : ""
      } ${
        bulkDepartment ? `| Department -> ${bulkDepartment}` : ""
      }`
    );
    setSelectedIds([]);
    setBulkStatus("");
    setBulkDepartment("");

    setTimeout(() => {
      setBulkSuccessMessage(null);
    }, 4500);
  };

  const handleCreateBarangay = async (event: React.FormEvent) => {
    event.preventDefault();
    setStaffError(null);
    setStaffNotice(null);
    setCreatingBarangay(true);
    try {
      const response = await fetch("/api/admin/barangays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newBarangay),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Could not add the barangay.");
      }
      setNewBarangay({ name: "", city: "" });
      setStaffNotice(json.message ?? "Barangay added.");
      setStaffReloadKey((key) => key + 1);
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Could not add the barangay.",
      );
    } finally {
      setCreatingBarangay(false);
    }
  };

  const handleCreateStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    setStaffError(null);
    setStaffNotice(null);
    setTemporaryCredentials(null);
    setCreatingStaff(true);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newStaff),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Could not create the account.");
      }
      setNewStaff({ fullName: "", email: "", barangayId: "" });
      setStaffNotice(json.message ?? "Account created.");
      if (json.temporaryPassword) {
        setTemporaryCredentials({
          email: newStaff.email.trim().toLowerCase(),
          password: json.temporaryPassword,
        });
      }
      setStaffReloadKey((key) => key + 1);
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Could not create the account.",
      );
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleResetStaffPassword = async (member: StaffMember) => {
    setStaffError(null);
    setStaffNotice(null);
    setTemporaryCredentials(null);
    setResettingPasswordFor(member.id);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: member.id, resetPassword: true }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Could not reset the password.");
      }
      setStaffNotice(json.message ?? "Temporary password generated.");
      if (json.temporaryPassword) {
        setTemporaryCredentials({
          email: member.email ?? "",
          password: json.temporaryPassword,
        });
      }
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Could not reset the password.",
      );
    } finally {
      setResettingPasswordFor(null);
    }
  };

  const handleCopyCredentials = async () => {
    if (!temporaryCredentials) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${temporaryCredentials.email}\nTemporary password: ${temporaryCredentials.password}`,
      );
      setStaffNotice("Credentials copied to clipboard.");
    } catch {
      setStaffError("Could not copy automatically. Select and copy the text manually.");
    }
  };

  const handleUpdateStaff = async (member: StaffMember) => {
    const draft = staffDrafts[member.id];
    if (!draft) return;
    setStaffError(null);
    setStaffNotice(null);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: member.id,
          role: draft.role,
          barangayId:
            draft.role === "citizen" ? undefined : draft.barangayId || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Could not update the account.");
      }
      setStaffNotice(json.message ?? "Account updated.");
      setStaffReloadKey((key) => key + 1);
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Could not update the account.",
      );
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {scopeError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {scopeError}
        </p>
      )}
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
              {role === "admin"
                ? "Citywide Government Dashboard"
                : "Barangay Response Dashboard"}
            </h1>
            <Badge
              variant="default"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-0.5 text-xs flex items-center gap-1 shadow-sm"
            >
              <ShieldAlert className="h-3 w-3" />
              {role === "admin" ? "Administrator" : "Barangay Official"}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {role === "admin"
              ? "Citywide report intake, triaging, and response oversight."
              : `Reports for ${assignedBarangay ?? "your assigned barangay"}.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 text-xs text-muted-foreground bg-muted/40"
          >
            {role === "admin"
              ? "Administrator access"
              : "Barangay-scoped access"}
          </Badge>
        </div>
      </div>

      {/* Stats Row: 4 StatsCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Reports in Scope"
          value={scopedComplaints.length}
          icon={<UserCheck className="h-6 w-6 text-primary" />}
          description="Sample dashboard data"
        />
        <StatsCard
          title="Pending Review"
          value={
            scopedComplaints.filter(
              (complaint) =>
                complaint.status === "pending" || complaint.status === "in_review",
            ).length
          }
          icon={<Clock className="h-6 w-6 text-amber-500" />}
          description="Awaiting verification and assignment"
        />
        <StatsCard
          title="In Progress"
          value={
            scopedComplaints.filter((complaint) => complaint.status === "in_progress")
              .length
          }
          icon={<Activity className="h-6 w-6 text-blue-500" />}
          description="Field response in progress"
        />
        <StatsCard
          title="Resolved This Month"
          value={
            scopedComplaints.filter((complaint) => complaint.status === "resolved")
              .length
          }
          icon={<CheckCircle className="h-6 w-6 text-emerald-500" />}
          description="Resolved reports in sample data"
        />
      </div>

      {/* Main Tabs Component */}
      <Tabs
        defaultValue="queue"
        value={activeTab}
        onValueChange={(tab) => {
          setManualTab(tab);
          router.replace(tab === "queue" ? "/government" : `/government?tab=${tab}`);
        }}
        className="space-y-6"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <TabsList
            className={`grid w-full sm:w-auto ${role === "admin" ? "grid-cols-4" : "grid-cols-1"} bg-muted/80 p-1`}
          >
            <TabsTrigger value="queue" className="px-5 py-2 text-sm font-semibold">
              Queue ({scopedComplaints.length})
            </TabsTrigger>
            {role === "admin" && (
              <>
                <TabsTrigger value="analytics" className="px-5 py-2 text-sm font-semibold">
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="staff" className="px-5 py-2 text-sm font-semibold">
                  Staff Accounts
                </TabsTrigger>
                <TabsTrigger value="manage" className="px-5 py-2 text-sm font-semibold">
                  Manage &amp; Bulk
                </TabsTrigger>
              </>
            )}
          </TabsList>

          {activeTab === "queue" && (
            <div className="text-xs text-muted-foreground flex items-center gap-1.5 self-end sm:self-auto">
              <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
              <span>Prioritized by AI urgency rating (Critical first)</span>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: QUEUE (Default)                                                    */}
        {/* ========================================================================= */}
        <TabsContent value="queue" className="space-y-4">
          {/* Quick Filters */}
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-card p-3.5 rounded-lg border shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Search reports by ID, title, or street"
                placeholder="Search by ID, title, or street..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="w-40">
                <Select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="all">All Categories</option>
                  <option value="electricity">Electricity</option>
                  <option value="flooding">Flooding</option>
                  <option value="road_damage">Road Damage</option>
                  <option value="water_supply">Water Supply</option>
                  <option value="waste_management">Waste Management</option>
                  <option value="public_safety">Public Safety</option>
                  <option value="illegal_logging">Illegal Logging</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="other">Other</option>
                </Select>
              </div>

              <div className="w-36">
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_review">In Review</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </Select>
              </div>

              {(searchQuery || categoryFilter !== "all" || statusFilter !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                  }}
                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Complaints Table */}
          <Card className="shadow-sm border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th scope="col" className="py-3 px-4 w-28">ID</th>
                    <th scope="col" className="py-3 px-4">Title & Location</th>
                    <th scope="col" className="py-3 px-4 w-36">Category</th>
                    <th scope="col" className="py-3 px-4 w-28">Priority</th>
                    <th scope="col" className="py-3 px-4 w-32">Status</th>
                    <th scope="col" className="py-3 px-4 w-32">Date Filed</th>
                    <th scope="col" className="py-3 px-4 w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredQueueComplaints.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <CheckCircle className="h-8 w-8 text-muted-foreground/60" />
                          <p className="text-base font-medium">No complaints match your filters</p>
                          <p className="text-xs">Try clearing the search or category filters.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredQueueComplaints.map((item) => {
                      const dateObj = new Date(item.createdAt);
                      const formattedDate = dateObj.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-muted/40 transition-colors group"
                        >
                          {/* Truncated ID */}
                          <td className="py-3.5 px-4 font-mono text-xs font-medium text-muted-foreground whitespace-nowrap">
                            <span className="px-1.5 py-0.5 rounded bg-muted border">
                              {item.id}
                            </span>
                          </td>

                          {/* Title & Location */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <Link
                                href={`/government/review/${item.id}`}
                                className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-1 group-hover:underline"
                              >
                                {item.title}
                              </Link>
                              <p className="text-xs text-muted-foreground line-clamp-1">
                                {item.location.barangay || item.location.address}
                              </p>
                            </div>
                          </td>

                          {/* Category Badge */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <CategoryIcon category={item.category} size={15} />
                              <span className="text-xs font-medium text-foreground capitalize">
                                {categoryLabels[item.category] || item.category}
                              </span>
                            </div>
                          </td>

                          {/* Priority Badge */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <PriorityBadge priority={item.priority} />
                          </td>

                          {/* Status Badge */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusBadge status={item.status} />
                          </td>

                          {/* Date */}
                          <td className="py-3.5 px-4 text-xs text-muted-foreground whitespace-nowrap">
                            {formattedDate}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              className="h-8 px-3 text-xs font-medium hover:bg-primary hover:text-primary-foreground group/btn"
                            >
                              <Link href={`/government/review/${item.id}`}>
                                <span>Review</span>
                                <ChevronRight className="h-3 w-3 ml-1 transition-transform group-hover/btn:translate-x-0.5" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer Summary */}
            <div className="py-3 px-4 border-t bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Showing {filteredQueueComplaints.length} of {scopedComplaints.length} total reports
              </span>
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  Critical: {scopedComplaints.filter((c) => c.priority === "critical").length}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  High: {scopedComplaints.filter((c) => c.priority === "high").length}
                </span>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* ========================================================================= */}
        {/* TAB 2: ANALYTICS                                                          */}
        {/* ========================================================================= */}
        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 1: Reports by Category */}
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  <span>Reports by Category</span>
                </CardTitle>
                <CardDescription>
                  Distribution of citizen reports across civic utility sectors
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    key: "electricity",
                    label: "Electricity",
                    count: 15,
                    color: "bg-yellow-500",
                    textColor: "text-yellow-600 dark:text-yellow-400",
                    icon: Zap,
                  },
                  {
                    key: "flooding",
                    label: "Flooding",
                    count: 12,
                    color: "bg-blue-500",
                    textColor: "text-blue-600 dark:text-blue-400",
                    icon: Waves,
                  },
                  {
                    key: "road_damage",
                    label: "Road Damage",
                    count: 10,
                    color: "bg-orange-500",
                    textColor: "text-orange-600 dark:text-orange-400",
                    icon: Construction,
                  },
                  {
                    key: "water_supply",
                    label: "Water Supply",
                    count: 8,
                    color: "bg-cyan-500",
                    textColor: "text-cyan-600 dark:text-cyan-400",
                    icon: Droplets,
                  },
                  {
                    key: "waste_management",
                    label: "Waste Management",
                    count: 7,
                    color: "bg-amber-600",
                    textColor: "text-amber-700 dark:text-amber-400",
                    icon: Trash2,
                  },
                  {
                    key: "public_safety",
                    label: "Public Safety",
                    count: 5,
                    color: "bg-red-500",
                    textColor: "text-red-600 dark:text-red-400",
                    icon: ShieldAlert,
                  },
                  {
                    key: "other",
                    label: "Other Incidents",
                    count: 3,
                    color: "bg-slate-500",
                    textColor: "text-slate-600 dark:text-slate-400",
                    icon: HelpCircle,
                  },
                ].map((cat) => {
                  const maxCount = 15;
                  const percentage = Math.round((cat.count / maxCount) * 100);
                  const Icon = cat.icon;

                  return (
                    <div key={cat.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <Icon className={cn("h-3.5 w-3.5", cat.textColor)} />
                          {cat.label}
                        </span>
                        <span className="font-mono font-bold text-muted-foreground">
                          {cat.count} reports
                        </span>
                      </div>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden flex items-center p-0.5">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500 ease-out",
                            cat.color
                          )}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Card 2: Priority Distribution */}
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <span>Priority Distribution</span>
                </CardTitle>
                <CardDescription>
                  Urgency allocation based on citizen reports and AI triage severity
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {[
                  {
                    label: "Critical",
                    count: 8,
                    color: "bg-red-500",
                    total: 60,
                    description: "Requires immediate life-safety or disaster intervention",
                  },
                  {
                    label: "High",
                    count: 15,
                    color: "bg-orange-500",
                    total: 60,
                    description: "Essential public utility failures affecting neighborhoods",
                  },
                  {
                    label: "Normal",
                    count: 25,
                    color: "bg-blue-500",
                    total: 60,
                    description: "Routine municipal service requests & standard maintenance",
                  },
                  {
                    label: "Low",
                    count: 12,
                    color: "bg-emerald-500",
                    total: 60,
                    description: "Minor cosmetic or non-obstructive community notices",
                  },
                ].map((item) => {
                  const maxPriority = 25;
                  const barWidth = Math.round((item.count / maxPriority) * 100);

                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 rounded-full shrink-0",
                              item.color
                            )}
                          />
                          <span className="font-semibold text-foreground">
                            {item.label}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-foreground">
                          {item.count} tickets ({Math.round((item.count / 60) * 100)}%)
                        </span>
                      </div>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            item.color
                          )}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Card 3: Department Performance */}
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Building className="h-5 w-5 text-indigo-500" />
                    <span>Department Performance</span>
                  </CardTitle>
                  <CardDescription>
                    Resolution and response efficiency rate per governmental branch
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200">
                  Target SLA: 80%
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  {
                    dept: "Public Works (DPWH)",
                    rate: 85,
                    assigned: 34,
                    resolved: 29,
                    statusText: "Exceeding SLA Target",
                  },
                  {
                    dept: "Health & Sanitation",
                    rate: 72,
                    assigned: 25,
                    resolved: 18,
                    statusText: "Requires backlog clearing",
                  },
                  {
                    dept: "Electrical (Meralco / Engineering)",
                    rate: 90,
                    assigned: 20,
                    resolved: 18,
                    statusText: "Top performing department",
                  },
                  {
                    dept: "Environmental (EPWMD / DENR)",
                    rate: 65,
                    assigned: 23,
                    resolved: 15,
                    statusText: "Additional field inspectors requested",
                  },
                ].map((dept) => (
                  <div
                    key={dept.dept}
                    className="p-4 rounded-xl border bg-card/60 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-sm text-foreground">
                          {dept.dept}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          {dept.resolved} of {dept.assigned} complaints resolved
                        </p>
                      </div>
                      <span className="text-xl font-extrabold text-foreground font-mono">
                        {dept.rate}%
                      </span>
                    </div>

                    <Progress
                      value={dept.rate}
                      className={cn(
                        "h-2.5",
                        dept.rate >= 80 ? "[&>div]:bg-emerald-500" : "[&>div]:bg-amber-500"
                      )}
                    />

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Status: {dept.statusText}</span>
                      <span className={dept.rate >= 80 ? "text-emerald-600 dark:text-emerald-400 font-medium" : "text-amber-600 dark:text-amber-400 font-medium"}>
                        {dept.rate >= 80 ? "On Track" : "Action Needed"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========================================================================= */}
        {/* TAB 3: STAFF ACCOUNTS (Admin only)                                        */}
        {/* ========================================================================= */}
        <TabsContent value="staff" className="space-y-6">
          {staffError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {staffError}
            </p>
          )}
          {staffNotice && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              {staffNotice}
            </p>
          )}

          <Card className="border-primary/20 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Building className="h-4 w-4 text-primary" />
                Add a barangay
              </CardTitle>
              <CardDescription>
                Barangays added here become available in the assignment
                dropdowns below. Use the same spelling your reports use so
                officials are scoped correctly.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleCreateBarangay}
                className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="new-barangay-name">Barangay name</Label>
                  <Input
                    id="new-barangay-name"
                    value={newBarangay.name}
                    onChange={(e) =>
                      setNewBarangay((current) => ({
                        ...current,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Barangay San Antonio"
                    required
                    minLength={2}
                    maxLength={120}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-barangay-city">City (optional)</Label>
                  <Input
                    id="new-barangay-city"
                    value={newBarangay.city}
                    onChange={(e) =>
                      setNewBarangay((current) => ({
                        ...current,
                        city: e.target.value,
                      }))
                    }
                    placeholder="Pasig City"
                    maxLength={120}
                    className="h-10"
                  />
                </div>
                <Button
                  type="submit"
                  className="h-10"
                  disabled={creatingBarangay || staffLoading}
                >
                  {creatingBarangay ? "Adding..." : "Add barangay"}
                </Button>
              </form>

              <div>
                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                  Available barangays ({staffBarangays.length})
                </p>
                {staffLoading ? (
                  <p className="text-xs text-muted-foreground">
                    Loading barangays...
                  </p>
                ) : staffBarangays.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No active barangays yet. Add one above.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {staffBarangays.map((barangay) => (
                      <Badge key={barangay.id} variant="outline" className="text-xs">
                        {barangay.city
                          ? `${barangay.name}, ${barangay.city}`
                          : barangay.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-sm">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-primary" />
                    Barangay Official Accounts
                  </CardTitle>
                  <CardDescription>
                    Create an official for a specific barangay. A temporary
                    password is generated — give it to the official in person.
                    They must change it on first sign-in and can only manage
                    reports in their assigned barangay. No email is sent.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-xs">Admin only</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <form
                onSubmit={handleCreateStaff}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="staff-name">Full name</Label>
                  <Input
                    id="staff-name"
                    value={newStaff.fullName}
                    onChange={(e) =>
                      setNewStaff((current) => ({
                        ...current,
                        fullName: e.target.value,
                      }))
                    }
                    placeholder="Maria Santos"
                    required
                    minLength={2}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staff-email">Email address</Label>
                  <Input
                    id="staff-email"
                    type="email"
                    value={newStaff.email}
                    onChange={(e) =>
                      setNewStaff((current) => ({
                        ...current,
                        email: e.target.value,
                      }))
                    }
                    placeholder="official@barangay.gov.ph"
                    required
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staff-barangay">Assigned barangay</Label>
                  <Select
                    id="staff-barangay"
                    value={newStaff.barangayId}
                    onChange={(e) =>
                      setNewStaff((current) => ({
                        ...current,
                        barangayId: e.target.value,
                      }))
                    }
                    required
                    className="h-10"
                  >
                    <option value="">Select barangay...</option>
                    {staffBarangays.map((barangay) => (
                      <option key={barangay.id} value={barangay.id}>
                        {barangay.city
                          ? `${barangay.name}, ${barangay.city}`
                          : barangay.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button
                  type="submit"
                  className="h-10"
                  disabled={
                    creatingStaff || staffBarangays.length === 0
                  }
                >
                  {creatingStaff ? "Creating account..." : "Create official"}
                </Button>
              </form>

              {staffBarangays.length === 0 && !staffLoading && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  No active barangays are configured. Add them to{" "}
                  <code className="font-mono">public.barangays</code> before
                  creating officials.
                </p>
              )}
              {temporaryCredentials && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm font-bold">
                      <KeyRound className="h-4 w-4" />
                      Temporary credentials — shown once
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyCredentials()}
                    >
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copy credentials
                    </Button>
                  </div>
                  <dl className="grid gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold">Email</dt>
                      <dd className="break-all font-mono">
                        {temporaryCredentials.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Temporary password</dt>
                      <dd className="break-all font-mono">
                        {temporaryCredentials.password}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs">
                    Give these to the official in person. The account will not
                    work until they sign in and choose their own password. If
                    these are lost, use <strong>Reset password</strong> below to
                    generate a new one.
                  </p>
                </div>
              )}

              <div className="overflow-hidden rounded-lg border">
                <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-3">
                  <p className="text-sm font-semibold">Existing staff</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStaffReloadKey((key) => key + 1)}
                  >
                    Refresh
                  </Button>
                </div>
                {staffLoading ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    Loading staff accounts...
                  </p>
                ) : (staff?.length ?? 0) === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    No staff accounts yet.
                  </p>
                ) : (
                  <div className="divide-y">
                    {staff?.map((member) => {
                      const draft = staffDrafts[member.id] ?? {
                        role: member.role,
                        barangayId: member.barangay_id ?? "",
                      };
                      const unchanged =
                        draft.role === member.role &&
                        draft.barangayId === (member.barangay_id ?? "");
                      return (
                        <div
                          key={member.id}
                          className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_9rem_12rem_auto_auto] sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {member.full_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {member.email ?? "No email on file"}
                            </p>
                          </div>
                          <Select
                            aria-label={`Role for ${member.full_name}`}
                            value={draft.role}
                            disabled={member.role === "admin"}
                            onChange={(e) =>
                              setStaffDrafts((current) => ({
                                ...current,
                                [member.id]: {
                                  ...draft,
                                  role: e.target.value as StaffDraft["role"],
                                },
                              }))
                            }
                            className="h-9 text-xs"
                          >
                            <option value="admin">Admin</option>
                            <option value="barangay_official">Official</option>
                            <option value="citizen">Resident</option>
                          </Select>
                          <Select
                            aria-label={`Barangay for ${member.full_name}`}
                            value={draft.barangayId}
                            disabled={draft.role === "citizen" || member.role === "admin"}
                            onChange={(e) =>
                              setStaffDrafts((current) => ({
                                ...current,
                                [member.id]: {
                                  ...draft,
                                  barangayId: e.target.value,
                                },
                              }))
                            }
                            className="h-9 text-xs"
                          >
                            <option value="">No barangay</option>
                            {staffBarangays.map((barangay) => (
                              <option key={barangay.id} value={barangay.id}>
                                {barangay.city
                                  ? `${barangay.name}, ${barangay.city}`
                                  : barangay.name}
                              </option>
                            ))}
                          </Select>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={member.role === "admin" || unchanged}
                              onClick={() => void handleUpdateStaff(member)}
                            >
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={
                                member.role === "admin" ||
                                resettingPasswordFor === member.id
                              }
                              aria-label={`Reset password for ${member.full_name}`}
                              onClick={() => void handleResetStaffPassword(member)}
                            >
                              {resettingPasswordFor === member.id ? (
                                "Resetting..."
                              ) : (
                                <>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span className="sr-only sm:not-sr-only">
                                    Reset password
                                  </span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                Administrator accounts are provisioned by the system owner and
                cannot be changed from this panel. Residents keep their reports
                and community access; only officials receive barangay-scoped
                management powers.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========================================================================= */}
        {/* TAB 4: MANAGE (Bulk Actions)                                              */}
        {/* ========================================================================= */}
        <TabsContent value="manage" className="space-y-6">
          {/* Bulk Notification Banner */}
          {bulkSuccessMessage && (
            <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2 animate-fade-in">
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-medium">{bulkSuccessMessage}</span>
            </div>
          )}

          {/* Bulk Action Controls */}
          <Card className="border-primary/20 shadow-sm bg-card">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <CheckSquare className="h-4 w-4 text-primary" />
                    <span>Bulk Operations</span>
                  </CardTitle>
                  <CardDescription>
                    Select multiple complaints from the list below to update status or reassign departments simultaneously.
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="font-mono text-xs">
                  {selectedIds.length} selected
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                {/* Select All */}
                <div className="sm:col-span-3 flex items-center gap-2">
                  <Checkbox
                    id="select-all"
                    checked={
                      selectedIds.length === scopedComplaints.length &&
                      scopedComplaints.length > 0
                    }
                    onCheckedChange={(checked) =>
                      handleSelectAll(Boolean(checked))
                    }
                  />
                  <Label
                    htmlFor="select-all"
                    className="text-xs font-semibold cursor-pointer select-none"
                  >
                    Select All ({scopedComplaints.length})
                  </Label>
                </div>

                {/* Bulk Status Dropdown */}
                <div className="sm:col-span-3">
                  <Select
                    value={bulkStatus}
                    onChange={(e) => setBulkStatus(e.target.value)}
                    className="text-xs h-9"
                  >
                    <option value="">Bulk Status Update...</option>
                    <option value="pending">Pending</option>
                    <option value="in_review">In Review</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </Select>
                </div>

                {/* Bulk Assign Department Dropdown */}
                <div className="sm:col-span-4">
                  <Select
                    value={bulkDepartment}
                    onChange={(e) => setBulkDepartment(e.target.value)}
                    className="text-xs h-9"
                  >
                    <option value="">Bulk Assign Department...</option>
                    <option value="Department of Public Works and Highways (DPWH)">
                      Department of Public Works and Highways (DPWH)
                    </option>
                    <option value="City Disaster Risk Reduction and Management Office (CDRRMO)">
                      Disaster Risk Reduction Office (CDRRMO)
                    </option>
                    <option value="Meralco / City Engineering Office">
                      Meralco / City Engineering Office
                    </option>
                    <option value="Environmental Protection and Waste Management Department (EPWMD)">
                      Environmental Protection & Waste (EPWMD)
                    </option>
                    <option value="Manila Water / Metropolitan Waterworks and Sewerage System">
                      Manila Water / MWSS
                    </option>
                    <option value="Quezon City Police District & Task Force Streetlighting">
                      Police & Public Safety (QCPD)
                    </option>
                    <option value="Department of Environment and Natural Resources (DENR)">
                      Environment & Natural Resources (DENR)
                    </option>
                  </Select>
                </div>

                {/* Apply Button */}
                <div className="sm:col-span-2">
                  <Button
                    onClick={handleApplyBulk}
                    disabled={
                      selectedIds.length === 0 ||
                      (!bulkStatus && !bulkDepartment)
                    }
                    className="w-full h-9 text-xs font-semibold"
                  >
                    Apply Actions
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Manage Complaints List */}
          <Card className="shadow-sm border overflow-hidden">
            <div className="divide-y divide-border">
              {scopedComplaints.map((item) => {
                const isSelected = selectedIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    className={cn(
                      "p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors",
                      isSelected
                        ? "bg-primary/5 dark:bg-primary/10"
                        : "hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <Checkbox
                        id={`check-${item.id}`}
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          handleToggleSelect(item.id, Boolean(checked))
                        }
                        className="mt-1"
                      />
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {item.id}
                          </span>
                          <Link
                            href={`/government/review/${item.id}`}
                            className="font-semibold text-sm text-foreground hover:underline line-clamp-1"
                          >
                            {item.title}
                          </Link>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                          <span>
                            Location:{" "}
                            <strong className="font-medium text-foreground">
                              {item.location.barangay || item.location.address}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Department:{" "}
                            <strong className="font-medium text-foreground">
                              {item.assignedDepartment || "Unassigned"}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                      <PriorityBadge priority={item.priority} />
                      <StatusBadge status={item.status} />
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs font-medium"
                      >
                        <Link href={`/government/review/${item.id}`}>
                          Review
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function GovernmentDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-muted-foreground">
          Loading government dashboard...
        </div>
      }
    >
      <GovernmentDashboardContent />
    </Suspense>
  );
}
