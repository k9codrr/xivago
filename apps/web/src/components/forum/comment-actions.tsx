"use client";

import { Bookmark, MessageCircle, Repeat2, Send } from "lucide-react";
import { toast } from "sonner";
import { haptic } from "@/lib/haptics";
import { bumpReaction, clearMyReaction } from "@/lib/forum-client";
import { formatCount } from "@/lib/format-count";
import { cn } from "@/lib/utils";
import { ReactionBar } from "./reaction-bar";
import type { ForumComment } from "./types";

export type UpdateComment = (commentId: string, updater: (comment: ForumComment) => ForumComment) => void;

/** Applies a change instantly, sends it, and rolls it back if the server refuses. */
async function optimistic(
  comment: ForumComment,
  onUpdate: UpdateComment,
  apply: (c: ForumComment) => ForumComment,
  request: () => Promise<Response>,
  reconcile?: (c: ForumComment, data: { count?: number }) => ForumComment,
) {
  onUpdate(comment.id, apply);
  const res = await request().catch(() => null);
  if (!res?.ok) {
    onUpdate(comment.id, () => comment);
    void haptic("error");
    toast.error("Couldn't update that. Try again.");
    return;
  }
  if (reconcile) {
    const data = await res.json().catch(() => ({}));
    onUpdate(comment.id, (c) => reconcile(c, data));
  }
}

export function likeComment(comment: ForumComment, onUpdate: UpdateComment, emoji: string) {
  void haptic("light");
  return optimistic(
    comment,
    onUpdate,
    (c) => ({ ...c, reactions: bumpReaction(c.reactions, emoji) }),
    () =>
      fetch(`/api/forum/comments/${comment.id}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      }),
  );
}

export function unlikeComment(comment: ForumComment, onUpdate: UpdateComment) {
  void haptic("light");
  return optimistic(
    comment,
    onUpdate,
    (c) => ({ ...c, reactions: clearMyReaction(c.reactions) }),
    () => fetch(`/api/forum/comments/${comment.id}/react`, { method: "DELETE" }),
  );
}

function toggleRepost(comment: ForumComment, onUpdate: UpdateComment) {
  void haptic("medium");
  const on = !comment.isReposted;
  return optimistic(
    comment,
    onUpdate,
    (c) => ({ ...c, isReposted: on, repostCount: Math.max(0, c.repostCount + (on ? 1 : -1)) }),
    () => fetch(`/api/forum/comments/${comment.id}/repost`, { method: on ? "POST" : "DELETE" }),
    (c, data) => (typeof data.count === "number" ? { ...c, repostCount: data.count } : c),
  );
}

function toggleBookmark(comment: ForumComment, onUpdate: UpdateComment) {
  void haptic("light");
  const on = !comment.isBookmarked;
  return optimistic(
    comment,
    onUpdate,
    (c) => ({ ...c, isBookmarked: on, bookmarkCount: Math.max(0, c.bookmarkCount + (on ? 1 : -1)) }),
    () => fetch(`/api/forum/comments/${comment.id}/bookmark`, { method: on ? "POST" : "DELETE" }),
    (c, data) => (typeof data.count === "number" ? { ...c, bookmarkCount: data.count } : c),
  ).then(() => {
    if (on) toast.success("Saved to bookmarks");
  });
}

async function shareComment(comment: ForumComment) {
  void haptic("light");
  const url = `${window.location.origin}/forum/${comment.postId}?comment=${comment.id}`;
  const title = `${comment.sender.companyName ?? comment.sender.name} on xivago`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text: comment.text.slice(0, 140), url });
      return;
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return; // they closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    toast.error("Couldn't copy the link.");
  }
}

function Count({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span className="text-xs tabular-nums">{formatCount(n)}</span>;
}

interface CommentActionsProps {
  comment: ForumComment;
  onUpdate: UpdateComment;
  onReply: (comment: ForumComment) => void;
  size?: number;
  className?: string;
}

/** Like · reply · repost · save · share row under a comment. */
export function CommentActions({ comment, onUpdate, onReply, size = 16, className }: CommentActionsProps) {
  const icon = { width: size, height: size };
  const base = "flex items-center gap-1.5 transition-colors";

  return (
    <div data-post-no-open className={cn("flex max-w-[300px] items-center justify-between pr-2", className)}>
      <ReactionBar
        total={comment.reactions.total}
        myReaction={comment.reactions.myReaction}
        onReact={(emoji) => void likeComment(comment, onUpdate, emoji)}
        onRemove={() => void unlikeComment(comment, onUpdate)}
        size={size}
      />
      <button
        type="button"
        aria-label="Reply"
        onClick={() => {
          void haptic("light");
          onReply(comment);
        }}
        className={cn(base, "text-neutral-400 hover:text-brand-600 light:text-neutral-500")}
      >
        <MessageCircle style={icon} />
      </button>
      <button
        type="button"
        aria-label={comment.isReposted ? "Undo repost" : "Repost"}
        aria-pressed={comment.isReposted}
        onClick={() => void toggleRepost(comment, onUpdate)}
        className={cn(base, comment.isReposted ? "text-mint" : "text-neutral-400 hover:text-mint light:text-neutral-500")}
      >
        <Repeat2 style={icon} strokeWidth={comment.isReposted ? 2.5 : 2} />
        <Count n={comment.repostCount} />
      </button>
      <button
        type="button"
        aria-label={comment.isBookmarked ? "Remove from bookmarks" : "Save"}
        aria-pressed={comment.isBookmarked}
        onClick={() => void toggleBookmark(comment, onUpdate)}
        className={cn(base, comment.isBookmarked ? "text-amber-400" : "text-neutral-400 hover:text-amber-400 light:text-neutral-500")}
      >
        <Bookmark style={icon} className={cn(comment.isBookmarked && "fill-current")} />
      </button>
      <button
        type="button"
        aria-label="Share"
        onClick={() => void shareComment(comment)}
        className={cn(base, "text-neutral-400 hover:text-brand-600 light:text-neutral-500")}
      >
        <Send style={{ width: size - 1, height: size - 1 }} />
      </button>
    </div>
  );
}
