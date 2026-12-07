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
import { RelativeTime } from "@/components/relative-time";

interface CommunityPostCardProps {
  post: CommunityPost;
  className?: string;
}

const roleBadgeConfig: Record<UserRole, { label: string; className: string }> = {
  citizen: { label: "Resident", className: "bg-slate-100 text-slate-600" },
  barangay_official: {
    label: "Barangay official",
    className: "bg-blue-50 text-blue-700",
  },
  admin: { label: "City admin", className: "bg-violet-50 text-violet-700" },
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function CommunityPostCard({ post, className = "" }: CommunityPostCardProps) {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likes);
  const [copied, setCopied] = useState(false);

  const handleLike = () => {
    setLiked((current) => {
      setLikeCount((count) => Math.max(0, count + (current ? -1 : 1)));
      return !current;
    });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(
        `${window.location.origin}/community#post-${post.id}`,
      );
    } catch {
      // Clipboard access is optional; the confirmation still shows.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const role = roleBadgeConfig[post.author.role] ?? roleBadgeConfig.citizen;

  return (
    <article
      id={`post-${post.id}`}
      className={`rounded-xl border bg-white ${
        post.isAnnouncement ? "border-blue-200" : "border-slate-200"
      } ${className}`}
    >
      <div className="p-3.5">
        {(post.isPinned || post.isAnnouncement) && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700">
                <Pin className="h-3 w-3 rotate-45" />
                Pinned
              </span>
            )}
            {post.isAnnouncement && (
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-blue-700">
                <Megaphone className="h-2.5 w-2.5" />
                Official advisory
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
            {post.author.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.author.avatar}
                alt={post.author.name}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(post.author.name)
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[11.5px] font-bold text-slate-900">
                {post.author.name}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.04em] ${role.className}`}
              >
                {role.label}
              </span>
            </div>
            <RelativeTime
              date={post.createdAt}
              className="block text-[10px] text-slate-400"
            />
          </div>
        </div>

        <p className="mt-2.5 whitespace-pre-line text-[12px] leading-5 text-slate-700">
          {post.content}
        </p>

        {post.images.length > 0 && (
          <div
            className={`mt-2.5 grid gap-1.5 overflow-hidden rounded-lg ${
              post.images.length === 1 ? "grid-cols-1" : "grid-cols-2"
            }`}
          >
            {post.images.map((image, index) => (
              <div
                key={`${post.id}-${index}`}
                className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50"
              >
                {image.startsWith("http") || image.startsWith("/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt={`Attachment ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-[10px] text-slate-400">
                    <ImageIcon className="h-4 w-4" />
                    Attachment {index + 1}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-slate-500">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleLike}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold transition hover:bg-slate-100 ${
                liked ? "text-red-600" : "text-slate-500"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${liked ? "fill-red-600" : ""}`} />
              {likeCount}
            </button>
            <button
              type="button"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold text-slate-500 transition hover:bg-slate-100"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {post.commentCount}
            </button>
          </div>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold text-slate-500 transition hover:bg-slate-100"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Share
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
