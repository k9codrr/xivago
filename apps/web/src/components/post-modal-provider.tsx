"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { PostDemandModal } from "@/components/post-demand-modal";

type Opener = () => void;

const PostModalContext = createContext<{
  openPostModal: () => void;
  /**
   * The feed's composer registers how to open itself while it is on screen, so the
   * Post drawer can offer "A feed post" there and only there. Returns the unregister.
   */
  registerFeedComposer: (open: Opener) => () => void;
}>({
  openPostModal: () => {},
  registerFeedComposer: () => () => {},
});

export const usePostModal = () => useContext(PostModalContext);

export function PostModalProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [feedOpener, setFeedOpener] = useState<Opener | null>(null);

  const openPostModal = useCallback(() => setOpen(true), []);
  const closePostModal = useCallback(() => setOpen(false), []);

  const registerFeedComposer = useCallback((opener: Opener) => {
    setFeedOpener(() => opener);
    return () => setFeedOpener((current) => (current === opener ? null : current));
  }, []);

  // Close this sheet and open the feed's in the same update, so the page scroll lock
  // hands over from one sheet to the other cleanly.
  const startFeedPost = feedOpener
    ? () => {
        setOpen(false);
        feedOpener();
      }
    : undefined;

  return (
    <PostModalContext.Provider value={{ openPostModal, registerFeedComposer }}>
      {children}
      {/* Rendered once at the root → opens over ANY page */}
      <PostDemandModal open={open} onClose={closePostModal} onFeedPost={startFeedPost} />
    </PostModalContext.Provider>
  );
}
