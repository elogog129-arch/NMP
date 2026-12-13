"use strict";

const video = document.getElementById("video");
const stage = document.getElementById("stage");
const osd = document.getElementById("osd");
const consoleLine = document.getElementById("console-line");
const helpEl = document.getElementById("help");
const seekBar = document.getElementById("seek");
const volumeBar = document.getElementById("volume");
const volLabel = document.getElementById("vol-label");
const btnPlay = document.getElementById("btn-play");
const btnMute = document.getElementById("btn-mute");
const btnLoop = document.getElementById("btn-loop");
const oscTitle = document.getElementById("osc-title");
const timeCur = document.getElementById("time-cur");
const timeEnd = document.getElementById("time-end");
const playlistEl = document.getElementById("playlist");
const playlistPanel = document.getElementById("playlist-panel");
const plCount = document.getElementById("pl-count");
const emptyHint = document.getElementById("empty-hint");
const fileInput = document.getElementById("file-input");

const SEEK_SMALL = 5;
const SEEK_LARGE = 60;
const VOLUME_STEP = 5;
const OSC_HIDE_MS = 2000;
const OSD_MS = 1200;

const state = {
  items: [],
  index: -1,
  loop: "off",
  timeMode: "total",
  speed: 1,
  seeking: false,
  oscTimer: 0,
  osdTimer: 0,
  wasPlaying: false,
};

function fmtTime(t) {
  if (!isFinite(t)) return "--:--";
  t = Math.max(0, Math.floor(t));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return (h > 0 ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
}

function showOsd(text) {
  osd.textContent = text;
  osd.classList.add("show");
  clearTimeout(state.osdTimer);
  state.osdTimer = setTimeout(() => osd.classList.remove("show"), OSD_MS);
}

function updateConsole() {
  if (state.index < 0) {
    consoleLine.textContent = "no file — press O to open, or drop files here";
    return;
  }
  const dur = video.duration;
  const cur = video.currentTime || 0;
  let line;
  if (isFinite(dur) && dur > 0) {
    line = "AV: " + fmtTime(cur) + " / " + fmtTime(dur) + " (" + Math.round((cur / dur) * 100) + "%)";
  } else {
    line = "AV: " + fmtTime(cur);
  }
  const flags = [];
  if (video.paused && !video.ended) flags.push("(Paused)");
  if (state.speed !== 1) flags.push("x" + state.speed.toFixed(2));
  if (state.loop !== "off") flags.push("loop:" + state.loop);
  if (flags.length) line += " " + flags.join(" ");
  consoleLine.textContent = line;
}

function updateOsc() {
  const cur = video.currentTime || 0;
  const dur = isFinite(video.duration) ? video.duration : 0;
  if (!state.seeking && dur > 0) {
    seekBar.value = Math.round((cur / dur) * 1000);
  }
  timeCur.textContent = fmtTime(cur);
  if (state.timeMode === "remaining" && dur > 0) {
    timeEnd.textContent = "-" + fmtTime(dur - cur);
  } else if (state.timeMode === "off") {
    timeEnd.textContent = "";
  } else {
    timeEnd.textContent = dur > 0 ? fmtTime(dur) : "--:--";
  }
  btnPlay.textContent = video.paused ? "▶" : "⏸";
  volLabel.textContent = video.muted ? "mute" : Math.round(video.volume * 100) + "%";
  btnMute.textContent = video.muted || video.volume === 0 ? "🔇" : "🔊";
  btnLoop.classList.toggle("active", state.loop !== "off");
  btnLoop.textContent = state.loop === "file" ? "↻1" : state.loop === "playlist" ? "↻∞" : "↻";
  oscTitle.textContent = state.index >= 0 ? state.items[state.index].name : "";
  updateConsole();
}

function renderPlaylist() {
  playlistEl.innerHTML = "";
  state.items.forEach((item, i) => {
    const li = document.createElement("li");
    if (i === state.index) li.classList.add("active");
    const idx = document.createElement("span");
    idx.className = "idx";
    idx.textContent = i + 1;
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = item.name;
    const dur = document.createElement("span");
    dur.className = "dur";
    dur.textContent = item.duration != null ? fmtTime(item.duration) : "";
    const rm = document.createElement("button");
    rm.className = "remove";
    rm.title = "remove";
    rm.textContent = "×";
    rm.addEventListener("click", (e) => {
      e.stopPropagation();
      removeItem(i);
    });
    li.append(idx, name, dur, rm);
    li.addEventListener("click", () => playIndex(i));
    playlistEl.appendChild(li);
  });
  plCount.textContent = state.items.length ? "(" + state.items.length + ")" : "";
  emptyHint.classList.toggle("hidden", state.items.length > 0);
}

function probeDuration(item) {
  const probe = document.createElement("video");
  probe.preload = "metadata";
  probe.src = item.url;
  probe.onloadedmetadata = () => {
    item.duration = probe.duration;
    probe.src = "";
    renderPlaylist();
  };
}

function addFiles(fileList) {
  const files = Array.from(fileList).filter(
    (f) => f.type.startsWith("audio/") || f.type.startsWith("video/") ||
      /\.(mp3|flac|ogg|oga|opus|wav|m4a|aac|mp4|webm|mkv|mov|avi|m4v)$/i.test(f.name)
  );
  if (!files.length) {
    showOsd("no playable media found");
    return;
  }
  const startAt = state.items.length;
  for (const f of files) {
    const item = { name: f.name, url: URL.createObjectURL(f), duration: null };
    state.items.push(item);
    probeDuration(item);
  }
  renderPlaylist();
  showOsd("+" + files.length + " file" + (files.length > 1 ? "s" : ""));
  if (state.index < 0) playIndex(startAt);
}

function removeItem(i) {
  const item = state.items[i];
  if (!item) return;
  URL.revokeObjectURL(item.url);
  state.items.splice(i, 1);
  if (i === state.index) {
    if (state.items.length > i) {
      state.index = i - 1;
      playIndex(i);
    } else if (state.items.length) {
      playIndex(i - 1);
    } else {
      stop();
    }
  } else if (i < state.index) {
    state.index--;
  }
  renderPlaylist();
  updateOsc();
}

function stop() {
  video.pause();
  video.removeAttribute("src");
  video.load();
  state.index = -1;
  renderPlaylist();
  updateOsc();
}

function playIndex(i) {
  if (i < 0 || i >= state.items.length) return;
  const changed = state.index !== i;
  state.index = i;
  video.src = state.items[i].url;
  video.playbackRate = state.speed;
  video.play().catch(() => {});
  if (changed) showOsd("▶ " + state.items[i].name);
  renderPlaylist();
  updateOsc();
}

function playPause() {
  if (state.index < 0) {
    if (state.items.length) playIndex(0);
    else fileInput.click();
    return;
  }
  if (video.paused) {
    video.play().catch(() => {});
    showOsd("▶ play");
  } else {
    video.pause();
    showOsd("⏸ pause");
  }
}

function step(dir, size) {
  if (state.index < 0) return;
  const t = Math.min(Math.max(0, (video.currentTime || 0) + dir * size), video.duration || Infinity);
  video.currentTime = t;
  showOsd((dir > 0 ? "→ +" : "← −") + size + "s");
}

function setVolume(v, viaMute) {
  video.volume = Math.min(1, Math.max(0, v));
  if (!viaMute && video.volume > 0) video.muted = false;
  showOsd("volume: " + Math.round(video.volume * 100) + "%");
}

function toggleMute() {
  video.muted = !video.muted;
  showOsd(video.muted ? "mute" : "unmute");
}

function setSpeed(s) {
  state.speed = Math.min(10, Math.max(0.1, s));
  video.playbackRate = state.speed;
  showOsd("speed: " + state.speed.toFixed(2) + "x");
}

function cycleLoop() {
  state.loop = state.loop === "off" ? "file" : state.loop === "file" ? "playlist" : "off";
  showOsd("loop: " + state.loop);
  updateOsc();
}

function cycleTimeMode() {
  state.timeMode = state.timeMode === "total" ? "remaining" : state.timeMode === "remaining" ? "off" : "total";
  showOsd("time display: " + state.timeMode);
  updateOsc();
}

function next(wrap) {
  if (!state.items.length) return;
  const i = state.index + 1;
  if (i < state.items.length) playIndex(i);
  else if (wrap && state.loop === "playlist") playIndex(0);
  else if (!wrap) showOsd("end of playlist");
}

function prev() {
  if (video.currentTime > 3) {
    video.currentTime = 0;
    return;
  }
  if (state.index > 0) playIndex(state.index - 1);
  else showOsd("start of playlist");
}

function screenshot() {
  if (video.videoWidth) {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const base = (state.items[state.index]?.name || "screenshot").replace(/\.[^.]+$/, "");
      a.download = base + "_" + new Date().toISOString().replace(/[:.]/g, "-") + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showOsd("screenshot saved");
    }, "image/png");
  } else {
    showOsd("screenshot only works with video");
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.requestFullscreen().catch(() => {});
}

function toggleHelp() {
  helpEl.classList.toggle("hidden");
}

function togglePlaylist() {
  playlistPanel.classList.toggle("hidden");
}

function wakeOsc() {
  stage.classList.remove("osc-hidden", "hide-cursor");
  clearTimeout(state.oscTimer);
  state.oscTimer = setTimeout(() => {
    if (!video.paused && !helpOpen() && !playlistOpen() && !overOsc()) {
      stage.classList.add("osc-hidden", "hide-cursor");
    }
  }, OSC_HIDE_MS);
}

function helpOpen() { return !helpEl.classList.contains("hidden"); }
function playlistOpen() { return !playlistPanel.classList.contains("hidden"); }
function overOsc() {
  const osc = document.querySelector(".osc");
  const r = osc.getBoundingClientRect();
  const y = lastMouse.y;
  return y >= r.top;
}

const lastMouse = { y: 0 };

/* events */

btnPlay.addEventListener("click", playPause);
document.getElementById("btn-prev").addEventListener("click", prev);
document.getElementById("btn-next").addEventListener("click", () => next(false));
btnMute.addEventListener("click", toggleMute);
btnLoop.addEventListener("click", cycleLoop);
document.getElementById("btn-fs").addEventListener("click", toggleFullscreen);
document.getElementById("btn-help").addEventListener("click", toggleHelp);
document.getElementById("btn-playlist").addEventListener("click", togglePlaylist);
document.getElementById("btn-open").addEventListener("click", () => fileInput.click());
document.getElementById("btn-clear").addEventListener("click", () => {
  state.items.forEach((it) => URL.revokeObjectURL(it.url));
  state.items = [];
  stop();
});

fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

seekBar.addEventListener("input", () => {
  if (state.index < 0 || !isFinite(video.duration)) return;
  state.seeking = true;
  video.currentTime = (seekBar.value / 1000) * video.duration;
});
seekBar.addEventListener("change", () => { state.seeking = false; });

volumeBar.addEventListener("input", () => setVolume(volumeBar.value / 100));

video.addEventListener("timeupdate", () => { updateOsc(); });
video.addEventListener("durationchange", updateOsc);
video.addEventListener("play", () => { updateOsc(); wakeOsc(); });
video.addEventListener("pause", () => { updateOsc(); wakeOsc(); });
video.addEventListener("volumechange", updateOsc);
video.addEventListener("ended", () => {
  if (state.loop === "file") {
    video.currentTime = 0;
    video.play().catch(() => {});
    return;
  }
  const last = state.index === state.items.length - 1;
  if (last && state.loop !== "playlist") {
    updateOsc();
    return;
  }
  next(true);
});

video.addEventListener("click", playPause);
video.addEventListener("dblclick", toggleFullscreen);

stage.addEventListener("mousemove", (e) => {
  lastMouse.y = e.clientY;
  wakeOsc();
});
stage.addEventListener("mouseleave", () => {
  if (!video.paused) stage.classList.add("osc-hidden", "hide-cursor");
});
stage.addEventListener("wheel", (e) => {
  if (e.target.closest("#playlist-panel, .help")) return;
  e.preventDefault();
  const dir = e.deltaY < 0 ? 1 : -1;
  setVolume(video.volume + dir * (VOLUME_STEP / 100));
}, { passive: false });

["dragenter", "dragover"].forEach((ev) =>
  stage.addEventListener(ev, (e) => {
    e.preventDefault();
    stage.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((ev) =>
  stage.addEventListener(ev, (e) => {
    e.preventDefault();
    if (ev === "dragleave" && e.relatedTarget && stage.contains(e.relatedTarget)) return;
    stage.classList.remove("dragover");
    if (ev === "drop") addFiles(e.dataTransfer.files);
  })
);

document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" && e.target.type === "file") return;
  if (e.target === seekBar || e.target === volumeBar) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) e.target.blur();
  }
  const k = e.key;
  switch (k) {
    case " ":
      e.preventDefault();
      playPause();
      break;
    case "p":
      playPause();
      break;
    case "ArrowLeft":
      e.preventDefault();
      step(e.shiftKey ? -1 : -1, e.shiftKey ? SEEK_LARGE : SEEK_SMALL);
      break;
    case "ArrowRight":
      e.preventDefault();
      step(1, e.shiftKey ? SEEK_LARGE : SEEK_SMALL);
      break;
    case "ArrowDown":
      e.preventDefault();
      step(-1, SEEK_LARGE);
      break;
    case "ArrowUp":
      e.preventDefault();
      step(1, SEEK_LARGE);
      break;
    case "9":
    case "/":
      setVolume(video.volume - VOLUME_STEP / 100);
      break;
    case "0":
    case "*":
      setVolume(video.volume + VOLUME_STEP / 100);
      break;
    case "m":
      toggleMute();
      break;
    case "[":
      setSpeed(state.speed - 0.1);
      break;
    case "]":
      setSpeed(state.speed + 0.1);
      break;
    case "Backspace":
      setSpeed(1);
      break;
    case "<":
      prev();
      break;
    case ">":
      next(false);
      break;
    case "l":
      cycleLoop();
      break;
    case "s":
      screenshot();
      break;
    case "o":
      cycleTimeMode();
      break;
    case "O":
      fileInput.click();
      break;
    case "g":
      togglePlaylist();
      break;
    case "f":
      toggleFullscreen();
      break;
    case "h":
    case "?":
      toggleHelp();
      break;
    case "Escape":
      if (helpOpen()) helpEl.classList.add("hidden");
      else if (playlistOpen()) playlistPanel.classList.add("hidden");
      break;
  }
  wakeOsc();
});

document.addEventListener("fullscreenchange", wakeOsc);
window.addEventListener("beforeunload", () =>
  state.items.forEach((it) => URL.revokeObjectURL(it.url))
);

renderPlaylist();
updateOsc();
wakeOsc();
