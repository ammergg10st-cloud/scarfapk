import DownloadClient from "@/components/DownloadClient";

export default function Download() {
  return (
    <DownloadClient
      apkUrl={process.env.NEXT_PUBLIC_APK_URL || ""}
      exeUrl={process.env.NEXT_PUBLIC_EXE_URL || ""}
    />
  );
}
