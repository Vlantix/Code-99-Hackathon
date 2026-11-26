export type ComplaintStatus =
  | "pending"
  | "in_review"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "closed";

export type PriorityLevel = "critical" | "high" | "normal" | "low";

export type ComplaintCategory =
  | "electricity"
  | "flooding"
  | "illegal_logging"
  | "water_supply"
  | "road_damage"
  | "waste_management"
  | "public_safety"
  | "noise_complaint"
  | "infrastructure"
  | "other";

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  status: ComplaintStatus;
  location: {
    address: string;
    lat: number;
    lng: number;
    barangay?: string;
  };
  images: string[];
  author: {
    id: string;
    name: string;
    avatar?: string;
  };
  assignedDepartment?: string;
  assignedTo?: string;
  aiAnalysis?: {
    suggestedCategory: ComplaintCategory;
    suggestedPriority: PriorityLevel;
    suggestedDepartment: string;
    confidence: number;
    duplicateOf?: string;
    imageAnalysis?: string;
  };
  upvotes: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export type UserRole = "citizen" | "barangay_official" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: UserRole;
  department?: string;
  barangay?: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  content: string;
  images: string[];
  author: {
    id: string;
    name: string;
    avatar?: string;
    role: UserRole;
  };
  likes: number;
  commentCount: number;
  isAnnouncement: boolean;
  isPinned: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  type:
    | "status_update"
    | "assignment"
    | "comment"
    | "announcement"
    | "duplicate_detected";
  title: string;
  message: string;
  relatedComplaintId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  department: string;
  author: {
    id: string;
    name: string;
    role: UserRole;
  };
  priority: "urgent" | "important" | "informational";
  createdAt: string;
}

export interface DashboardStats {
  totalComplaints: number;
  resolvedComplaints: number;
  pendingComplaints: number;
  criticalComplaints: number;
  avgResolutionTime: string;
  citizenSatisfaction: number;
}
