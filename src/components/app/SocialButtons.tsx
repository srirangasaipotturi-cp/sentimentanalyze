import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";

async function go(provider: "lovable" | "microsoft") {
  const r = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
  if (r.error) toast.error("Sign-in didn't complete. Please try again.");
}

export function SocialButtons() {
  return (
    <div className="grid gap-2">
      <Button type="button" variant="outline" className="h-10 gap-2.5" onClick={() => void go("microsoft")}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
          <path fill="#f25022" d="M1 1h9v9H1z" />
          <path fill="#7fba00" d="M11 1h9v9h-9z" />
          <path fill="#00a4ef" d="M1 11h9v9H1z" />
          <path fill="#ffb900" d="M11 11h9v9h-9z" />
        </svg>
        Continue with Microsoft
      </Button>
      <Button type="button" variant="outline" className="h-10" onClick={() => void go("lovable")}>
        <LovableMark className="size-[18px]" />
        Continue with Lovable
      </Button>
    </div>
  );
}
