"use client";

import { useState } from "react";
import {
  Users,
  Send,
  Sparkles,
  TrendingUp,
  Megaphone,
  ShieldAlert,
  Heart,
  MessageCircle,
  HelpCircle,
  FileCheck2,
  CheckCircle,
  Hash,
} from "lucide-react";
import { mockCommunityPosts } from "@/lib/mock-data";
import { CommunityPost } from "@/lib/types";
import { CommunityPostCard } from "@/components/community-post-card";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const TRENDING_TOPICS = [
  { tag: "#CommonwealthSinkhole", count: "148 posts", category: "Road Works" },
  { tag: "#FloodWatchQC", count: "92 posts", category: "Disaster Risk" },
  { tag: "#MeralcoWireRestoration", count: "64 posts", category: "Electricity" },
  { tag: "#CleanCityDrive", count: "41 posts", category: "Sanitation" },
  { tag: "#BrgyPoblacionDrainage", count: "33 posts", category: "Flooding" },
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<CommunityPost[]>(mockCommunityPosts);
  const [newPostContent, setNewPostContent] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostContent.trim()) return;

    const newPost: CommunityPost = {
      id: `post-${Date.now()}`,
      content: newPostContent.trim(),
      images: [],
      author: {
        id: "usr-current",
        name: "Juan Dela Cruz (You)",
        avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
        role: "citizen",
      },
      likes: 0,
      commentCount: 0,
      isAnnouncement: false,
      isPinned: false,
      createdAt: new Date().toISOString(),
    };

    setPosts([newPost, ...posts]);
    setNewPostContent("");
  };

  const announcementPosts = posts.filter((p) => p.isAnnouncement);
  const trendingPosts = [...posts].sort(
    (a, b) => b.likes + b.commentCount - (a.likes + a.commentCount)
  );

  return (
    <div className="space-y-8 animate-fade-in pb-16">
      {/* Title */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Community Feed
          </h1>
          <Badge
            variant="secondary"
            className="text-xs px-2.5 py-0.5 font-bold rounded-full bg-primary/10 text-primary border-primary/20"
          >
            {posts.length} discussions
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Connect with neighbors, discuss local civic developments, and stay
          updated with barangay advisories.
        </p>
      </div>

      {/* Main Grid: Feed (2 cols) & Sidebar (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column (2 Cols): Create Post + Tabs + Feed */}
        <div className="lg:col-span-2 space-y-6">
          {/* Create Post Area */}
          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Avatar className="h-10 w-10 border border-border/80 shrink-0">
                  <AvatarImage
                    src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80"
                    alt="Juan Dela Cruz"
                  />
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                    JD
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 space-y-3">
                  <Textarea
                    placeholder="Share a neighborhood update, community project, or civic notice..."
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    className="min-h-[90px] bg-background text-sm leading-relaxed resize-none"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-muted-foreground">
                      Visible to all verified local residents
                    </span>
                    <Button
                      onClick={handleCreatePost}
                      disabled={!newPostContent.trim()}
                      className="gap-2 font-semibold h-9 px-4 bg-primary text-primary-foreground"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Post</span>
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Feed Tabs */}
          <Tabs
            defaultValue="all"
            value={activeTab}
            onValueChange={setActiveTab}
            className="space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border/50 pb-2">
              <TabsList className="bg-muted/60 p-1">
                <TabsTrigger value="all" className="gap-2 text-xs sm:text-sm">
                  <Users className="h-3.5 w-3.5" />
                  <span>All Posts</span>
                </TabsTrigger>
                <TabsTrigger
                  value="announcements"
                  className="gap-2 text-xs sm:text-sm"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Announcements</span>
                  {announcementPosts.length > 0 && (
                    <span className="ml-1 rounded-full bg-primary/20 px-1.5 py-0.2 text-[10px] font-bold">
                      {announcementPosts.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="trending"
                  className="gap-2 text-xs sm:text-sm"
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Trending</span>
                </TabsTrigger>
              </TabsList>
            </div>

            {/* TAB: All Posts */}
            <TabsContent value="all" className="space-y-4 m-0">
              {posts.map((post) => (
                <CommunityPostCard key={post.id} post={post} />
              ))}
            </TabsContent>

            {/* TAB: Announcements */}
            <TabsContent value="announcements" className="space-y-4 m-0">
              {announcementPosts.length > 0 ? (
                announcementPosts.map((post) => (
                  <CommunityPostCard key={post.id} post={post} />
                ))
              ) : (
                <div className="p-10 text-center rounded-xl border border-dashed border-border bg-card/40 text-muted-foreground text-sm">
                  No official announcements posted at this time.
                </div>
              )}
            </TabsContent>

            {/* TAB: Trending */}
            <TabsContent value="trending" className="space-y-4 m-0">
              {trendingPosts.map((post) => (
                <CommunityPostCard key={post.id} post={post} />
              ))}
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Sidebar (1 Col): Trending Topics & Guidelines */}
        <div className="space-y-6">
          {/* Trending Topics Card */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <span>Trending Civic Topics</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Active municipal discussions this week
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3.5">
              {TRENDING_TOPICS.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between pb-2.5 border-b border-border/40 last:border-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground hover:text-primary transition-colors cursor-pointer flex items-center gap-1">
                      <span>{item.tag}</span>
                    </p>
                    <span className="text-[11px] text-muted-foreground">
                      {item.category}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-medium">
                    {item.count}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Community Guidelines Card */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <span>Community Guidelines</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Respectful Dialogue:</strong> Maintain
                  courteous discourse with neighbors and city representatives.
                </span>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Verifiable Facts:</strong> Provide
                  accurate descriptions and authentic photographs for all civic reports.
                </span>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Privacy Protection:</strong> Avoid
                  posting personal phone numbers, license plates, or minors without consent.
                </span>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Zero Spam:</strong> Strictly no
                  unsolicited commercial promotions or political smear campaigns.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
