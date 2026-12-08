import React from "react";
import {
  Zap,
  Waves,
  TreePine,
  Droplets,
  Construction,
  Trash2,
  ShieldAlert,
  Volume2,
  Building2,
  HelpCircle,
  type LucideIcon,
} from "lucide-react";
import { ComplaintCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CategoryIconProps {
  category: ComplaintCategory;
  className?: string;
  size?: number;
}

interface CategoryConfig {
  icon: LucideIcon;
  colorClass: string;
  label: string;
}

export const categoryConfig: Record<ComplaintCategory, CategoryConfig> = {
  electricity: {
    icon: Zap,
    colorClass: "text-yellow-500",
    label: "Electricity",
  },
  flooding: {
    icon: Waves,
    colorClass: "text-teal-500",
    label: "Flooding",
  },
  illegal_logging: {
    icon: TreePine,
    colorClass: "text-emerald-500",
    label: "Illegal Logging",
  },
  water_supply: {
    icon: Droplets,
    colorClass: "text-cyan-500",
    label: "Water Supply",
  },
  road_damage: {
    icon: Construction,
    colorClass: "text-orange-500",
    label: "Road Damage",
  },
  waste_management: {
    icon: Trash2,
    colorClass: "text-amber-600",
    label: "Waste Management",
  },
  public_safety: {
    icon: ShieldAlert,
    colorClass: "text-red-500",
    label: "Public Safety",
  },
  noise_complaint: {
    icon: Volume2,
    colorClass: "text-purple-500",
    label: "Noise Complaint",
  },
  infrastructure: {
    icon: Building2,
    colorClass: "text-gray-500",
    label: "Infrastructure",
  },
  other: {
    icon: HelpCircle,
    colorClass: "text-muted-foreground",
    label: "Other",
  },
};

export function CategoryIcon({
  category,
  className,
  size = 18,
}: CategoryIconProps) {
  const config = categoryConfig[category] || categoryConfig.other;
  const Icon = config.icon;

  return (
    <Icon
      size={size}
      className={cn("shrink-0", config.colorClass, className)}
      aria-label={config.label}
    />
  );
}
