import {
  Announcement,
  CommunityPost,
  Complaint,
  DashboardStats,
  Notification,
} from "./types";

export const mockComplaints: Complaint[] = [
  {
    id: "comp-001",
    title: "Severe Road Cave-in and Deep Potholes along Commonwealth Ave",
    description:
      "A massive pothole has collapsed into a deep sinkhole near the footbridge after heavy monsoon rains. Vehicles are swerving abruptly into incoming traffic, posing grave hazard to motorists and pedestrians.",
    category: "road_damage",
    priority: "critical",
    status: "in_progress",
    location: {
      address: "Near Litex Market, Commonwealth Ave, Quezon City",
      lat: 14.6984,
      lng: 121.0931,
      barangay: "Brgy. Commonwealth, Quezon City",
    },
    images: [
      "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-01",
      name: "Juan Dela Cruz",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Department of Public Works and Highways (DPWH)",
    assignedTo: "Engr. Marco Santos",
    aiAnalysis: {
      suggestedCategory: "road_damage",
      suggestedPriority: "critical",
      suggestedDepartment: "Department of Public Works and Highways (DPWH)",
      confidence: 0.96,
      imageAnalysis:
        "Structural road collapse detected. High probability of vehicle suspension damage or collision risk.",
    },
    upvotes: 42,
    commentCount: 9,
    createdAt: "2026-11-20T08:15:00Z",
    updatedAt: "2026-11-23T14:30:00Z",
  },
  {
    id: "comp-002",
    title: "Waist-high Flash Flooding and Clogged Canal Drainage",
    description:
      "Drainage canal is completely jammed with plastic debris and silt. Rainwater has backed up into residential alleyways, causing waist-deep water in Purok 4.",
    category: "flooding",
    priority: "critical",
    status: "assigned",
    location: {
      address: "Purok 4, J.P. Rizal St., Brgy. Poblacion, Makati City",
      lat: 14.5683,
      lng: 121.0319,
      barangay: "Brgy. Poblacion, Makati City",
    },
    images: [
      "https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-02",
      name: "Maria Santos",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "City Disaster Risk Reduction and Management Office (CDRRMO)",
    assignedTo: "Officer Ramon Valdez",
    aiAnalysis: {
      suggestedCategory: "flooding",
      suggestedPriority: "critical",
      suggestedDepartment: "City Disaster Risk Reduction and Management Office (CDRRMO)",
      confidence: 0.94,
      imageAnalysis:
        "Submerged street detected with floating debris blocking drainage grates.",
    },
    upvotes: 68,
    commentCount: 15,
    createdAt: "2026-11-21T06:45:00Z",
    updatedAt: "2026-11-22T09:20:00Z",
  },
  {
    id: "comp-003",
    title: "Dangling Live Electric Wires near San Antonio High School",
    description:
      "A utility post was struck by a delivery truck last night, causing live secondary electrical cables to dangle just 5 feet above the sidewalk where students walk.",
    category: "electricity",
    priority: "critical",
    status: "in_progress",
    location: {
      address: "Mayapis St. cor. Kamagong, San Antonio, Makati City",
      lat: 14.5621,
      lng: 121.0084,
      barangay: "Brgy. San Antonio, Makati City",
    },
    images: [
      "https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-03",
      name: "Rafael Mendoza",
      avatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Meralco / City Engineering Office",
    assignedTo: "Lead Lineman Roberto Tan",
    aiAnalysis: {
      suggestedCategory: "electricity",
      suggestedPriority: "critical",
      suggestedDepartment: "Meralco / City Engineering Office",
      confidence: 0.98,
      imageAnalysis:
        "High voltage lines hanging low across pedestrian zone. Immediate electrocution risk flagged.",
    },
    upvotes: 55,
    commentCount: 12,
    createdAt: "2026-11-22T07:10:00Z",
    updatedAt: "2026-11-22T11:00:00Z",
  },
  {
    id: "comp-004",
    title: "Uncollected Garbage Pile Accumulating for Two Weeks",
    description:
      "Garbage collection trucks haven't serviced Block 12 for 14 days. Large heaps of rotting organic waste and styrofoam are spilling onto the road, emitting foul odors and attracting vermin.",
    category: "waste_management",
    priority: "high",
    status: "in_review",
    location: {
      address: "Block 12, Katipunan Ave Ext., Brgy. San Antonio, Quezon City",
      lat: 14.6542,
      lng: 121.0189,
      barangay: "Brgy. San Antonio, Quezon City",
    },
    images: [
      "https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-04",
      name: "Teresa Garcia",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Environmental Protection and Waste Management Department (EPWMD)",
    aiAnalysis: {
      suggestedCategory: "waste_management",
      suggestedPriority: "high",
      suggestedDepartment: "Environmental Protection and Waste Management Department (EPWMD)",
      confidence: 0.92,
      imageAnalysis:
        "Multi-bag biological and municipal refuse mound obstructing residential sidewalk.",
    },
    upvotes: 29,
    commentCount: 4,
    createdAt: "2026-11-22T13:20:00Z",
    updatedAt: "2026-11-23T08:00:00Z",
  },
  {
    id: "comp-005",
    title: "Busted Main Water Distribution Pipe Leaking Potable Water",
    description:
      "A burst underground distribution pipe is gushing clean water into the gutter, causing low water pressure for surrounding 80 households in the subdivision.",
    category: "water_supply",
    priority: "high",
    status: "assigned",
    location: {
      address: "Paseo de Roxas cor. Makati Ave, Brgy. Bel-Air, Makati",
      lat: 14.5579,
      lng: 121.0253,
      barangay: "Brgy. Bel-Air, Makati City",
    },
    images: [
      "https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-05",
      name: "Carlos Reyes",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Manila Water / Metropolitan Waterworks and Sewerage System",
    assignedTo: "Engr. Danilo Ramos",
    aiAnalysis: {
      suggestedCategory: "water_supply",
      suggestedPriority: "high",
      suggestedDepartment: "Manila Water / MWSS",
      confidence: 0.91,
      imageAnalysis:
        "Pressurized water fountain escaping asphalt fracture.",
    },
    upvotes: 38,
    commentCount: 7,
    createdAt: "2026-11-23T06:30:00Z",
    updatedAt: "2026-11-23T10:15:00Z",
  },
  {
    id: "comp-006",
    title: "Suspected Illegal Cutting of Century-Old Narra Trees",
    description:
      "Unregistered chainsaw operators were observed cutting mature protected Narra trees within the watershed boundary buffer zone during night hours.",
    category: "illegal_logging",
    priority: "critical",
    status: "pending",
    location: {
      address: "La Mesa Watershed Buffer Zone, Brgy. Greater Lagro, Quezon City",
      lat: 14.7176,
      lng: 121.0742,
      barangay: "Brgy. Greater Lagro, Quezon City",
    },
    images: [
      "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-06",
      name: "Dr. Antonio Luna",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Department of Environment and Natural Resources (DENR)",
    aiAnalysis: {
      suggestedCategory: "illegal_logging",
      suggestedPriority: "critical",
      suggestedDepartment: "Department of Environment and Natural Resources (DENR)",
      confidence: 0.95,
      imageAnalysis:
        "Fresh stumps of hardwood trees identified in conservation easement.",
    },
    upvotes: 84,
    commentCount: 22,
    createdAt: "2026-11-24T01:10:00Z",
    updatedAt: "2026-11-24T03:00:00Z",
  },
  {
    id: "comp-007",
    title: "Broken Streetlights Creating Crime Hotspot on Overpass",
    description:
      "Five consecutive solar and grid streetlights on the pedestrian footbridge have been non-functional for three weeks. Multiple muggings and snatching incidents have been reported.",
    category: "public_safety",
    priority: "high",
    status: "in_progress",
    location: {
      address: "Batasan-San Mateo Road Footbridge, Brgy. Batasan Hills, Quezon City",
      lat: 14.6852,
      lng: 121.1011,
      barangay: "Brgy. Batasan Hills, Quezon City",
    },
    images: [
      "https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-07",
      name: "Elena Morales",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Quezon City Police District & Task Force Streetlighting",
    assignedTo: "Lt. Reynaldo Bautista",
    aiAnalysis: {
      suggestedCategory: "public_safety",
      suggestedPriority: "high",
      suggestedDepartment: "Quezon City Police District & Task Force Streetlighting",
      confidence: 0.89,
      imageAnalysis:
        "Total darkness along pedestrian elevated pathway during nighttime hours.",
    },
    upvotes: 51,
    commentCount: 8,
    createdAt: "2026-11-19T19:30:00Z",
    updatedAt: "2026-11-22T16:00:00Z",
  },
  {
    id: "comp-008",
    title: "Commercial Videoke Bar Operating Beyond Permitted Curfew",
    description:
      "An open-air bar in a quiet residential zone plays extreme volume music and karaoke until 4:00 AM every weekday, violating local sound ordinances and disturbing seniors and students.",
    category: "noise_complaint",
    priority: "normal",
    status: "in_review",
    location: {
      address: "Sct. Tobias St., Brgy. South Triangle, Quezon City",
      lat: 14.6375,
      lng: 121.0345,
      barangay: "Brgy. South Triangle, Quezon City",
    },
    images: [],
    author: {
      id: "usr-08",
      name: "Lourdes Bautista",
      avatar: "https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Barangay Public Safety Officers (BPSO)",
    aiAnalysis: {
      suggestedCategory: "noise_complaint",
      suggestedPriority: "normal",
      suggestedDepartment: "Barangay Public Safety Officers (BPSO)",
      confidence: 0.93,
      imageAnalysis: "No imagery provided. Audio level documentation recommended.",
    },
    upvotes: 19,
    commentCount: 5,
    createdAt: "2026-11-23T21:40:00Z",
    updatedAt: "2026-11-24T02:15:00Z",
  },
  {
    id: "comp-009",
    title: "Cracked Concrete Support on Pedestrian Skyway Escalator",
    description:
      "Visible hairline fractures widening along the precast beam support of the MRT connection walkway at North Avenue. Requires urgent structural integrity testing.",
    category: "infrastructure",
    priority: "critical",
    status: "resolved",
    location: {
      address: "EDSA cor. North Ave, Brgy. Bagong Pag-asa, Quezon City",
      lat: 14.6548,
      lng: 121.0336,
      barangay: "Brgy. Bagong Pag-asa, Quezon City",
    },
    images: [
      "https://images.unsplash.com/photo-1541888946425-d0fbb186f5f7?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-09",
      name: "Engr. Patrick Diaz",
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "DOTr / Metro Rail Transit Authority",
    assignedTo: "Engr. Victoria Ramos",
    aiAnalysis: {
      suggestedCategory: "infrastructure",
      suggestedPriority: "critical",
      suggestedDepartment: "DOTr / Metro Rail Transit Authority",
      confidence: 0.97,
      imageAnalysis:
        "Structural shear crack extending through load-bearing concrete beam.",
    },
    upvotes: 93,
    commentCount: 18,
    createdAt: "2026-11-12T09:00:00Z",
    updatedAt: "2026-11-20T17:00:00Z",
    resolvedAt: "2026-11-20T17:00:00Z",
  },
  {
    id: "comp-010",
    title: "Abandoned Rusty Construction Equipment Obstructing Park Lane",
    description:
      "A broken backhoe and rusty scaffolding parts have been left abandoned by a private contractor on the public playground perimeter for over a month.",
    category: "other",
    priority: "low",
    status: "closed",
    location: {
      address: "Legazpi Village Community Park, Brgy. San Lorenzo, Makati City",
      lat: 14.5539,
      lng: 121.0181,
      barangay: "Brgy. San Lorenzo, Makati City",
    },
    images: [],
    author: {
      id: "usr-10",
      name: "Ferdinand Aquino",
      avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&q=80",
    },
    assignedDepartment: "Makati Department of Engineering and Public Works",
    assignedTo: "Insp. Gabriel Ocampo",
    aiAnalysis: {
      suggestedCategory: "other",
      suggestedPriority: "low",
      suggestedDepartment: "Department of Engineering and Public Works",
      confidence: 0.88,
      imageAnalysis: "Machinery removed during barangay clearing operation.",
    },
    upvotes: 12,
    commentCount: 2,
    createdAt: "2026-11-05T10:15:00Z",
    updatedAt: "2026-11-18T15:30:00Z",
    resolvedAt: "2026-11-18T15:30:00Z",
  },
];

export const mockCommunityPosts: CommunityPost[] = [
  {
    id: "post-001",
    content:
      "⚠️ OFFICIAL ADVISORY: Scheduled floodway dredging and canal declogging operations along Commonwealth and Fairview sectors starting November 25, 2026. Please keep vehicles clear of secondary access lanes to allow heavy equipment through.",
    images: [
      "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "gov-001",
      name: "QC Disaster Risk Reduction Office",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&q=80",
      role: "barangay_official",
    },
    likes: 124,
    commentCount: 28,
    isAnnouncement: true,
    isPinned: true,
    createdAt: "2026-11-24T06:00:00Z",
  },
  {
    id: "post-002",
    content:
      "📢 NOTICE: Manila Water maintenance will conduct critical pipe interconnection work on Thursday night (10:00 PM to 4:00 AM) affecting Brgy. Bel-Air, San Antonio, and Poblacion. Please store sufficient emergency potable water.",
    images: [],
    author: {
      id: "gov-002",
      name: "Makati Public Information Office",
      avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80",
      role: "barangay_official",
    },
    likes: 89,
    commentCount: 14,
    isAnnouncement: true,
    isPinned: false,
    createdAt: "2026-11-23T15:00:00Z",
  },
  {
    id: "post-003",
    content:
      "Kudos to the rapid response team! The open manhole near St. Luke's QC reported yesterday was safely barricaded and completely repaired within 14 hours. Big thanks to the barangay engineers for taking citizen reports seriously! 🙌",
    images: [
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-01",
      name: "Juan Dela Cruz",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
      role: "citizen",
    },
    likes: 76,
    commentCount: 6,
    isAnnouncement: false,
    isPinned: false,
    createdAt: "2026-11-23T11:20:00Z",
  },
  {
    id: "post-004",
    content:
      "Join us this coming Saturday, 6:00 AM for the Brgy. Commonwealth Clean & Green Riverbank Drive! We will provide gloves, trash tongs, and snack packs. Together we can protect our waterways before typhoons hit.",
    images: [
      "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80",
    ],
    author: {
      id: "usr-04",
      name: "Teresa Garcia",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
      role: "citizen",
    },
    likes: 54,
    commentCount: 11,
    isAnnouncement: false,
    isPinned: false,
    createdAt: "2026-11-22T14:45:00Z",
  },
  {
    id: "post-005",
    content:
      "Notice regarding stray animals along Mayapis Street: Barangay Veterinary health officers will be conducting free rabies vaccinations and spay/neuter registrations at the community hall this Friday.",
    images: [],
    author: {
      id: "gov-003",
      name: "Barangay Veterinary Health Unit",
      avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=150&q=80",
      role: "barangay_official",
    },
    likes: 43,
    commentCount: 7,
    isAnnouncement: false,
    isPinned: false,
    createdAt: "2026-11-21T09:30:00Z",
  },
  {
    id: "post-006",
    content:
      "Just tested the new AI complaint submission tool on CIVICLINK — it automatically categorized my lighting report and pinpointed the GPS accurately. Impressed by the speed of triage!",
    images: [],
    author: {
      id: "usr-05",
      name: "Carlos Reyes",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
      role: "citizen",
    },
    likes: 38,
    commentCount: 3,
    isAnnouncement: false,
    isPinned: false,
    createdAt: "2026-11-20T18:10:00Z",
  },
];

export const mockNotifications: Notification[] = [
  {
    id: "notif-001",
    type: "status_update",
    title: "Complaint Status Updated",
    message:
      "Your report 'Severe Road Cave-in along Commonwealth Ave' has been moved to In Progress by DPWH.",
    relatedComplaintId: "comp-001",
    isRead: false,
    createdAt: "2026-11-23T14:30:00Z",
  },
  {
    id: "notif-002",
    type: "assignment",
    title: "Personnel Assigned",
    message:
      "Lead Lineman Roberto Tan was assigned to investigate the dangling live electric cables.",
    relatedComplaintId: "comp-003",
    isRead: false,
    createdAt: "2026-11-22T11:00:00Z",
  },
  {
    id: "notif-003",
    type: "duplicate_detected",
    title: "Duplicate Report Merged",
    message:
      "An existing report matching 'Flash Flooding in J.P. Rizal St.' was already filed. Your vote and details have been merged.",
    relatedComplaintId: "comp-002",
    isRead: true,
    createdAt: "2026-11-21T07:05:00Z",
  },
  {
    id: "notif-004",
    type: "announcement",
    title: "New Public Advisory",
    message:
      "QC Disaster Risk Reduction Office published an advisory on floodway dredging schedule.",
    isRead: true,
    createdAt: "2026-11-24T06:05:00Z",
  },
  {
    id: "notif-005",
    type: "comment",
    title: "New Official Comment",
    message:
      "Engr. Victoria Ramos commented: 'Structural repairs completed and validated with sonar load test.'",
    relatedComplaintId: "comp-009",
    isRead: true,
    createdAt: "2026-11-20T17:05:00Z",
  },
];

export const mockAnnouncements: Announcement[] = [
  {
    id: "ann-001",
    title: "Red Alert: Typhoon Preparation & Evacuation Center Protocols",
    content:
      "All barangay disaster coordinators are instructed to activate Level 3 emergency response centers. Pre-emptive evacuation for low-lying riverside communities is now in effect.",
    department: "National Disaster Risk Reduction & Management Council (NDRRMC)",
    author: {
      id: "gov-004",
      name: "Undersecretary Bernardo Flores",
      role: "barangay_official",
    },
    priority: "urgent",
    createdAt: "2026-11-24T05:00:00Z",
  },
  {
    id: "ann-002",
    title: "Public Consultation: Commonwealth Traffic Re-routing Masterplan",
    content:
      "Citizens are invited to attend the hybrid public hearing on the new dedicated busway and bicycle lane safety corridors this Friday at the City Hall Amphitheater.",
    department: "Metropolitan Manila Development Authority (MMDA)",
    author: {
      id: "gov-005",
      name: "Director Clarissa Medina",
      role: "barangay_official",
    },
    priority: "important",
    createdAt: "2026-11-23T10:00:00Z",
  },
  {
    id: "ann-003",
    title: "Launch of CIVICLINK AI Smart Incident Triaging in Metro Manila",
    content:
      "Starting this month, automated vision models and natural language processing will automatically group civic complaints, eliminate duplicates, and dispatch teams 4x faster.",
    department: "Department of Information and Communications Technology (DICT)",
    author: {
      id: "gov-006",
      name: "Secretary Jose Maria Santos",
      role: "barangay_official",
    },
    priority: "informational",
    createdAt: "2026-11-21T08:00:00Z",
  },
];

export const mockDashboardStats: DashboardStats = {
  totalComplaints: 1248,
  resolvedComplaints: 986,
  pendingComplaints: 184,
  criticalComplaints: 28,
  avgResolutionTime: "18.4 hrs",
  citizenSatisfaction: 94.2,
};
