import { redirect } from "next/navigation";
import { getUser, tierOf } from "@/lib/auth";
import ProfileForm from "@/components/ProfileForm";
export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  return <ProfileForm user={{ name: u.name, bio: u.bio, photo: u.photo, theme: u.theme }} tier={tierOf(u)} />;
}
