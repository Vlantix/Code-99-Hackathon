"use client";

import { createClient } from "@/lib/supabase/client";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useState } from "react";

type LogoutButtonProps = Omit<ButtonProps, "onClick"> & {
  label?: string;
};

export function LogoutButton({
  label = "Log out",
  children,
  ...props
}: LogoutButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const logout = async () => {
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      if ("serviceWorker" in navigator) {
        const message = { type: "CLEAR_PRIVATE_PAGES" };
        const worker = navigator.serviceWorker.controller;
        if (worker) {
          worker.postMessage(message);
        } else {
          void navigator.serviceWorker.ready
            .then((registration) => registration.active?.postMessage(message))
            .catch(() => undefined);
        }
      }
      router.push("/auth/login");
      router.refresh();
    } catch (error) {
      console.error("Sign-out failed:", error);
      setIsLoading(false);
    }
  };

  return (
    <Button onClick={logout} disabled={isLoading} {...props}>
      {children ?? (isLoading ? "Signing out..." : label)}
    </Button>
  );
}
