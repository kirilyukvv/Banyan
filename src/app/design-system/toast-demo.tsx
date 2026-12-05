"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Toasts are fired from event handlers, so this example runs in the browser. */
export function ToastDemo() {
  return (
    <>
      <Button
        variant="outline"
        onClick={() => toast.success("Elena Orlova saved")}
      >
        Show a success toast
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.error("Could not save", {
            description: "Check your connection and try again.",
          })
        }
      >
        Show an error toast
      </Button>
    </>
  );
}
