// Berinjela (simple) — the one feature: when can I go home?
//
// You log a list of times that alternate clock-in / clock-out
// (clock-in, lunch-out, lunch-in, clock-out, ...). Lunch is just the
// gap between a clock-out and the next clock-in, so a longer break is
// handled automatically. Worked time is the sum of the in -> out
// segments; you can leave once that reaches your required workday.

const DEFAULT_WORKDAY = "08:48"; // required net worked time
const ENTRIES_KEY = "berinjela-simple-entries"; // ["HH:MM", ...] chronological, alternating
const WORKDAY_KEY = "berinjela-simple-workday";

const $ = (id) => document.getElementById(id);
const els = {
  entries: $("entries"),
  addBtn: $("addBtn"),
  clearBtn: $("clearBtn"),
  workday: $("workday"),
  leaveTime: $("leaveTime"),
  eyebrow: $("eyebrow"),
  subtitle: $("subtitle"),
  meta: $("meta"),
};

let entries = []; // array of "HH:MM" strings; index 0,2,4 = clock-in, 1,3,5 = clock-out

// ---------- time helpers ----------

const parseToMinutes = (value) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value || "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
};

const formatTime = (mins) => {
  const h = Math.floor(mins / 60) % 24;
  const m = Math.floor(mins % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const formatHM = (mins) =>
  `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, "0")}`;

const isClockIn = (index) => index % 2 === 0;

// ---------- persistence ----------

const save = () => {
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  localStorage.setItem(WORKDAY_KEY, els.workday.value);
};

// ---------- core calculation ----------

function compute() {
  const required = parseToMinutes(els.workday.value) ?? 0;
  // Only the valid, parseable times participate in the math, in order.
  const mins = entries.map(parseToMinutes).filter((m) => m !== null);

  let worked = 0;
  for (let i = 0; i + 1 < mins.length; i += 2) {
    worked += Math.max(0, mins[i + 1] - mins[i]);
  }

  const currentlyIn = mins.length % 2 === 1; // odd => last event was a clock-in
  const lastIn = currentlyIn ? mins[mins.length - 1] : null;
  const lastTime = mins.length ? mins[mins.length - 1] : null;
  const remaining = Math.max(0, required - worked);

  return { required, worked, currentlyIn, lastIn, lastTime, remaining, count: mins.length };
}

// Full render: rebuild the entry rows, then the headline.
function render() {
  renderEntries();
  renderSummary();
}

// Headline only. Kept separate so typing in an input can refresh the
// numbers without rebuilding the list (which would drop focus).
function renderSummary() {
  const { required, worked, currentlyIn, lastIn, remaining, count, lastTime } = compute();

  if (count === 0) {
    els.leaveTime.textContent = "--:--";
    els.eyebrow.textContent = "You can leave at";
    els.subtitle.textContent = "Add your clock-in to see when you can go home.";
    els.meta.textContent = "";
    return;
  }

  if (currentlyIn) {
    const leaveAt = lastIn + remaining; // time you hit the required total
    els.eyebrow.textContent = remaining > 0 ? "You can leave at" : "You can leave now";
    els.leaveTime.textContent = formatTime(leaveAt);
    els.subtitle.textContent = `Required net workday of ${formatHM(required)}, lunch breaks excluded.`;
    els.meta.textContent =
      remaining > 0
        ? `${formatHM(worked)} worked · ${formatHM(remaining)} to go.`
        : `${formatHM(worked)} worked — over by ${formatHM(worked - required)}.`;
    return;
  }

  // Currently clocked out.
  if (remaining === 0) {
    els.eyebrow.textContent = "Day complete";
    els.leaveTime.textContent = formatTime(lastTime);
    els.subtitle.textContent = `You worked ${formatHM(worked)} of the ${formatHM(required)} required.`;
    els.meta.textContent = "All done for the day.";
  } else {
    els.eyebrow.textContent = "Clock back in to finish";
    els.leaveTime.textContent = "--:--";
    els.subtitle.textContent = `${formatHM(worked)} worked so far — ${formatHM(remaining)} left after you clock back in.`;
    els.meta.textContent = "On a break.";
  }
}

// ---------- entry list UI ----------

function renderEntries() {
  els.entries.innerHTML = "";
  entries.forEach((value, index) => {
    const row = document.createElement("div");
    row.className = `entry ${isClockIn(index) ? "in" : "out"}`;

    const kind = document.createElement("span");
    kind.className = "kind";
    kind.textContent = isClockIn(index) ? "Clock in" : "Clock out";

    const input = document.createElement("input");
    input.type = "time";
    input.value = value;
    input.addEventListener("input", () => {
      entries[index] = input.value;
      save();
      renderSummary(); // keep focus: don't rebuild the list while typing
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove entry");
    remove.addEventListener("click", () => {
      entries.splice(index, 1);
      save();
      render();
    });

    row.append(kind, input, remove);
    els.entries.append(row);
  });
}

// ---------- events ----------

els.addBtn.addEventListener("click", () => {
  entries.push("");
  save();
  render();
  // Focus the freshly added input.
  const inputs = els.entries.querySelectorAll("input");
  inputs[inputs.length - 1]?.focus();
});

els.clearBtn.addEventListener("click", () => {
  entries = [];
  save();
  render();
});

els.workday.addEventListener("change", () => {
  save();
  render();
});

// ---------- load ----------

entries = JSON.parse(localStorage.getItem(ENTRIES_KEY) || "[]");
els.workday.value = localStorage.getItem(WORKDAY_KEY) || DEFAULT_WORKDAY;
render();
