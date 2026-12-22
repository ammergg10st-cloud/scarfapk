"use client";
export default function LogoutBtn() {
  return <button className="btn g s" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.href = "/"; }}>خروج</button>;
}
