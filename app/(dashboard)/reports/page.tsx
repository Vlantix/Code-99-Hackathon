"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  PlusCircle,
  FilterX,
  SlidersHorizontal,
  FileText,
  AlertCircle,
} from "lucide-react";
import { mockComplaints } from "@/lib/mock-data";
import {
  ComplaintCategory,
  ComplaintStatus,
  PriorityLevel,
} from "@/lib/types";
import { ComplaintCard } from "@/components/complaint-card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const CATEGORIES: { label: string; value: string }[] = [
  { label: "All Categories", value: "all" },
  { label: "Road Damage", value: "road_damage" },
  { label: "Flooding", value: "flooding" },
  { label: "Electricity", value: "electricity" },
  { label: "Water Supply", value: "water_supply" },
  { label: "Waste Management", value: "waste_management" },
  { label: "Public Safety", value: "public_safety" },
  { label: "Illegal Logging", value: "illegal_logging" },
  { label: "Noise Complaint", value: "noise_complaint" },
  { label: "Infrastructure", value: "infrastructure" },
  { label: "Other", value: "other" },
];

const PRIORITIES: { label: string; value: string }[] = [
  { label: "All Priorities", value: "all" },
  { label: "Critical", value: "critical" },
  { label: "High", value: "high" },
  { label: "Normal", value: "normal" },
  { label: "Low", value: "low" },
];

const STATUSES: { label: string; value: string }[] = [
  { label: "All Statuses", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "In Review", value: "in_review" },
  { label: "Assigned", value: "assigned" },
  { label: "In Progress", value: "in_progress" },
  { label: "Resolved", value: "resolved" },
  { label: "Closed", value: "closed" },
];

export default function ReportsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  const filteredComplaints = useMemo(() => {
    return mockComplaints.filter((complaint) => {
      // Search term
      if (searchTerm.trim() !== "") {
        const query = searchTerm.toLowerCase();
        const matchesTitle = complaint.title.toLowerCase().includes(query);
        const matchesDesc = complaint.description.toLowerCase().includes(query);
        const matchesAddress = complaint.location.address
          .toLowerCase()
          .includes(query);
        const matchesBarangay = complaint.location.barangay
          ?.toLowerCase()
          .includes(query);

        if (!matchesTitle && !matchesDesc && !matchesAddress && !matchesBarangay) {
          return false;
        }
      }

      // Category
      if (
        selectedCategory !== "all" &&
        complaint.category !== selectedCategory
      ) {
        return false;
      }

      // Priority
      if (
        selectedPriority !== "all" &&
        complaint.priority !== selectedPriority
      ) {
        return false;
      }

      // Status
      if (selectedStatus !== "all" && complaint.status !== selectedStatus) {
        return false;
      }

      return true;
    });
  }, [searchTerm, selectedCategory, selectedPriority, selectedStatus]);

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    selectedCategory !== "all" ||
    selectedPriority !== "all" ||
    selectedStatus !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedCategory("all");
    setSelectedPriority("all");
    setSelectedStatus("all");
  };

  return (
    <div className="space-y-8 animate-fade-in relative pb-16">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Community Reports
              </h1>
              <Badge
                variant="secondary"
                className="text-xs px-2.5 py-0.5 font-bold rounded-full bg-primary/10 text-primary border-primary/20"
              >
                {filteredComplaints.length}{" "}
                {filteredComplaints.length === 1 ? "report" : "reports"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Browse, monitor, and search civic issues filed across the municipality.
            </p>
          </div>
        </div>

        <Button asChild className="gap-2 shadow-sm font-semibold shrink-0">
          <Link href="/reports/submit">
            <PlusCircle className="h-4 w-4" />
            <span>Submit Report</span>
          </Link>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="p-4 sm:p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              aria-label="Search reports by keyword, street, or barangay"
              placeholder="Search keyword, street, barangay..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-10 bg-background"
            />
          </div>

          {/* Category Select */}
          <div>
            <Select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 bg-background"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </Select>
          </div>

          {/* Priority Select */}
          <div>
            <Select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="h-10 bg-background"
            >
              {PRIORITIES.map((pri) => (
                <option key={pri.value} value={pri.value}>
                  {pri.label}
                </option>
              ))}
            </Select>
          </div>

          {/* Status Select */}
          <div>
            <Select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-10 bg-background"
            >
              {STATUSES.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Filter Badges & Reset */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-foreground">Active filters:</span>
              {searchTerm && (
                <Badge variant="outline" className="gap-1 bg-muted/50">
                  Search: &ldquo;{searchTerm}&rdquo;
                </Badge>
              )}
              {selectedCategory !== "all" && (
                <Badge variant="outline" className="gap-1 bg-muted/50">
                  Category:{" "}
                  {CATEGORIES.find((c) => c.value === selectedCategory)?.label}
                </Badge>
              )}
              {selectedPriority !== "all" && (
                <Badge variant="outline" className="gap-1 bg-muted/50">
                  Priority:{" "}
                  {PRIORITIES.find((p) => p.value === selectedPriority)?.label}
                </Badge>
              )}
              {selectedStatus !== "all" && (
                <Badge variant="outline" className="gap-1 bg-muted/50">
                  Status:{" "}
                  {STATUSES.find((s) => s.value === selectedStatus)?.label}
                </Badge>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1.5 px-2"
            >
              <FilterX className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </Button>
          </div>
        )}
      </div>

      {/* Reports Grid */}
      {filteredComplaints.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredComplaints.map((complaint) => (
            <ComplaintCard key={complaint.id} complaint={complaint} />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-16 px-4 rounded-xl border border-dashed border-border/80 bg-card/50">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted/70 text-muted-foreground mb-4">
            <FileText className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-bold text-foreground">No reports found</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-1 mb-6">
            We couldn&apos;t find any civic complaints matching your current filters.
            Try adjusting your query or resetting all filters.
          </p>
          <div className="flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters} className="gap-2">
                <FilterX className="h-4 w-4" />
                <span>Reset Filters</span>
              </Button>
            )}
            <Button asChild className="gap-2">
              <Link href="/reports/submit">
                <PlusCircle className="h-4 w-4" />
                <span>Submit New Report</span>
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <Button
          asChild
          size="lg"
          className="rounded-full h-14 px-6 shadow-xl gap-2.5 bg-primary text-primary-foreground hover:scale-105 transition-all duration-200 border border-primary-foreground/20"
        >
          <Link href="/reports/submit">
            <PlusCircle className="h-5 w-5" />
            <span className="font-bold text-sm hidden sm:inline">New Report</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
