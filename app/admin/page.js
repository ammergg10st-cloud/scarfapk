import { redirect } from "next/navigation";
import { getUser, isAdmin } from "@/lib/auth";
import Admin from "@/components/Admin";
export default async function AdminPage() {
  if (!isAdmin(await getUser())) redirect("/");
  return <Admin />;
}
