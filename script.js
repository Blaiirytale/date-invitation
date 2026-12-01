"use strict";

const $ = id => document.getElementById(id);
let language;
let translation;
let copy;
let date;
let share;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const story = $("story");
const scenes = Array.from(story.querySelectorAll(".scene"));
const names = { toName: CONFIG.toName, fromName: CONFIG.fromName };
const fill = (template, values = {}) =>
  template.replace(/\{(\w+)\}/g, (token, key) => ({ ...names, ...values })[key] ?? token);

const paperCopy = value => value.replace(/[#*\d]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}][\uFE0E\uFE0F\p{Emoji_Modifier}]*/gu, "")
  .replace(/\u200D/g, "").trim();

function doodle(name, className = "doodle") {
  const icon = svgElement("svg", { class: className, viewBox: "0 0 40 40", "aria-hidden": "true" });
  icon.append(svgElement("use", { href: `#doodle-${name}` }));
  return icon;
}

function paintText(element, text, decoration) {
  const plain = paperCopy(text);
  element.textContent = plain;
  if (element.classList.contains("crayon-heading")) element.dataset.crayon = plain;
  else if (decoration || /\u{1F49A}/u.test(text)) {
    element.append(doodle(decoration || "heart", "doodle inline-doodle"));
  }
}

function updatePosterMarks() {
  const dateParts = date.dateTimeISO.match(/^\d{2}(\d{2})-(\d{2})-(\d{2})/);
  const stamp = dateParts ? `${dateParts[3]}-${dateParts[2]}-${dateParts[1]}` : "";
  const initials = (CONFIG.fromName.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map(word => Array.from(word)[0]).join(".");
  document.querySelectorAll(".poster-mark").forEach(mark => {
    mark.querySelector("span").textContent = stamp;
    mark.querySelector("em").textContent = initials ? `${initials}.` : "";
  });
}

function setupPaperDetails() {
  scenes.forEach(scene => {
    const mark = document.createElement("div");
    mark.className = "poster-mark handwriting";
    mark.setAttribute("aria-hidden", "true");
    mark.append(document.createElement("span"), document.createElement("em"), doodle("squiggle"));
    scene.append(mark);
  });
  const toast = $("toast");
  let time;
  toast.addEventListener("click", () => {
    clearTimeout(time);
    toast.classList.remove("is-clinking");
    requestAnimationFrame(() => {
      toast.classList.add("is-clinking");
      time = setTimeout(() => toast.classList.remove("is-clinking"), 620);
    });
  });
}

function selectLanguage(selected) {
  language = selected;
  translation = CONFIG.translations?.[language] ?? {};
  copy = { ...CONFIG.copy, ...translation.copy, language };
  date = { ...CONFIG.date, ...translation.date };
  date.timeline = CONFIG.date.timeline.map((stop, index) => {
    const localized = { ...stop, ...translation.date?.timeline?.[index] };
    return { ...localized, note: fill(localized.note, { meetLocation: date.meetLocation ?? "" }) };
  });
  share = { ...CONFIG.share, ...translation.share };
}

function shareDetails(pageUrl) {
  const url = new URL(pageUrl, document.baseURI);
  url.hash = "";
  return {
    "og:type": "website",
    "og:title": fill(share.title),
    "og:description": fill(share.description),
    "og:image": share.image ? new URL(share.image, url).href : "",
    "og:image:alt": share.imageAlt,
    "og:url": url.href
  };
}

function sharePreviewTags(pageUrl = share.url) {
  if (!/^https?:\/\//i.test(pageUrl)) {
    throw new Error("Set CONFIG.share.url to the full public invitation URL first.");
  }
  const escape = value => String(value).replace(/[&<>"']/g, character =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const details = shareDetails(pageUrl);
  return [
    `<title>${escape(details["og:title"])}</title>`,
    ...Object.entries(details).map(([property, value]) =>
      `<meta property="${property}" content="${escape(value)}">`)
  ].join("\n  ");
}

function applyCopy() {
  document.documentElement.lang = copy.language;
  document.querySelectorAll("[data-copy]").forEach(element => {
    paintText(element, fill(copy[element.dataset.copy]));
  });
  const details = shareDetails(share.url || document.URL);
  document.title = details["og:title"];
  Object.entries(details).forEach(([property, value]) => {
    const tag = document.querySelector(`meta[property="${property}"]`);
    if (tag) tag.content = value;
  });
  $("progress").setAttribute("aria-label", copy.progress);
  $("progress").querySelectorAll(".dot").forEach((dot, index) => {
    dot.setAttribute("aria-label", copy.progressLabels[index]);
  });
  const medalText = translation.medalText ?? CONFIG.medalText;
  $("medal").setAttribute("aria-label", fill(copy.medalAction, { medalText }));
  paintText($("medal-text"), medalText);
  clearTimeout(typingTimer);
  $("quote-screen").textContent = $("quote-visual").textContent = paperCopy(translation.quote ?? CONFIG.quote);
  paintText($("date-heading"), date.title);
  paintText($("place"), date.location);
  paintText($("dress-code"), date.dressCode);
  $("maps").href = date.mapLink;
  paintText($("dessert-heading"), translation.wheel?.title ?? CONFIG.wheel.title);
  loveNote.refresh();
  $("toast").setAttribute("aria-label", copy.toast);
  updatePosterMarks();

  const alts = [translation.childhoodAlt ?? CONFIG.childhoodAlt,
    ...CONFIG.nowPhotos.map((_, index) => translation.nowAlts?.[index] ?? CONFIG.nowAlts[index])];
  document.querySelectorAll(".photo").forEach((frame, index) => {
    const image = frame.querySelector("img");
    if (image) image.alt = fill(alts[index] ?? "");
    frame.querySelector(".photo-placeholder").textContent = copy.missingPhoto;
  });
  refreshDateCopy();
  refreshWheelCopy();
  refreshMusicCopy();
}

function setupLanguageSwitch() {
  if (!CONFIG.translations?.["zh-Hant"]) return;
  const button = $("language");
  const updateButton = () => {
    const next = language === "en" ? "zh-Hant" : "en";
    button.lang = next;
    button.textContent = CONFIG.languageLabels[next];
    button.title = copy.languageSwitch;
  };
  button.hidden = false;
  updateButton();
  button.addEventListener("click", () => {
    const active = story.querySelector(".is-active");
    const relativeScroll = active ? story.scrollTop - active.offsetTop : 0;
    selectLanguage(button.lang);
    applyCopy();
    updateButton();
    if (active) story.scrollTop = active.offsetTop + Math.max(0, relativeScroll);
  });
}

function makePhoto(path, stamp) {
  const print = document.createElement("figure");
  print.className = "print";
  const frame = document.createElement("div");
  frame.className = "photo";
  const placeholder = document.createElement("span");
  placeholder.className = "photo-placeholder";
  frame.append(placeholder);

  if (path) {
    const photo = document.createElement("img");
    photo.loading = "lazy";
    photo.decoding = "async";
    photo.addEventListener("load", () => { placeholder.hidden = true; }, { once: true });
    photo.addEventListener("error", () => { photo.hidden = true; }, { once: true });
    photo.src = path;
    frame.append(photo);
  }

  if (stamp) {
    const dateStamp = document.createElement("span");
    dateStamp.className = "stamp";
    dateStamp.textContent = stamp;
    frame.append(dateStamp);
  }
  print.append(frame);
  return print;
}

function setupPhotos() {
  const childhoodStamp = [CONFIG.childhoodYear, CONFIG.childhoodStampSuffix].filter(Boolean).join(" ");
  $("childhood").append(makePhoto(CONFIG.childhoodPhoto, childhoodStamp));
  CONFIG.nowPhotos.forEach((path, index) => {
    const stamp = CONFIG.nowStamp ?? CONFIG.nowStamps?.[index];
    const print = makePhoto(path, stamp);
    print.style.setProperty("--tilt", `${[-7, 5, -4][index % 3]}deg`);
    print.style.setProperty("--offset", `${[-14, 13, -10][index % 3]}px`);
    print.style.setProperty("--delay", `${index * 150}ms`);
    $("film-strip").append(print);
  });
}

let typingTimer;
function typeQuote() {
  clearTimeout(typingTimer);
  const output = $("quote-visual");
  const quote = paperCopy(translation.quote ?? CONFIG.quote);
  if (reducedMotion.matches || !quote) {
    output.textContent = quote;
    return;
  }
  const characters = splitText(quote);
  output.textContent = "";
  let index = 0;
  const step = () => {
    output.textContent += characters[index++];
    if (index < characters.length) typingTimer = setTimeout(step, Math.min(34, 3500 / characters.length));
  };
  typingTimer = setTimeout(step, 160);
}

function splitText(text) {
  return typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(language).segment(text), part => part.segment)
    : Array.from(text);
}

function invitationWallTime(start) {
  const wallTime = new Date(date.dateTimeISO.slice(0, 19) + "Z");
  return Number.isFinite(wallTime.getTime()) ? wallTime : start;
}

function setupLoveNote() {
  const card = $("notes-card");
  const body = $("ending-message");
  const signature = $("note-signature");
  const stamp = $("note-date");
  const skip = $("note-skip");
  const done = $("note-done");
  const targets = [$("note-typed-body"), $("note-typed-signature")];
  let timer;
  let bounce;

  function finish() {
    clearTimeout(timer);
    card.classList.remove("is-typing");
    skip.hidden = true;
  }

  function refresh() {
    finish();
    const title = translation.noteTitle ?? CONFIG.noteTitle ?? "{toName}";
    $("note-title").textContent = paperCopy(fill(title));
    body.textContent = paperCopy(fill(translation.endingMessage ?? CONFIG.endingMessage));
    const start = new Date(date.dateTimeISO);
    stamp.hidden = !Number.isFinite(start.getTime());
    if (stamp.hidden) return;
    stamp.dateTime = date.dateTimeISO;
    const wallTime = invitationWallTime(start);
    const timeFormat = { timeStyle: "short", hourCycle: "h23", timeZone: "UTC" };
    if (language === "zh-Hant") {
      const day = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(wallTime);
      const time = new Intl.DateTimeFormat(language, timeFormat).format(wallTime);
      stamp.textContent = `${day} ${time}`;
    } else {
      stamp.textContent = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
        ...timeFormat, dateStyle: "long"
      }).format(wallTime);
    }
  }

  function play() {
    finish();
    if (reducedMotion.matches) return;
    const lines = [body, signature].map((source, index) => ({
      target: targets[index], characters: splitText(source.textContent)
    })).filter(({ characters }) => characters.length);
    if (!lines.length) return;
    targets.forEach(target => {
      target.textContent = "";
      target.classList.remove("has-cursor");
    });
    card.classList.add("is-typing");
    skip.hidden = false;
    lines[0].target.classList.add("has-cursor");
    let line = 0;
    let index = 0;

    function typeNext() {
      const { target, characters } = lines[line];
      const character = characters[index++];
      target.textContent += character;
      if (index === characters.length) {
        target.classList.remove("has-cursor");
        if (++line === lines.length) {
          finish();
          return;
        }
        index = 0;
        lines[line].target.classList.add("has-cursor");
        timer = setTimeout(typeNext, 260);
        return;
      }
      const pause = /[.!?。！？]/u.test(character) ? 155 : /[,，、]/u.test(character) ? 85 : 0;
      timer = setTimeout(typeNext, 12 + Math.random() * 22 + pause);
    }
    timer = setTimeout(typeNext, 170);
  }

  card.addEventListener("click", finish);
  done.addEventListener("click", () => {
    if (reducedMotion.matches) return;
    bounce?.cancel();
    bounce = done.animate?.([
      { transform: "scale(1)" }, { transform: "scale(.89)" },
      { transform: "translateY(-2px) scale(1.06)" }, { transform: "scale(1)" }
    ], { duration: 280, easing: "ease-out" });
  });
  reducedMotion.addEventListener("change", () => {
    if (!reducedMotion.matches) return;
    bounce?.cancel();
    finish();
  });
  return { refresh, play, finish };
}

$("medal").addEventListener("click", () => {
  const medal = $("medal");
  if (reducedMotion.matches || medal.classList.contains("is-spinning")) return;
  medal.classList.add("is-spinning");
  setTimeout(() => medal.classList.remove("is-spinning"), 810);
  for (let index = 0; index < 15; index++) {
    const icon = ["heart", "star", "squiggle", "sparkle"][index % 4];
    const confetti = doodle(icon, "doodle medal-piece");
    const angle = index * Math.PI * 2 / 15;
    const distance = 39 + Math.random() * 47;
    confetti.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
    confetti.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
    medal.parentElement.append(confetti);
    setTimeout(() => confetti.remove(), 770);
  }
});

function dropHearts() {
  const hearts = $("hearts");
  hearts.replaceChildren();
  if (reducedMotion.matches) return;
  for (let index = 0; index < 25; index++) {
    const heart = doodle(index % 2 ? "heart" : "star", "doodle heart");
    heart.style.setProperty("--left", `${Math.random() * 98}%`);
    heart.style.setProperty("--size", `${.43 + Math.random() * .66}rem`);
    heart.style.setProperty("--duration", `${3.4 + Math.random() * 2.5}s`);
    heart.style.setProperty("--delay", `${Math.random() * 2.4}s`);
    heart.style.setProperty("--drift", `${Math.random() * 80 - 40}px`);
    hearts.append(heart);
  }
}

function setupNavigation() {
  let active;
  let frame;
  const navigate = id => {
    const section = $(id);
    section.querySelector("h1, h2").focus({ preventScroll: true });
    story.scrollTo({ top: section.offsetTop, behavior: reducedMotion.matches ? "instant" : "smooth" });
  };
  const dots = scenes.map((scene, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dot";
    dot.setAttribute("aria-label", copy.progressLabels[index]);
    dot.addEventListener("click", () => navigate(scene.id));
    $("progress").append(dot);
    return dot;
  });

  function updateProgress() {
    const marker = story.scrollTop + story.clientHeight / 2;
    let index = scenes.findIndex(section => marker < section.offsetTop + section.offsetHeight);
    if (index < 0) index = scenes.length - 1;
    if (active === index) return;
    if (scenes[active]?.id === "ending") loveNote.finish();
    scenes[active]?.classList.remove("is-active");
    dots[active]?.removeAttribute("aria-current");
    active = index;
    scenes[index].classList.add("is-active");
    dots[index].setAttribute("aria-current", "step");
    if (scenes[index].id === "cover") typeQuote();
    if (scenes[index].id === "ending") {
      dropHearts();
      loveNote.play();
    }
  }
  function scheduleProgress() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(updateProgress);
  }
  story.addEventListener("scroll", scheduleProgress, { passive: true });
  window.addEventListener("resize", scheduleProgress);
  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => navigate(button.dataset.go));
  });
  $("replay").addEventListener("click", () => {
    resetWheel();
    navigate("cover");
  });
  reducedMotion.addEventListener("change", () => {
    clearTimeout(typingTimer);
    $("quote-visual").textContent = paperCopy(translation.quote ?? CONFIG.quote);
    $("hearts").replaceChildren();
  });
  updateProgress();
}

function setupDate() {
  const start = new Date(date.dateTimeISO);
  const valid = Number.isFinite(start.getTime());
  const stamp = $("ticket-date");
  const field = $("clock");
  const arrived = $("arrived");
  const unitLabels = [];
  const units = copy.countdownUnits.map(() => {
    const item = document.createElement("span");
    const number = document.createElement("b");
    const label = document.createTextNode("");
    unitLabels.push(label);
    item.append(number, label);
    field.append(item);
    return number;
  });

  if (valid) {
    stamp.dateTime = date.dateTimeISO;
    $("calendar").addEventListener("click", () => downloadCalendar(start));
  } else {
    stamp.hidden = true;
    $("calendar").disabled = true;
  }

  let timer;
  function tick() {
    const seconds = Math.ceil((start.getTime() - Date.now()) / 1000);
    if (!valid || seconds <= 0) {
      field.hidden = true;
      paintText(arrived, valid ? copy.dateArrived : copy.dateUnavailable);
      arrived.hidden = false;
      clearInterval(timer);
      return false;
    }
    const remaining = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];
    units.forEach((number, index) => { number.textContent = String(remaining[index]).padStart(2, "0"); });
    return true;
  }
  if (tick()) timer = setInterval(tick, 1000);

  const timeline = $("timeline");
  const stops = date.timeline.map(step => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "timeline-stop";
    const dot = document.createElement("span");
    dot.className = "stop-dot";
    dot.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "stop-text";
    const label = document.createElement("span");
    label.className = "stop-heading";
    const time = document.createElement("time");
    const note = document.createElement("span");
    note.className = "stop-note";
    time.textContent = step.time;
    if (/^\d\d:\d\d$/.test(step.time)) time.dateTime = step.time;
    const title = document.createTextNode("");
    label.append(time, title);
    text.append(label, note);
    button.append(dot, text);
    item.append(button);
    timeline.append(item);
    return { title, note, button, dot };
  });
  const redrawRoute = setupTimelineRoute(stops);

  return () => {
    unitLabels.forEach((label, index) => { label.data = copy.countdownUnits[index]; });
    if (!arrived.hidden) paintText(arrived, valid ? copy.dateArrived : copy.dateUnavailable);
    stops.forEach(({ title, note }, index) => {
      title.data = paperCopy(date.timeline[index].title);
      paintText(note, date.timeline[index].note);
    });
    $("route-replay").setAttribute("aria-label", copy.routeReplay);
    $("route-replay").title = copy.routeReplay;
    redrawRoute();
    if (!valid) return;
    const offset = date.dateTimeISO.match(/([+-]\d{2}:\d{2}|Z)$/i)?.[1];
    const readable = new Intl.DateTimeFormat(language, {
      dateStyle: "medium", timeStyle: "short", timeZone: "UTC"
    }).format(invitationWallTime(start));
    stamp.textContent = offset && offset.toUpperCase() !== "Z" ? `${readable} · UTC${offset}` : readable;
  };
}

function setupTimelineRoute(stops) {
  const route = $("timeline-route");
  if (!stops.length) {
    route.hidden = true;
    return () => {};
  }

  const art = $("route-art");
  const line = $("route-line");
  const car = $("route-car");
  const replay = $("route-replay");
  const last = stops.length - 1;
  let trackX = 0;
  let firstY = 0;
  let distances = [];
  let position = 0;
  let frame;
  let pause;
  let activeStop;
  let drag;
  let observer;

  const distanceAt = stop => {
    const index = Math.floor(stop);
    const from = distances[index];
    return from + ((distances[index + 1] ?? from) - from) * (stop - index);
  };

  function positionCar() {
    const distance = distanceAt(position);
    const point = last ? line.getPointAtLength(distance) : { x: trackX, y: firstY };
    let tilt = 0;
    if (last && !reducedMotion.matches && car.classList.contains("is-moving")) {
      const before = line.getPointAtLength(Math.max(0, distance - 2));
      const after = line.getPointAtLength(Math.min(distances[last], distance + 2));
      tilt = Math.max(-13, Math.min(13, (after.x - before.x) * 5));
    }
    car.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${tilt})`);
  }

  function redraw() {
    const bounds = art.getBoundingClientRect();
    if (!bounds.height) return;
    art.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    const dots = stops.map(({ dot }) => dot.getBoundingClientRect());
    trackX = dots[0].left + dots[0].width / 2 - bounds.left;
    const centers = dots.map(rect => rect.top + rect.height / 2 - bounds.top);
    firstY = centers[0];
    let path = `M${trackX},${firstY}`;
    distances = [0];
    centers.slice(1).forEach((end, index) => {
      const start = centers[index];
      const half = (start + end) / 2;
      path += ` C${trackX + 7},${start + 6} ${trackX + 7},${half - 6} ${trackX},${half}`;
      path += ` C${trackX - 7},${half + 6} ${trackX - 7},${end - 6} ${trackX},${end}`;
      line.setAttribute("d", path);
      distances.push(line.getTotalLength());
    });
    positionCar();
    car.classList.add("is-positioned");
  }

  function arrive(index, beep = false) {
    car.classList.remove("is-moving", "is-beeping");
    position = index;
    positionCar();
    activeStop?.removeAttribute("aria-current");
    activeStop = stops[index].button;
    activeStop.setAttribute("aria-current", "step");
    activeStop.classList.add("is-visited");
    if (beep && !reducedMotion.matches) car.classList.add("is-beeping");
  }

  function cancelDrive() {
    cancelAnimationFrame(frame);
    clearTimeout(pause);
    const pointer = drag?.id;
    drag = undefined;
    if (pointer != null && car.hasPointerCapture(pointer)) car.releasePointerCapture(pointer);
    car.classList.remove("is-moving", "is-beeping", "is-dragging");
  }

  function driveTo(index, beep, onArrival) {
    const origin = position;
    const finish = () => {
      arrive(index, beep);
      onArrival?.();
    };
    if (reducedMotion.matches || Math.abs(index - origin) < .01) {
      finish();
      return;
    }
    car.classList.add("is-moving");
    const driveLength = Math.abs(distanceAt(index) - distanceAt(origin));
    const duration = Math.max(330, Math.min(1450, driveLength * 13));
    const start = performance.now();
    const step = now => {
      const fraction = Math.min(1, (now - start) / duration);
      const eased = fraction * fraction * (3 - 2 * fraction);
      position = origin + (index - origin) * eased;
      positionCar();
      if (fraction < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
  }

  function animateRoute() {
    cancelDrive();
    stops.forEach(({ button }) => button.classList.remove("is-visited"));
    arrive(0);
    if (reducedMotion.matches || !last) return;
    function next(index) {
      if (index <= last) pause = setTimeout(() => driveTo(index, false, () => next(index + 1)), 340);
    }
    next(1);
  }

  stops.forEach(({ button }, index) => {
    button.addEventListener("click", () => {
      observer?.disconnect();
      cancelDrive();
      driveTo(index, true);
    });
  });
  replay.hidden = last === 0;
  replay.addEventListener("click", () => {
    observer?.disconnect();
    animateRoute();
  });

  function moveWithPointer(event) {
    if (event.pointerId !== drag?.id) return;
    const y = event.clientY - art.getBoundingClientRect().top - drag.offset;
    let low = 0;
    let high = distances[last];
    for (let step = 0; step < 10; step++) {
      const middle = (high + low) / 2;
      if (line.getPointAtLength(middle).y < y) low = middle;
      else high = middle;
    }
    const end = distances.findIndex(distance => distance >= high);
    const start = Math.max(0, end - 1);
    position = end > 0 ? start + (high - distances[start]) / (distances[end] - distances[start]) : 0;
    positionCar();
  }

  car.addEventListener("pointerdown", event => {
    if (!last || reducedMotion.matches || drag || event.button !== 0) return;
    observer?.disconnect();
    cancelDrive();
    const carY = line.getPointAtLength(distanceAt(position)).y + art.getBoundingClientRect().top;
    drag = { id: event.pointerId, offset: event.clientY - carY };
    car.classList.add("is-dragging", "is-moving");
    car.setPointerCapture(event.pointerId);
  });
  car.addEventListener("pointermove", moveWithPointer);
  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    if (event.type === "pointerup") moveWithPointer(event);
    drag = undefined;
    car.classList.remove("is-dragging", "is-moving");
    const distance = distanceAt(position);
    const closest = distances.reduce((best, point, index) =>
      Math.abs(point - distance) < Math.abs(distances[best] - distance) ? index : best, 0);
    driveTo(closest, event.type === "pointerup");
  }
  car.addEventListener("pointerup", endDrag);
  car.addEventListener("pointercancel", endDrag);
  car.addEventListener("lostpointercapture", endDrag);
  car.querySelector(".car-bounce").addEventListener("animationend", event => {
    if (event.animationName === "car-beep") car.classList.remove("is-beeping");
  });

  redraw();
  arrive(0);
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(redraw);
    stops.forEach(({ button }) => resize.observe(button));
  } else {
    window.addEventListener("resize", redraw);
  }
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        animateRoute();
      }
    }, { root: story, threshold: .35 });
    observer.observe(route);
  }
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) animateRoute();
  });
  return redraw;
}

function downloadCalendar(start) {
  const encodeText = value => String(value)
    .replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
  const timestamp = value => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const duration = Number(date.calendarDurationMinutes);
  const end = new Date(start.getTime() + duration * 60000);
  const identifier = [start.toISOString(), CONFIG.toName, CONFIG.fromName].join("|");
  const uid = Array.from(new TextEncoder().encode(identifier), byte => byte.toString(16).padStart(2, "0")).join("");
  const agenda = date.timeline.map(step => `${step.time} ${step.title} — ${step.note}`);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Date Invitation//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}@date-invitation`,
    `DTSTAMP:${timestamp(new Date())}`,
    `DTSTART:${timestamp(start)}`,
    ...(duration > 0 && Number.isFinite(end.getTime()) ? [`DTEND:${timestamp(end)}`] : []),
    `SUMMARY:${encodeText(date.title)}`,
    `LOCATION:${encodeText(date.location)}`,
    `DESCRIPTION:${encodeText([...agenda, `${copy.dressCode} ${date.dressCode}`, date.mapLink].join("\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  const encoder = new TextEncoder();
  const folded = lines.map(line => {
    let result = "";
    let bytes = 0;
    for (const character of line) {
      const size = encoder.encode(character).length;
      if (bytes + size > 75) {
        result += "\r\n ";
        bytes = 1;
      }
      result += character;
      bytes += size;
    }
    return result;
  });
  const file = new Blob([folded.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = copy.calendarFilename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const options = CONFIG.wheel.options;
const wheel = $("wheel");
const wheelTrigger = $("wheel-trigger");
const spinButton = $("spin");
const resultCard = $("result");
const finality = $("finality");
const dessertArt = {
  "\u{1F366}": "cone", "\u{1F370}": "cake", "\u{1F9CB}": "tea",
  "\u{1F9C7}": "waffle", "\u{1F95E}": "crepe", "\u2728": "churros"
};
let spins = 0;
let winner = -1;
let rotation = 0;
let spinAnimation;

function svgElement(tag, attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function setupWheel() {
  const sector = 360 / options.length;
  const point = degrees => {
    const angle = degrees * Math.PI / 180;
    return `${160 + Math.cos(angle) * 160},${160 + Math.sin(angle) * 160}`;
  };
  const colors = ["var(--blue)", "var(--yellow)", "var(--pink)"];
  options.forEach((_, index) => {
    const angle = -90 + index * sector;
    const d = `M160,160 L${point(angle - sector / 2)} A160,160 0 0 1 ${point(angle + sector / 2)} Z`;
    wheel.append(svgElement("path", { d, fill: colors[index % colors.length], transform: "translate(3 3)" }));
    wheel.append(svgElement("path", { d, fill: "url(#wheel-grain)" }));
    const item = document.createElement("li");
    $("wheel-options").append(item);
  });

  options.forEach((_, index) => {
    const angle = -90 + index * sector;
    wheel.append(svgElement("path", {
      d: `M160,160 L${point(angle - sector / 2)}`, class: "wheel-seam"
    }));
  });

  options.forEach((_, index) => {
    const angle = -90 + index * sector;
    const flipped = angle > 90 && angle < 270;
    const group = svgElement("g", { transform: `rotate(${angle} 160 160) translate(264 160)` });
    const label = svgElement("text", {
      class: "wheel-label", "text-anchor": "middle",
      "dominant-baseline": "central",
      transform: flipped ? "rotate(180)" : "rotate(0)"
    });
    const icon = doodle(dessertArt[CONFIG.wheel.emojis?.[index]] ?? "star");
    Object.entries({ x: -69, y: -10, width: 20, height: 20 }).forEach(([key, value]) => icon.setAttribute(key, value));
    group.append(icon, label);
    wheel.append(group);
  });
  spinButton.addEventListener("click", spin);
  wheelTrigger.addEventListener("click", spin);
}

function dessertLabel(option) {
  const labels = translation.wheel?.labels ?? {};
  return Object.hasOwn(labels, option) ? labels[option] : option;
}

function refreshWheelCopy() {
  const items = $("wheel-options").children;
  wheel.querySelectorAll(".wheel-label").forEach((label, index) => {
    items[index].textContent = label.textContent = paperCopy(dessertLabel(options[index]));
    label.removeAttribute("textLength");
    if (label.getComputedTextLength() > 91) {
      label.setAttribute("textLength", 91);
      label.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  });
  refreshSpinControls();
  refreshWheelResult();
}

function refreshSpinControls() {
  const label = spinButton.disabled ? copy.spinning : spins ? copy.respin : copy.spin;
  spinButton.textContent = label;
  wheelTrigger.setAttribute("aria-label", spins >= 2 ? copy.final : label);
  wheelTrigger.setAttribute("aria-disabled", String(spinButton.disabled || spins >= 2));
}

function refreshWheelResult() {
  if (winner < 0 || resultCard.hidden) return;
  const option = options[winner];
  const messages = (translation.wheel ? translation.wheel.messages : CONFIG.wheel.messages) ?? {};
  const message = Object.hasOwn(messages, option) ? messages[option] : copy.result;
  const emoji = CONFIG.wheel.emojis?.[winner];
  paintText(resultCard, fill(message, { dessert: dessertLabel(option) }), dessertArt[emoji] ?? (emoji ? "star" : undefined));
}

async function spin() {
  if (spinButton.disabled || spins >= 2) return;
  spinButton.disabled = true;
  refreshSpinControls();
  resultCard.hidden = true;
  const candidates = options.map((_, index) => index).filter(index => index !== winner);
  const selected = candidates[Math.floor(Math.random() * candidates.length)];
  const sector = 360 / options.length;
  const normalize = angle => ((angle % 360) + 360) % 360;
  const target = normalize(-selected * sector + (Math.random() - .5) * sector * .55);
  const next = rotation + 5 * 360 + normalize(target - rotation);
  if (!reducedMotion.matches && typeof wheel.animate === "function") {
    spinAnimation = wheel.animate([
      { transform: `rotate(${rotation}deg)` },
      { transform: `rotate(${next}deg)` }
    ], { duration: 3800, easing: "cubic-bezier(.13,.67,.13,1)", fill: "forwards" });
    try {
      await spinAnimation.finished;
    } catch {
      return;
    }
  }
  rotation = normalize(next);
  wheel.style.transform = `rotate(${rotation}deg)`;
  spinAnimation?.cancel();
  spinAnimation = undefined;
  winner = selected;
  spins++;
  resultCard.hidden = false;
  finality.hidden = spins < 2;
  spinButton.hidden = spins >= 2;
  spinButton.disabled = false;
  refreshSpinControls();
  refreshWheelResult();
}

function resetWheel() {
  spinAnimation?.cancel();
  spinAnimation = undefined;
  spins = 0;
  winner = -1;
  rotation = 0;
  wheel.style.transform = "";
  spinButton.disabled = false;
  spinButton.hidden = false;
  refreshSpinControls();
  resultCard.hidden = true;
  finality.hidden = true;
}

function refreshMusicCopy() {
  if (!CONFIG.music) return;
  const button = $("music");
  const label = button.disabled ? copy.musicUnavailable
    : button.getAttribute("aria-pressed") === "true" ? copy.musicPause : copy.musicPlay;
  button.title = label;
  button.setAttribute("aria-label", label);
}

function setupMusic() {
  if (!CONFIG.music) return;
  const button = $("music");
  const music = new Audio();
  music.src = CONFIG.music;
  music.preload = "none";
  music.loop = true;
  button.hidden = false;
  const update = playing => {
    button.setAttribute("aria-pressed", String(playing));
    refreshMusicCopy();
  };
  update(false);
  music.addEventListener("play", () => update(true));
  music.addEventListener("pause", () => update(false));
  music.addEventListener("error", () => {
    button.disabled = true;
    update(false);
  });
  button.addEventListener("click", async () => {
    if (!music.paused) {
      music.pause();
      return;
    }
    try {
      await music.play();
    } catch {
      if (!music.error) update(false);
    }
  });
}

selectLanguage(CONFIG.defaultLanguage ?? "en");
setupPaperDetails();
setupPhotos();
const refreshDateCopy = setupDate();
const loveNote = setupLoveNote();
setupWheel();
applyCopy();
setupNavigation();
setupMusic();
setupLanguageSwitch();
