"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { stripImageMetadata } from "@/lib/strip-image-metadata";
import { playSound } from "@/lib/sounds";
import { ArrowUp, Image as ImageIcon, Loader2, X } from "lucide-react";
import { MAX_FORUM_MEDIA, MAX_FORUM_TEXT } from "@/lib/validation/forum";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from "@/lib/validation/upload";
import { cn } from "@/lib/utils";
import { ComposerTextarea } from "@/components/ui/composer-textarea";
import { GifPicker } from "./gif-picker";
import type { CommentAttachment, ForumComment } from "./types";

interface ReplyBarProps {
  postId: string;
  onPosted: (comment: ForumComment) => void;
  placeholder?: string;
  className?: string;
  /** Set (with a fresh key) to start a reply: fills the box and focuses it. */
  prefill?: { text: string; key: number } | null;
}

type PendingAttachment =
  | { kind: "file"; file: File; preview: string; contentType: string }
  | { kind: "gif"; url: string; preview: string; contentType: "image/gif" };

/** Avatar + pill input that posts a comment with optional attachments or GIFs. */
export function ReplyBar({ postId, onPosted, placeholder = "Post your reply", className, prefill }: ReplyBarProps) {
  const { data: session } = useSession();
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [gifOpen, setGifOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!prefill) return;
    setDraft((d) => (prefill.text && !d.startsWith(prefill.text) ? prefill.text + d : d));
    const box = rootRef.current?.querySelector("textarea");
    if (box) {
      box.focus();
      requestAnimationFrame(() => box.setSelectionRange(box.value.length, box.value.length));
    }
  }, [prefill]);

  if (!session?.user) return null;

  function handleFilesSelected(selected: File[]) {
    const room = MAX_FORUM_MEDIA - attachments.length;
    if (selected.length > room) {
      toast.error(`You can attach up to ${MAX_FORUM_MEDIA} photos, videos, or GIFs.`);
    }
    const accepted: PendingAttachment[] = [];
    for (const file of selected.slice(0, Math.max(room, 0))) {
      const isImage = file.type in ALLOWED_IMAGE_TYPES;
      const isVideo = file.type in ALLOWED_VIDEO_TYPES;
      if (!isImage && !isVideo) {
        toast.error("Only images, GIFs, or videos are allowed.");
        continue;
      }
      const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > maxBytes) {
        toast.error(`${file.name} is too large — max ${Math.round(maxBytes / (1024 * 1024))}MB.`);
        continue;
      }
      accepted.push({
        kind: "file",
        file,
        preview: URL.createObjectURL(file),
        contentType: file.type,
      });
    }
    if (accepted.length > 0) {
      setAttachments((prev) => [...prev, ...accepted]);
    }
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => {
      const target = prev[index];
      if (target?.kind === "file") URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function uploadFile(original: File): Promise<CommentAttachment | null> {
    const file = await stripImageMetadata(original);
    const signRes = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "forum", contentType: file.type, fileSizeBytes: file.size }),
    });
    const signData = await signRes.json().catch(() => null);
    if (!signRes.ok || !signData?.uploadUrl) {
      toast.error(signData?.error?.message ?? `Could not upload file (${signRes.status}).`);
      return null;
    }
    let putRes: Response;
    try {
      putRes = await fetch(signData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
    } catch (err) {
      // Usually the storage bucket's CORS rules don't allow this origin.
      console.error("[reply-bar] upload PUT blocked", err);
      toast.error("Upload was blocked by storage (check the bucket's CORS settings).");
      return null;
    }
    if (!putRes.ok) {
      console.error("[reply-bar] upload PUT failed", putRes.status, await putRes.text().catch(() => ""));
      toast.error(`Upload failed (${putRes.status}). Please try again.`);
      return null;
    }
    return { url: signData.publicUrl as string, contentType: file.type };
  }

  const canSend = Boolean(draft.trim() || attachments.length > 0);

  async function submit() {
    const text = draft.trim();
    if ((!text && attachments.length === 0) || submitting) return;
    setSubmitting(true);
    try {
      const uploaded: CommentAttachment[] = [];
      for (const item of attachments) {
        if (item.kind === "gif") {
          uploaded.push({ url: item.url, contentType: item.contentType });
        } else {
          const res = await uploadFile(item.file);
          if (!res) return;
          uploaded.push(res);
        }
      }

      const res = await fetch(`/api/forum/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          ...(uploaded.length > 0 ? { attachments: uploaded } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.comment) {
        console.error("[reply-bar] comment POST failed", res.status, data);
        toast.error(data?.error?.message ?? `Could not post your comment (${res.status}).`);
        return;
      }
      playSound("send");
      onPosted(data.comment);
      setDraft("");
      for (const item of attachments) {
        if (item.kind === "file") URL.revokeObjectURL(item.preview);
      }
      setAttachments([]);
      setGifOpen(false);
    } catch (err) {
      console.error("[reply-bar] submit failed", err);
      toast.error("Could not post your comment. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("flex flex-col", className)}>
      <GifPicker
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(gif) => {
          if (attachments.length >= MAX_FORUM_MEDIA) {
            toast.error(`You can attach up to ${MAX_FORUM_MEDIA} items.`);
            return;
          }
          setAttachments((prev) => [
            ...prev,
            { kind: "gif", url: gif.url, preview: gif.previewUrl, contentType: "image/gif" },
          ]);
        }}
      />

      {attachments.length > 0 && (
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
          {attachments.map((item, idx) => (
            <div key={idx} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-neutral-900 light:border-black/15 light:bg-white">
              {item.contentType.startsWith("video/") ? (
                <video src={item.preview} className="h-full w-full object-cover" muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.preview} alt="" className="h-full w-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => removeAttachment(idx)}
                aria-label="Remove attachment"
                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={session.user.image ?? "/icons/avatar-placeholder.svg"}
          alt=""
          className="h-9 w-9 shrink-0 rounded-full bg-neutral-800 object-cover light:bg-neutral-100"
        />

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFilesSelected(Array.from(e.target.files));
            e.target.value = "";
          }}
        />

        <div className="relative flex min-w-0 flex-1 items-end rounded-[22px] bg-white/10 pr-1.5 focus-within:ring-2 focus-within:ring-white/25 light:bg-black/[0.06] light:focus-within:ring-black/20">
          <ComposerTextarea
            value={draft}
            onValueChange={(v) => setDraft(v.slice(0, MAX_FORUM_TEXT))}
            onSubmit={submit}
            placeholder={placeholder}
            aria-label="Reply"
            className="min-h-11 min-w-0 flex-1 bg-transparent py-2.5 pl-4 pr-2 text-[15px] leading-6 text-white outline-none placeholder:text-neutral-400 light:text-neutral-900 light:placeholder:text-neutral-500"
          />

          <div className="flex shrink-0 items-center gap-1 pb-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={submitting || attachments.length >= MAX_FORUM_MEDIA}
              aria-label="Add attachment"
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-35 light:text-neutral-700 light:hover:bg-black/[0.06] light:hover:text-neutral-900"
            >
              <ImageIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setGifOpen((v) => !v)}
              disabled={submitting || attachments.length >= MAX_FORUM_MEDIA}
              aria-label="Add GIF"
              className={cn(
                "flex h-8 items-center justify-center rounded-full px-2 text-[11px] font-bold tracking-wide transition-colors disabled:opacity-35",
                gifOpen ? "bg-white text-black light:bg-neutral-900 light:text-white" : "text-neutral-300 hover:bg-white/10 hover:text-white light:text-neutral-700 light:hover:bg-black/[0.06] light:hover:text-neutral-900",
              )}
            >
              GIF
            </button>
            {canSend && (
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                aria-label="Send reply"
                className="flex h-8 w-8 min-h-0 items-center justify-center rounded-full bg-pearl text-slate-navy disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" strokeWidth={2.6} />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
