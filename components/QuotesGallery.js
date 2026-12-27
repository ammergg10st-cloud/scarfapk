"use client";
import { useState } from "react";

const QUOTES = [
  { text: "لو لم تخاطر، لن تصنع أبدًا مستقبلك!", author: "مونكي دي لوفي", anime: "One Piece", tag: "تحفيز", color: "#ff2e93" },
  { text: "القوة الحقيقية ليست في حجم عضلاتك، بل في حجم قلبك.", author: "ناروتو أوزوماكي", anime: "Naruto", tag: "تحفيز", color: "#fb923c" },
  { text: "لا يهم كم مرة تسقط، المهم أن تنهض في كل مرة أقوى.", author: "إيتشيغو كوروساكي", anime: "Bleach", tag: "قوة", color: "#f97316" },
  { text: "أنا وحدي من يستطيع تقرير مصيري... في السماء والأرض، أنا المُكرَّم وحدي.", author: "ساتورو غوجو", anime: "Jujutsu Kaisen", tag: "هيبة", color: "#38bdf8" },
  { text: "من يجرؤ على الاستخفاف بي، سأريه المعنى الحقيقي للخوف.", author: "ريومين سوكونا", anime: "Jujutsu Kaisen", tag: "هيبة", color: "#e11d48" },
  { text: "ليس هناك مكان للرحمة في عالم القتلة؛ البقاء للأسرع والأذكى.", author: "توجي فوشيجورو", anime: "Jujutsu Kaisen", tag: "قوة", color: "#a855f7" },
  { text: "لن تفهم الألم الحقيقي إلا حين تشعر به بنفسك.", author: "باين (ناغاتو)", anime: "Naruto", tag: "عميق", color: "#ef4444" },
  { text: "أنا لا أتراجع أبدًا عن كلامي، هذا هو طريق النينجا الخاص بي.", author: "ناروتو أوزوماكي", anime: "Naruto", tag: "تحفيز", color: "#facc15" },
  { text: "لا تقارن نفسك بالآخرين... قارن نفسك بما كنت عليه بالأمس.", author: "سونغ جين وو", anime: "Solo Leveling", tag: "تحفيز", color: "#818cf8" },
  { text: "القرارات التي لا يمكنك تغييرها، هي التي تصنع منك شخصًا حقيقيًا.", author: "ليفاي أكرمان", anime: "Attack on Titan", tag: "عميق", color: "#10b981" },
  { text: "أريد أن أعيش! خذوني إلى البحر معكم!", author: "نيكو روبين", anime: "One Piece", tag: "مؤثر", color: "#22d3ee" },
  { text: "مقدّر لي أن أكون ملك القراصنة، ولن أسمح لأحد بسلب حلمي.", author: "مونكي دي لوفي", anime: "One Piece", tag: "هيبة", color: "#f43f5e" },
  { text: "لا أريد أن أموت في منتصف الطريق... سأقاتل حتى آخر نفس!", author: "تانجيرو كامادو", anime: "Demon Slayer", tag: "تحفيز", color: "#06b6d4" },
  { text: "أولئك الذين يكسرون القواعد حثالة، لكن من يتخلى عن أصدقائه أسوأ من الحثالة.", author: "كاكاشي هاتاكي", anime: "Naruto", tag: "عميق", color: "#94a3b8" },
  { text: "يا ريس... إنه مجرد يوم جميل آخر للاستمتاع بالمغامرة!", author: "جوزيف جوستار", anime: "JoJo's Bizarre Adventure", tag: "هيبة", color: "#d946ef" },
  { text: "التطور لا يأتي من الراحة... بل من لحظة تظن فيها أنك انتهيت.", author: "فيجيتا", anime: "Dragon Ball", tag: "قوة", color: "#6366f1" },
  { text: "إن لم ترضَ بمصيرك، فامسك بسيفك ومزّقه.", author: "إيتشيغو كوروساكي", anime: "Bleach", tag: "قوة", color: "#ff6a00" },
  { text: "الموت ليس النهاية... النهاية الحقيقية حين ينساك الناس.", author: "الدكتور هيلولوك", anime: "One Piece", tag: "مؤثر", color: "#f472b6" },
];

const TAGS = ["الكل", "تحفيز", "هيبة", "قوة", "عميق", "مؤثر"];

export default function QuotesGallery() {
  const [tag, setTag] = useState("الكل");
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [customText, setCustomText] = useState("");
  const [customAuthor, setCustomAuthor] = useState("");
  const [customAnime, setCustomAnime] = useState("");
  const [customColor, setCustomColor] = useState("#00e5ff");

  const list = tag === "الكل" ? QUOTES : QUOTES.filter((q) => q.tag === tag);

  async function copyQuote(q, idx) {
    try {
      await navigator.clipboard.writeText(`«${q.text}» — ${q.author} (${q.anime})`);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(-1), 1600);
    } catch {}
  }

  function downloadCard(q) {
    const W = 1080;
    const H = 640;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Rich dark anime backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#09081a");
    bg.addColorStop(1, "#181036");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Glow orbs
    const g1 = ctx.createRadialGradient(180, 120, 20, 180, 120, 380);
    g1.addColorStop(0, `${q.color}44`);
    g1.addColorStop(1, "transparent");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(900, 520, 20, 900, 520, 360);
    g2.addColorStop(0, "#7b2cff44");
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Neon border
    ctx.strokeStyle = q.color;
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Quote glyph
    ctx.fillStyle = q.color;
    ctx.font = "bold 110px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText("❝", W - 78, 150);

    // Wrapped RTL quote text
    ctx.direction = "rtl";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 42px Tahoma, Arial, sans-serif";
    ctx.textAlign = "center";
    const words = String(q.text || "").split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > W - 180) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const startY = H / 2 - ((lines.length - 1) * 62) / 2;
    lines.forEach((ln, i) => ctx.fillText(ln, W / 2, startY + i * 62));

    // Author & anime
    ctx.fillStyle = q.color;
    ctx.font = "bold 28px Tahoma, Arial, sans-serif";
    ctx.fillText(`— ${q.author || "مجهول"}`, W / 2, H - 140);
    ctx.fillStyle = "#b9b3e6";
    ctx.font = "22px Tahoma, Arial, sans-serif";
    ctx.fillText(q.anime || "Scarf Anime Studio", W / 2, H - 98);

    // Brand footer
    ctx.direction = "ltr";
    ctx.fillStyle = "#ffffff88";
    ctx.font = "bold 18px Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SCARF STUDIO", 64, H - 58);

    const a = document.createElement("a");
    a.download = `scarf-quote-${Date.now()}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  return (
    <div style={{ maxWidth: 960, margin: "12px auto" }}>
      <div className="box">
        <h1 style={{ margin: "0 0 6px" }}>❝ صالة اقتباسات الأنمي</h1>
        <p className="hint" style={{ margin: "0 0 12px" }}>
          انسخ أجمل اقتباسات الأنمي أو حوّل أي اقتباس (حتى اقتباسك الخاص!) إلى صورة جاهزة للنشر بضغطة واحدة.
        </p>

        {/* Custom Quote Maker */}
        <div className="prof-custom-box" style={{ marginTop: 0 }}>
          <b style={{ color: "var(--cyan)", display: "block", marginBottom: 8 }}>✨ اصنع بطاقة اقتباسك الخاص</b>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8 }}>
            <input
              placeholder="اكتب الاقتباس هنا…"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              style={{ gridColumn: "1 / -1" }}
            />
            <input placeholder="اسم الشخصية" value={customAuthor} onChange={(e) => setCustomAuthor(e.target.value)} />
            <input placeholder="اسم الأنمي" value={customAnime} onChange={(e) => setCustomAnime(e.target.value)} />
            <div className="row" style={{ margin: 0, gap: 8 }}>
              <input
                type="color"
                aria-label="لون البطاقة"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                style={{ width: 42, height: 34, padding: 0, border: 0, background: "none", cursor: "pointer" }}
              />
              <button
                type="button"
                className="btn p s"
                style={{ flex: 1 }}
                disabled={!customText.trim()}
                onClick={() =>
                  downloadCard({
                    text: customText.trim(),
                    author: customAuthor.trim() || "Scarf Member",
                    anime: customAnime.trim() || "Scarf Studio",
                    color: customColor,
                  })
                }
              >
                📥 تحميل كصورة PNG
              </button>
            </div>
          </div>
        </div>

        <div className="row" style={{ gap: 6, marginBottom: 14 }}>
          {TAGS.map((t) => (
            <button key={t} type="button" className={"btn s " + (tag === t ? "c" : "g")} onClick={() => setTag(t)}>
              {t}
            </button>
          ))}
        </div>

        <div className="quotes-grid">
          {list.map((q, i) => (
            <div key={q.text} className="quote-card" style={{ borderColor: `${q.color}66`, "--qc": q.color }}>
              <div className="quote-head">
                <span className="tag" style={{ borderColor: q.color, color: q.color, fontSize: 10.5 }}>
                  {q.tag}
                </span>
                <span className="hint" style={{ fontSize: 11 }}>{q.anime}</span>
              </div>
              <p className="quote-txt">«{q.text}»</p>
              <b className="quote-auth" style={{ color: q.color }}>— {q.author}</b>
              <div className="row" style={{ margin: "10px 0 0", gap: 6 }}>
                <button type="button" className="btn g s" style={{ flex: 1 }} onClick={() => copyQuote(q, i)}>
                  {copiedIdx === i ? "✔ تم النسخ" : "📋 نسخ"}
                </button>
                <button type="button" className="btn c s" style={{ flex: 1 }} onClick={() => downloadCard(q)}>
                  🖼 بطاقة PNG
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
