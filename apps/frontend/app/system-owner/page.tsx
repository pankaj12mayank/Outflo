import { redirect } from "next/navigation";

export default function SystemOwnerRootRedirectPage() {
  redirect("/system-owner/dashboard");
}
