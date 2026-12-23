import assert from "node:assert/strict";
import { canSeeDiscord, isVideoMediaUrl, normalizeDiscordUrl, sanitizeDiscordConfig } from "../lib/discord.mjs";
import { formatTime, parseAudioSource } from "../lib/media.mjs";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };

await t("normalizeDiscordUrl accepts discord links, invites, and blocks unsafe schemes", () => {
  assert.equal(normalizeDiscordUrl("https://discord.gg/abc123"), "https://discord.gg/abc123");
  assert.equal(normalizeDiscordUrl("https://discord.com/channels/1/2"), "https://discord.com/channels/1/2");
  assert.equal(normalizeDiscordUrl("discord.gg/myteam"), "https://discord.gg/myteam");
  assert.equal(normalizeDiscordUrl("myteam123"), "https://discord.gg/myteam123");
  assert.equal(normalizeDiscordUrl("javascript:alert(1)"), "");
  assert.equal(normalizeDiscordUrl("data:text/html,hi"), "");
});

await t("canSeeDiscord enforces admin/team/selected/all visibility rules", () => {
  const env = "boss@scarf.app";
  const admin = { id: "u1", email: "boss@scarf.app", role: "ADMIN" };
  const mini = { id: "u2", email: "mini@scarf.app", role: "MINI_ADMIN" };
  const vid = { id: "u3", email: "vid@scarf.app", role: "VIDEO_UPLOADER" };
  const user = { id: "u4", email: "user@scarf.app", role: "USER" };

  assert.equal(canSeeDiscord(sanitizeDiscordConfig({ enabled: false, url: "discord.gg/t", visibility: "all" }), admin, env), false);
  assert.equal(canSeeDiscord(sanitizeDiscordConfig({ enabled: true, url: "", visibility: "all" }), admin, env), false);

  const teamCfg = sanitizeDiscordConfig({ enabled: true, url: "discord.gg/t", visibility: "team" });
  assert.equal(canSeeDiscord(teamCfg, admin, env), true);
  assert.equal(canSeeDiscord(teamCfg, mini, env), true);
  assert.equal(canSeeDiscord(teamCfg, vid, env), true);
  assert.equal(canSeeDiscord(teamCfg, user, env), false);
  assert.equal(canSeeDiscord(teamCfg, null, env), false);

  const selCfg = sanitizeDiscordConfig({ enabled: true, url: "discord.gg/t", visibility: "selected", allowedUserIds: ["u4"] });
  assert.equal(canSeeDiscord(selCfg, admin, env), true);
  assert.equal(canSeeDiscord(selCfg, mini, env), false);
  assert.equal(canSeeDiscord(selCfg, user, env), true);

  const admCfg = sanitizeDiscordConfig({ enabled: true, url: "discord.gg/t", visibility: "admin" });
  assert.equal(canSeeDiscord(admCfg, admin, env), true);
  assert.equal(canSeeDiscord(admCfg, mini, env), false);

  const allCfg = sanitizeDiscordConfig({ enabled: true, url: "discord.gg/t", visibility: "all" });
  assert.equal(canSeeDiscord(allCfg, null, env), true);
  assert.equal(canSeeDiscord(allCfg, user, env), true);
});

await t("isVideoMediaUrl distinguishes audio and video files", () => {
  assert.equal(isVideoMediaUrl("https://cdn.example.com/song.mp3"), false);
  assert.equal(isVideoMediaUrl("data:audio/mpeg;base64,AAA"), false);
  assert.equal(isVideoMediaUrl("https://cdn.example.com/clip.mp4"), true);
  assert.equal(isVideoMediaUrl("https://cdn.example.com/clip.webm?v=1"), true);
  assert.equal(isVideoMediaUrl("data:video/mp4;base64,AAA"), true);
});

await t("parseAudioSource handles MP3, video, YouTube, SoundCloud, Drive, and Dropbox", () => {
  assert.equal(parseAudioSource("https://cdn.example.com/a.mp3").kind, "audio");
  assert.equal(parseAudioSource("data:audio/mpeg;base64,AAA").kind, "audio");
  assert.equal(parseAudioSource("data:video/mp4;base64,AAA").kind, "video");
  assert.equal(parseAudioSource("https://youtu.be/dQw4w9WgXcQ").label, "YouTube");
  assert.equal(parseAudioSource("https://youtube.com/watch?v=dQw4w9WgXcQ").kind, "iframe");
  assert.equal(parseAudioSource("https://soundcloud.com/artist/track").label, "SoundCloud");
  assert.equal(parseAudioSource("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view").src, "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOp");
  assert.equal(parseAudioSource("https://www.dropbox.com/s/xyz/song.mp3?dl=0").src, "https://www.dropbox.com/s/xyz/song.mp3?raw=1");
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(125), "2:05");
});

console.log(`\nكل اختبارات الديسكورد نجحت (${n})`);
