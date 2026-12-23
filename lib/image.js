// Safe mobile-first image compressor (handles large phone camera photos & Android WebView)
export function compressImage(file, { maxW = 960, maxH = 320, maxBytes = 420000, crop = false } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("لم يتم اختيار صورة"));
    if (file.type && !file.type.startsWith("image/")) {
      return reject(new Error("الملف المختار ليس صورة"));
    }

    const loadImg = (src, cleanup) => {
      const img = new Image();
      img.onload = () => {
        try {
          const draw = (w, h, quality) => {
            const c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(w));
            c.height = Math.max(1, Math.round(h));
            const ctx = c.getContext("2d");
            if (!ctx) throw new Error("المتصفح لا يدعم معالجة الصور");
            ctx.fillStyle = "#07071a";
            ctx.fillRect(0, 0, c.width, c.height);

            if (crop) {
              const srcRatio = img.width / img.height;
              const dstRatio = c.width / c.height;
              let sx = 0, sy = 0, sw = img.width, sh = img.height;
              if (srcRatio > dstRatio) {
                sw = img.height * dstRatio;
                sx = (img.width - sw) / 2;
              } else {
                sh = img.width / dstRatio;
                sy = (img.height - sh) / 2;
              }
              ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
            } else {
              ctx.drawImage(img, 0, 0, c.width, c.height);
            }
            return c.toDataURL("image/jpeg", quality);
          };

          let tw = img.width;
          let th = img.height;
          if (crop) {
            tw = maxW;
            th = maxH;
          } else {
            const scale = Math.min(1, maxW / tw, maxH / th);
            tw = tw * scale;
            th = th * scale;
          }

          let out = "";
          for (const quality of [0.82, 0.7, 0.56, 0.42]) {
            out = draw(tw, th, quality);
            if (out.length <= maxBytes) break;
            tw *= 0.82;
            th *= 0.82;
          }
          cleanup?.();
          if (!out || out.length > maxBytes * 1.4) {
            return reject(new Error("الصورة كبيرة جدًا، اختر صورة أصغر حجمًا"));
          }
          resolve(out);
        } catch (err) {
          cleanup?.();
          reject(err instanceof Error ? err : new Error("تعذر معالجة الصورة"));
        }
      };
      img.onerror = () => {
        cleanup?.();
        reject(new Error("تعذر قراءة الصورة (تأكد أنها JPG أو PNG أو WebP)"));
      };
      img.src = src;
    };

    try {
      const objUrl = URL.createObjectURL(file);
      loadImg(objUrl, () => URL.revokeObjectURL(objUrl));
    } catch {
      const reader = new FileReader();
      reader.onload = () => loadImg(reader.result);
      reader.onerror = () => reject(new Error("تعذر فتح الصورة من الهاتف"));
      reader.readAsDataURL(file);
    }
  });
}
