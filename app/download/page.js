import DownloadClient from "@/components/DownloadClient";

const DEFAULT_APK = "https://github.com/ammergg10st-cloud/scarfapk/releases/download/v2-android/Scarf.apk";
const DEFAULT_EXE = "https://github.com/ammergg10st-cloud/scarfapk/releases/download/v2/Scarf.Setup.1.0.0.exe";

export default function Download() {
  return (
    <DownloadClient
      apkUrl={process.env.NEXT_PUBLIC_APK_URL || DEFAULT_APK}
      exeUrl={process.env.NEXT_PUBLIC_EXE_URL || DEFAULT_EXE}
    />
  );
}
