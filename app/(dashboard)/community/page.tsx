"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FilePlus2,
  Hash,
  Megaphone,
  Send,
  TrendingUp,
  Users,
} from "lucide-react";
import { mockCommunityPosts } from "@/lib/mock-data";
import type { CommunityPost } from "@/lib/types";
import { CommunityPostCard } from "@/components/community-post-card";

const TRENDING_TOPICS = [
  { tag: "#CommonwealthSinkhole", count: 148, category: "Road works" },
  { tag: "#FloodWatchQC", count: 92, category: "Disaster risk" },
  { tag: "#MeralcoWireRestoration", count: 64, category: "Electricity" },
  { tag: "#CleanCityDrive", count: 41, category: "Sanitation" },
  { tag: "#BrgyPoblacionDrainage", count: 33, category: "Flooding" },
];

const GUIDELINES = [
  ["Respectful dialogue", "Keep exchanges with neighbours and city staff courteous."],
  ["Verifiable facts", "Describe what you saw and attach authentic photos."],
  ["Privacy", "Never post phone numbers, plates, or minors without consent."],
  ["No spam", "No commercial promotions or political campaigning."],
];

type FeedFilter = "all" | "announcements" | "trending";

const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: "all", label: "All posts" },
  { value: "announcements", label: "Announcements" },
  { value: "trending", label: "Trending" },
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<CommunityPost[]>(mockCommunityPosts);
  const [content, setContent] = useState("");
  const [filter, setFilter] = useState<FeedFilter>("all");

  const announcements = useMemo(
    () => posts.filter((post) => post.isAnnouncement),
    [posts],
  );

  const visible = useMemo(() => {
    if (filter === "announcements") return announcements;
    if (filter === "trending") {
      return [...posts].sort(
        (a, b) => b.likes + b.commentCount - (a.likes + a.commentCount),
      );
    }
    return posts;
  }, [announcements, filter, posts]);

  const publish = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    const post: CommunityPost = {
      id: `post-${Date.now()}`,
      content: trimmed,
      images: [],
      author: {
        id: "usr-current",
        name: "Juan Dela Cruz (you)",
        avatar:
          "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
        role: "citizen",
      },
      likes: 0,
      commentCount: 0,
      isAnnouncement: false,
      isPinned: false,
      createdAt: new Date().toISOString(),
    };

    setPosts((current) => [post, ...current]);
    setContent("");
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
            Barangay conversations
          </p>
          <h1 className="mt-1 text-[20px] font-extrabold tracking-tight text-slate-900">
            Community Feed
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            Purok updates, neighbour discussions and official advisories in one thread.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[10.5px] font-semibold text-slate-600">
            <Users className="h-3 w-3" />
            {posts.length} posts
          </span>
          <Link
            href="/reports/submit"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <FilePlus2 className="h-3 w-3" />
            File a sumbong
          </Link>
        </div>
      </header>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* min-w-0: a grid item defaults to min-width:auto, so a wide child
            stretched the column past the phone and clipped its right edge. */}
        <div className="min-w-0 space-y-3">
          <form
            onSubmit={publish}
            className="rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-blue-700">
                JD
              </span>
              <div className="min-w-0 flex-1">
                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Share a neighbourhood update, purok project, or civic notice..."
                  aria-label="Write a community post"
                  className="min-h-[76px] w-full resize-none rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-[12px] leading-5 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    Visible to verified residents of your barangay
                  </span>
                  <button
                    type="submit"
                    disabled={!content.trim()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    Post
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white px-2 py-1.5">
            <div
              role="group"
              aria-label="Filter community posts"
              className="flex items-center gap-1 overflow-x-auto scroll-smooth pb-1 touch-pan-x"
            >
              {FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[10.5px] font-semibold transition ${
                    filter === item.value
                      ? "bg-slate-900 text-white"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {item.value === "announcements" && <Megaphone className="h-3 w-3" />}
                  {item.value === "trending" && <TrendingUp className="h-3 w-3" />}
                  {item.label}
                  {item.value === "announcements" && announcements.length > 0 && (
                    <span
                      className={`rounded px-1 text-[10px] font-bold ${
                        filter === item.value
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {announcements.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="px-1 pt-0.5 text-right text-[10px] text-slate-400">
              {visible.length} showing
            </p>
          </div>

          <div className="space-y-2.5">
            {visible.map((post) => (
              <CommunityPostCard key={post.id} post={post} />
            ))}
            {visible.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-[11.5px] text-slate-500">
                No official advisories yet. Residents can still post updates.
              </p>
            )}
          </div>
        </div>

        <aside className="min-w-0 space-y-3">
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
              <h2 className="text-[11.5px] font-bold text-slate-900">
                Trending civic topics
              </h2>
              <TrendingUp className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <ul className="divide-y divide-slate-100">
              {TRENDING_TOPICS.map((topic) => (
                <li
                  key={topic.tag}
                  className="flex items-center justify-between gap-2 px-3.5 py-2"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 truncate text-[11px] font-semibold text-slate-800">
                      <Hash className="h-3 w-3 shrink-0 text-slate-300" />
                      {topic.tag.replace("#", "")}
                    </span>
                    <span className="block text-[10.5px] text-slate-400">
                      {topic.category}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-600">
                    {topic.count}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
              <h2 className="text-[11.5px] font-bold text-slate-900">
                Community guidelines
              </h2>
              <CheckCircle2 className="h-3.5 w-3.5 text-blue-500" />
            </div>
            <ul className="space-y-2 px-3.5 py-3">
              {GUIDELINES.map(([title, body]) => (
                <li key={title} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-blue-500" />
                  <span className="text-[10.5px] leading-4 text-slate-500">
                    <strong className="font-semibold text-slate-800">{title}.</strong>{" "}
                    {body}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
