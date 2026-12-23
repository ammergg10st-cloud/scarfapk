import { redirect } from "next/navigation";
import { getUser, tierOf } from "@/lib/auth";
import ProfileForm from "@/components/ProfileForm";
export const dynamic = "force-dynamic";
export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  return (
    <ProfileForm
      user={{
        name: u.name,
        email: u.email,
        bio: u.bio,
        photo: u.photo,
        theme: u.theme,
        emailAlerts: u.emailAlerts !== false,
        emailVerified: u.emailVerified !== false,
      }}
      tier={tierOf(u)}
    />
  );
}
