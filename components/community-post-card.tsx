"use client";

import React, { useState } from "react";
import {
  Heart,
  MessageCircle,
  Share2,
  Megaphone,
  Pin,
  Check,
  ImageIcon,
} from "lucide-react";
import { CommunityPost, UserRole } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/relative-time";
import { cn } from "@/lib/utils";

interface CommunityPostCardProps {
  post: CommunityPost;
  className?: string;
}

const roleBadgeConfig: Record<
  UserRole,
  { label: string; className: string }
> = {
  citizen: {
    label: "Citizen",
    className:
      "bg-muted text-muted-foreground border-border hover:bg-muted font-normal text-[11px]",
  },
  barangay_official: {
    label: "Barangay Official",
    className:
      "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-900 font-medium text-[11px]",
  },
  admin: {
    label: "Admin",
    className:
      "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-900 font-medium text-[11px]",
  },
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function CommunityPostCard({ post, className }: CommunityPostCardProps) {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likes);
  const [copied, setCopied] = useState(false);

  const handleLike = () => {
    if (liked) {
      setLiked(false);
      setLikeCount((prev) => Math.max(0, prev - 1));
    } else {
      setLiked(true);
      setLikeCount((prev) => prev + 1);
    }
  };

  const handleShare = async () => {
    try {
      if (typeof window !== "undefined" && navigator?.clipboard) {
        await navigator.clipboard.writeText(
          `${window.location.origin}/community#post-${post.id}`
        );
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const roleConfig = roleBadgeConfig[post.author.role] || roleBadgeConfig.citizen;

  return (
    <Card
      id={`post-${post.id}`}
      className={cn(
        "transition-all duration-200 bg-card border-border/80 hover:shadow-md overflow-hidden",
        post.isAnnouncement && "border-l-4 border-l-blue-500 bg-blue-50/10 dark:bg-blue-950/10",
        className
      )}
    >
      <CardContent className="p-5 space-y-4">
        {/* Top Badges: Pinned / Official Announcement */}
        {(post.isPinned || post.isAnnouncement) && (
          <div className="flex flex-wrap items-center gap-2 pb-1 text-xs">
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                <Pin className="h-3.5 w-3.5 fill-primary/20 rotate-45" />
                <span>Pinned Post</span>
              </span>
            )}
            {post.isAnnouncement && (
              <Badge
                variant="outline"
                className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-900 shadow-none text-xs font-semibold"
              >
                <Megaphone className="h-3 w-3" />
                <span>Official Announcement</span>
              </Badge>
            )}
          </div>
        )}

        {/* Author Info Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar className="h-10 w-10 border border-border shrink-0">
              <AvatarImage src={post.author.avatar} alt={post.author.name} />
              <AvatarFallback className="font-semibold text-xs">
                {getInitials(post.author.name)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm text-foreground truncate">
                  {post.author.name}
                </span>
                <Badge variant="outline" className={cn("px-1.5 py-0", roleConfig.className)}>
                  {roleConfig.label}
                </Badge>
              </div>
              <RelativeTime
                date={post.createdAt}
                className="text-xs text-muted-foreground"
              />
            </div>
          </div>
        </div>

        {/* Post Content */}
        <div className="text-sm text-foreground whitespace-pre-line leading-relaxed">
          {post.content}
        </div>

        {/* Image Grid */}
        {post.images && post.images.length > 0 && (
          <div
            className={cn(
              "grid gap-2 rounded-xl overflow-hidden mt-2",
              post.images.length === 1 && "grid-cols-1",
              post.images.length === 2 && "grid-cols-2",
              post.images.length >= 3 && "grid-cols-2 sm:grid-cols-3"
            )}
          >
            {post.images.map((img, index) => (
              <div
                key={index}
                className="relative aspect-video rounded-lg overflow-hidden bg-muted/50 border border-border/60 flex items-center justify-center group/img"
              >
                {img.startsWith("http") || img.startsWith("/") ? (
                  <img
                    src={img}
                    alt={`Attached image ${index + 1}`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-4 text-muted-foreground gap-1 bg-gradient-to-br from-muted/60 to-muted/20 w-full h-full">
                    <ImageIcon className="h-6 w-6 opacity-60" />
                    <span className="text-[11px] font-medium opacity-75">
                      Image attachment {index + 1}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-muted-foreground text-xs">
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Like Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLike}
              className={cn(
                "h-8 px-2.5 gap-1.5 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors",
                liked && "text-red-600 hover:text-red-700 font-semibold"
              )}
            >
              <Heart
                className={cn(
                  "h-4 w-4 transition-transform active:scale-125",
                  liked && "fill-red-600 text-red-600"
                )}
              />
              <span>{likeCount}</span>
            </Button>

            {/* Comment Button */}
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 gap-1.5 hover:text-foreground"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{post.commentCount}</span>
            </Button>
          </div>

          {/* Share Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleShare}
            className="h-8 px-2.5 gap-1.5 hover:text-foreground"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
