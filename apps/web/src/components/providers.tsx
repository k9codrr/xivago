"use client";

import { useState, type ReactNode } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { CelebrationHost } from "@/components/celebration";
import { usePresenceConnection } from "@/lib/presence";

/** Keeps the signed-in user "online" for their chat partners while the app is open. */
function PresenceConnector() {
  const { status } = useSession();
  usePresenceConnection(status === "authenticated");
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <PresenceConnector />
        <CelebrationHost />
        {/* Dynamic Island toasts: one black pill 20px from the top that springs open (styles in globals.css) */}
        <Toaster
          position="top-center"
          theme="dark"
          visibleToasts={1}
          gap={0}
          offset={{ top: 20, left: 11, right: 11 }}
          mobileOffset={{ top: 20, left: 11, right: 11 }}
          toastOptions={{
            className: "dynamic-island-toast",
          }}
        />
      </QueryClientProvider>
    </SessionProvider>
  );
}
