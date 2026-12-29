"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ExternalLink,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Smile,
  Sparkles,
  X,
} from "lucide-react";
import type { ContentItem, SelectedComment } from "@/lib/types";
import { InstagramEmbed } from "@/components/shared/InstagramEmbed";

interface CommentsModalProps {
  item: ContentItem | null;
  onClose: () => void;
}

interface DisplayComment extends SelectedComment {
  id: string;
  timeLabel: string;
  isUserLocal?: boolean;
}

const AVATAR_TONES = [
  "bg-primary-soft text-primary-indigo",
  "bg-secondary-soft text-secondary-coral-dark",
  "bg-tertiary-soft text-mint-dark",
  "bg-warning-soft text-deep-charcoal",
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}j`;
  const days = Math.floor(hours / 24);
  return `${days}h`;
}

function formatLongTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} menit yang lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari yang lalu`;
}

export function CommentsModal({ item, onClose }: CommentsModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [likedPost, setLikedPost] = useState(false);
  const [savedPost, setSavedPost] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [likedCommentIds, setLikedCommentIds] = useState<Record<string, boolean>>({});
  const [localComments, setLocalComments] = useState<DisplayComment[]>([]);
  const [draftComment, setDraftComment] = useState("");

  useEffect(() => {
    if (!item) return;
    setLikedPost(false);
    setSavedPost(false);
    setMenuOpen(false);
    setLikedCommentIds({});
    setLocalComments([]);
    setDraftComment("");

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [item, onClose]);

  if (!item) return null;

  const creatorHandle = item.creator_name.replace(/^@/, "");
  const creatorInitials = creatorHandle.slice(0, 2).toUpperCase();

  const adminComments: DisplayComment[] = (item.selected_comments || []).map(
    (c, idx) => ({
      ...c,
      id: `admin_${idx}`,
      timeLabel: formatRelativeTime(item.created_at),
    })
  );

  const allComments: DisplayComment[] = [...adminComments, ...localComments];

  function handleLikePost() {
    if (!item) return;
    setLikedPost((prev) => !prev);
    if (item.instagram_url) {
      window.open(item.instagram_url, "_blank", "noopener,noreferrer");
    }
  }

  async function handleSharePost() {
    if (!item) return;
    const shareUrl = `${window.location.origin}/challenge/${item.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore cancelled share
    }
  }

  function handleToggleCommentLike(id: string) {
    setLikedCommentIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleReplyClick(author: string) {
    const clean = author.replace(/^@/, "");
    setDraftComment(`@${clean} `);
    inputRef.current?.focus();
  }

  function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    const text = draftComment.trim();
    if (!text) return;

    setLocalComments((prev) => [
      ...prev,
      {
        id: `local_${Date.now()}`,
        author: "kamu",
        text,
        timeLabel: "Baru saja",
        isUserLocal: true,
      },
    ]);
    setDraftComment("");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Komentar ${item.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 md:p-8 bg-deep-charcoal/70"
      onClick={onClose}
    >
      {/* Floating Close Button (Top Right, Instagram Web style) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup modal komentar"
        className="hidden sm:flex fixed top-4 right-5 z-[60] w-10 h-10 rounded-full bg-deep-charcoal/60 hover:bg-deep-charcoal text-pure-white items-center justify-center transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Split Modal Container */}
      <div
        data-tour="comments-modal"
        className="w-full h-full sm:h-[86vh] sm:max-h-[760px] sm:max-w-[1040px] sm:rounded-[16px] bg-pure-white border border-border-gray shadow-2xl overflow-hidden flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT PANE: Post Media (Desktop/Tablet) */}
        <div className="hidden md:flex md:w-[56%] bg-deep-charcoal items-center justify-center overflow-y-auto no-scrollbar">
          <div className="w-full">
            <InstagramEmbed
              url={item.instagram_url}
              thumbnailUrl={item.thumbnail_url}
              title={item.title}
              eager
            />
          </div>
        </div>

        {/* RIGHT PANE: Instagram-style Header + Scrollable Comments + Action Bar + Input */}
        <div className="flex-1 md:w-[44%] flex flex-col h-full bg-pure-white md:border-l border-border-gray min-w-0">
          {/* 1. Post Creator Header */}
          <header className="relative px-4 py-3 border-b border-border-gray flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full p-[2px] bg-primary-indigo shrink-0">
                <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-xs text-primary-indigo">
                  {creatorInitials}
                </div>
              </div>
              <span className="font-headline font-bold text-sm text-deep-charcoal truncate">
                {creatorHandle}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Opsi postingan"
                className="w-8 h-8 rounded-full hover:bg-light-gray text-deep-charcoal flex items-center justify-center transition-colors"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="sm:hidden w-8 h-8 rounded-full hover:bg-light-gray text-deep-charcoal flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {menuOpen && (
              <div className="absolute right-4 top-12 z-20 w-44 rounded-[14px] border border-border-gray bg-pure-white shadow-soft p-1.5 flex flex-col gap-0.5">
                <Link
                  href={`/challenge/${item.id}`}
                  onClick={onClose}
                  className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-primary-indigo hover:bg-primary-soft transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mulai Challenge</span>
                </Link>
                <a
                  href={item.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-deep-charcoal hover:bg-light-gray transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-muted-ink" />
                  <span>Buka di Instagram</span>
                </a>
              </div>
            )}
          </header>

          {/* 2. Scrollable Caption + Comments Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-5">
            {/* Pinned Creator Title Row (IG style) */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full p-[1.5px] bg-primary-indigo shrink-0 mt-0.5">
                <div className="w-full h-full rounded-full bg-warm-cream border border-pure-white flex items-center justify-center font-headline font-extrabold text-[11px] text-primary-indigo">
                  {creatorInitials}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] text-deep-charcoal leading-snug break-words">
                  <span className="font-headline font-bold mr-1.5">
                    {creatorHandle}
                  </span>
                  <span>{item.title}</span>
                </p>
                <span className="text-[11px] text-subtle-ink mt-1.5 block">
                  {formatRelativeTime(item.created_at)}
                </span>
              </div>
            </div>

            {/* Admin-Selected Comments List */}
            {allComments.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-1.5 text-muted-ink">
                <MessageCircle className="w-7 h-7 text-subtle-ink" />
                <p className="text-sm font-headline font-bold text-deep-charcoal">
                  Belum ada komentar
                </p>
              </div>
            ) : (
              allComments.map((comment, idx) => {
                const handle = comment.author.replace(/^@/, "");
                const initials = handle.slice(0, 2).toUpperCase();
                const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];
                const isLiked = Boolean(likedCommentIds[comment.id]);

                return (
                  <div key={comment.id} className="flex items-start gap-3 group">
                    <div
                      className={`w-8 h-8 rounded-full font-headline font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5 ${avatarTone}`}
                    >
                      {initials}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] text-deep-charcoal leading-snug break-words">
                        <span className="font-headline font-bold mr-1.5">
                          {handle}
                        </span>
                        <span>{comment.text}</span>
                      </p>

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-subtle-ink">
                        <span>{comment.timeLabel}</span>
                        {isLiked && (
                          <span className="font-semibold text-muted-ink">1 suka</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReplyClick(handle)}
                          className="font-semibold hover:text-deep-charcoal transition-colors"
                        >
                          Balas
                        </button>
                        {comment.perspective && (
                          <span className="px-2 py-0.2 rounded-full bg-primary-soft text-primary-indigo text-[10px] font-bold">
                            {comment.perspective}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleCommentLike(comment.id)}
                      aria-label={isLiked ? "Batal suka komentar" : "Sukai komentar"}
                      className={`mt-1 p-1 transition-transform active:scale-90 shrink-0 ${
                        isLiked
                          ? "text-secondary-coral"
                          : "text-subtle-ink hover:text-deep-charcoal"
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isLiked ? "fill-secondary-coral" : ""
                        }`}
                      />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* 3. Bottom Interaction Bar (Exact IG Web layout) */}
          <div className="border-t border-border-gray px-4 pt-3 pb-3 flex flex-col gap-1.5 shrink-0 bg-pure-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleLikePost}
                  aria-label="Sukai di Instagram"
                  title="Sukai di Instagram"
                  className={`transition-transform active:scale-90 ${
                    likedPost
                      ? "text-secondary-coral"
                      : "text-deep-charcoal hover:text-secondary-coral"
                  }`}
                >
                  <Heart
                    className={`w-[23px] h-[23px] ${
                      likedPost ? "fill-secondary-coral" : ""
                    }`}
                    strokeWidth={2}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => inputRef.current?.focus()}
                  aria-label="Tulis komentar"
                  className="text-deep-charcoal hover:text-primary-indigo transition-transform active:scale-90"
                >
                  <MessageCircle className="w-[23px] h-[23px]" strokeWidth={2} />
                </button>

                <button
                  type="button"
                  onClick={handleSharePost}
                  aria-label="Bagikan"
                  className="inline-flex items-center gap-1.5 text-deep-charcoal hover:text-primary-indigo transition-transform active:scale-90"
                >
                  <Send className="w-[22px] h-[22px]" strokeWidth={2} />
                  {copied && (
                    <span className="text-[11px] font-semibold text-primary-indigo">
                      Disalin
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSavedPost((s) => !s)}
                aria-label={savedPost ? "Hapus simpanan" : "Simpan"}
                className={`transition-transform active:scale-90 ${
                  savedPost
                    ? "text-primary-indigo"
                    : "text-deep-charcoal hover:text-primary-indigo"
                }`}
              >
                <Bookmark
                  className={`w-[22px] h-[22px] ${
                    savedPost ? "fill-primary-indigo" : ""
                  }`}
                  strokeWidth={2}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-subtle-ink pt-0.5">
              <span>{formatLongTime(item.created_at)}</span>
              {allComments.length > 0 && (
                <span className="font-mono tabular-nums">
                  {allComments.length} komentar
                </span>
              )}
            </div>
          </div>

          {/* 4. Bottom Add Comment Input (IG Web style) */}
          <form
            onSubmit={handlePostComment}
            className="border-t border-border-gray px-4 py-3 flex items-center gap-3 shrink-0 bg-pure-white"
          >
            <Smile className="w-5 h-5 text-subtle-ink shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              placeholder="Tambahkan komentar..."
              aria-label="Tambahkan komentar"
              className="flex-1 bg-transparent text-sm text-deep-charcoal placeholder:text-subtle-ink focus:outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={draftComment.trim().length === 0}
              className="font-headline font-bold text-sm text-primary-indigo hover:text-primary-indigo-dark disabled:opacity-35 transition-colors shrink-0"
            >
              Post
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
