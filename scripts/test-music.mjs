import assert from "node:assert/strict";
import {
  formatTime,
  getEmbedInfo,
  inferAudioMime,
  isVideoTrack,
  normalizeAudioUrl,
  parseByteRange,
  publicTrack,
} from "../lib/music.mjs";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };

await t("normalizeAudioUrl converts Drive/Dropbox links and blocks unsafe schemes", () => {
  assert.equal(normalizeAudioUrl("https://cdn.example.com/song.mp3"), "https://cdn.example.com/song.mp3");
  assert.equal(
    normalizeAudioUrl("https://drive.google.com/file/d/ABC123xyz/view?usp=sharing"),
    "https://drive.google.com/uc?export=download&id=ABC123xyz"
  );
  assert.equal(
    normalizeAudioUrl("https://www.dropbox.com/s/xyz/song.mp3?dl=0"),
    "https://dl.dropboxusercontent.com/s/xyz/song.mp3"
  );
  assert.equal(normalizeAudioUrl("javascript:alert(1)"), "");
  assert.equal(normalizeAudioUrl("/api/music/stream/abc"), "/api/music/stream/abc");
});

await t("parseByteRange parses normal, open-ended, suffix, and invalid ranges", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1000), { start: 0, end: 99 });
  assert.deepEqual(parseByteRange("bytes=500-", 1000), { start: 500, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-200", 1000), { start: 800, end: 999 });
  assert.deepEqual(parseByteRange("bytes=900-5000", 1000), { start: 900, end: 999 });
  assert.equal(parseByteRange("bytes=1500-2000", 1000), null);
  assert.equal(parseByteRange("items=0-1", 1000), null);
});

await t("formatTime, inferAudioMime, isVideoTrack, and publicTrack work cleanly", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(125), "2:05");
  assert.equal(formatTime(NaN), "0:00");
  assert.equal(inferAudioMime("", "test.mp3"), "audio/mpeg");
  assert.equal(inferAudioMime("", "clip.webm"), "video/webm");
  assert.equal(inferAudioMime("audio/ogg", "x"), "audio/ogg");
  assert.equal(isVideoTrack({ mimeType: "video/mp4", url: "/api/music/stream/1" }), true);
  assert.equal(isVideoTrack({ mimeType: "audio/mpeg", url: "/api/music/stream/1" }), false);

  const pt = publicTrack({ id: "t1", title: "OP1", url: "data:audio/mpeg;base64,AAAA", hasChunks: false });
  assert.equal(pt.url, "/api/music/stream/t1");
  const ptExt = publicTrack({ id: "t2", title: "OP2", url: "https://cdn.example.com/op.mp3", hasChunks: false });
  assert.equal(ptExt.url, "https://cdn.example.com/op.mp3");

  assert.equal(getEmbedInfo("https://youtu.be/dQw4w9WgXcQ")?.kind, "youtube");
  assert.equal(getEmbedInfo("https://soundcloud.com/user/track")?.kind, "soundcloud");
  assert.equal(getEmbedInfo("/api/music/stream/t1"), null);
});

console.log(`\nكل اختبارات الموسيقى نجحت (${n})`);
