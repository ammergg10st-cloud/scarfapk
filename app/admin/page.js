import { redirect } from "next/navigation";
import { getUser, isStaff } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import Admin from "@/components/Admin";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }) {
  const u = await getUser();
  if (!isStaff(u)) redirect("/");
  const info = permissionsFor(u);
  return <Admin me={{ id: u.id, email: u.email, name: u.name, ...info }} initialTab={searchParams?.tab || ""} />;
}
