export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "citizen" | "barangay_official" | "admin";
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
export type ComplaintPriority = "critical" | "high" | "normal" | "low";
export type ComplaintStatus =
  | "pending"
  | "in_review"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "closed";
export type AnnouncementPriority = "urgent" | "important" | "informational";
export type NotificationType =
  | "status_update"
  | "assignment"
  | "comment"
  | "announcement"
  | "duplicate_detected";

type Table<Row, RequiredInsert extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, RequiredInsert> & Partial<Omit<Row, RequiredInsert>>;
  Update: Partial<Row>;
  Relationships: [];
};

type ProfileRow = {
  id: string;
  full_name: string;
  role: UserRole;
  department_id: string | null;
  barangay_id: string | null;
  department_name: string | null;
  barangay: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

type DepartmentRow = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
};

type BarangayRow = {
  id: string;
  name: string;
  city: string | null;
  is_active: boolean;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
};

type ComplaintRow = {
  id: string;
  reporter_id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  address: string;
  latitude: number | null;
  longitude: number | null;
  barangay: string | null;
  barangay_id: string | null;
  assigned_department_id: string | null;
  assigned_to: string | null;
  duplicate_of: string | null;
  ai_analysis: Json;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

type ComplaintImageRow = {
  id: string;
  complaint_id: string;
  uploaded_by: string;
  storage_path: string;
  created_at: string;
};

type ComplaintCommentRow = {
  id: string;
  complaint_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

type ComplaintUpdateRow = {
  id: string;
  complaint_id: string;
  author_id: string;
  status: ComplaintStatus | null;
  message: string;
  is_public: boolean;
  created_at: string;
};

type ComplaintVoteRow = {
  complaint_id: string;
  user_id: string;
  created_at: string;
};

type CommunityPostRow = {
  id: string;
  author_id: string;
  content: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

type CommunityPostImageRow = {
  id: string;
  post_id: string;
  uploaded_by: string;
  storage_path: string;
  created_at: string;
};

type CommunityPostCommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

type CommunityPostLikeRow = {
  post_id: string;
  user_id: string;
  created_at: string;
};

type AnnouncementRow = {
  id: string;
  department_id: string | null;
  barangay_id: string | null;
  author_id: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  published_at: string;
  created_at: string;
  updated_at: string;
};

type NotificationRow = {
  id: string;
  recipient_id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_complaint_id: string | null;
  read_at: string | null;
  created_at: string;
};

type IdentityVerificationRow = {
  user_id: string;
  legal_name: string;
  phone_number: string;
  date_of_birth: string;
  document_type: string;
  status:
    | "pending_admin_review"
    | "face_match_passed"
    | "face_match_failed"
    | "verified"
    | "rejected"
    | "needs_resubmission";
  consented_at: string;
  face_checked_at: string | null;
  updated_at: string;
  id_storage_path: string | null;
  selfie_storage_path: string | null;
  similarity: number | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<ProfileRow, "id" | "full_name">;
      departments: Table<DepartmentRow, "name">;
      barangays: Table<BarangayRow, "name">;
      complaints: Table<
        ComplaintRow,
        "reporter_id" | "title" | "description" | "address"
      >;
      complaint_images: Table<
        ComplaintImageRow,
        "complaint_id" | "uploaded_by" | "storage_path"
      >;
      complaint_comments: Table<
        ComplaintCommentRow,
        "complaint_id" | "author_id" | "body"
      >;
      complaint_updates: Table<
        ComplaintUpdateRow,
        "complaint_id" | "author_id" | "message"
      >;
      complaint_votes: Table<ComplaintVoteRow, "complaint_id" | "user_id">;
      community_posts: Table<CommunityPostRow, "author_id" | "content">;
      community_post_images: Table<
        CommunityPostImageRow,
        "post_id" | "uploaded_by" | "storage_path"
      >;
      community_post_comments: Table<
        CommunityPostCommentRow,
        "post_id" | "author_id" | "body"
      >;
      community_post_likes: Table<CommunityPostLikeRow, "post_id" | "user_id">;
      announcements: Table<AnnouncementRow, "author_id" | "title" | "content">;
      notifications: Table<
        NotificationRow,
        "recipient_id" | "type" | "title" | "message"
      >;
      identity_verifications: Table<IdentityVerificationRow, "user_id">;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_barangay_official: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_access_complaint: {
        Args: { target_complaint_id: string };
        Returns: boolean;
      };
      can_access_complaint_path: {
        Args: { target_complaint_id: string };
        Returns: boolean;
      };
      can_manage_complaint: {
        Args: { target_complaint_id: string };
        Returns: boolean;
      };
      can_manage_barangay: {
        Args: { target_barangay_id: string };
        Returns: boolean;
      };
      visible_reporter_ids: {
        Args: { target_report_ids: string[] };
        Returns: { report_id: string; reporter_id: string }[];
      };
      mark_notification_read: {
        Args: { notification_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: UserRole;
      complaint_category: ComplaintCategory;
      complaint_priority: ComplaintPriority;
      complaint_status: ComplaintStatus;
      announcement_priority: AnnouncementPriority;
      notification_type: NotificationType;
    };
    CompositeTypes: Record<string, never>;
  };
}
