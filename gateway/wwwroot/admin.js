import { parseCloud, plan } from "./plan.js";
const $ = (id) => document.getElementById(id);
const preview = null;
let lv = navigator.language.startsWith("lv"),
  data,
  cloud,
  department = "",
  removed = new Set();
const t = (en, la) => (lv ? la : en);
const name = (x) => t(x.en, x.lv);
function el(tag, text, cls) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
const date = (s) =>
  new Date(s).toLocaleString(lv ? "lv-LV" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const dept = (r) =>
  lv
    ? {
        Legal: "Juridiskā",
        Finance: "Finanses",
        Project: "Projekti",
        Procurement: "Iepirkumi",
        IT: "IT",
        Management: "Vadība",
        Infrastructure: "Infrastruktūra",
        Maintenance: "Apkope",
      }[r]
    : r === "Project"
      ? "Projects"
      : r;
const status = (s) =>
  ({
    ready: t("Configured", "Konfigurēts"),
    group: t("No AD group", "Nav AD grupas"),
    excluded: t("Excluded", "Izslēgts"),
    invalidList: t("Invalid list", "Kļūdains saraksts"),
    aiOff: t("AI off", "MI izslēgts"),
    models: t("Check models", "Pārbaudīt modeļus"),
    aiGroup: t("No AI group", "Nav MI grupas"),
    unknown: "—",
  })[s];
function options(id, choices) {
  const old = $(id).value;
  $(id).replaceChildren(
    ...choices.map(([value, text]) => new Option(text, value)),
  );
  if (choices.some((x) => x[0] === old)) $(id).value = old;
}
function pill(s) {
  return el(
    "span",
    status(s),
    "pill " +
      (s === "ready"
        ? "ready"
        : ["group", "invalidList", "aiGroup", "models"].includes(s)
          ? "missing"
          : ""),
  );
}
function table() {
  const q = $("query").value.trim().toLowerCase(),
    kind = $("type").value,
    state = $("state").value;
  const list = data.tasks.filter(
    (x) =>
      (!department || department === x.role) &&
      (!kind || kind === (x.ai ? "ai" : "basic")) &&
      (!state ||
        (state === "different"
          ? cloud && cloud.enabled.has(x.id) !== (x.state === "ready")
          : state === "ready"
            ? x.state === "ready"
            : x.state !== "ready")) &&
      [x.id, x.en, x.lv, x.role, dept(x.role)]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  $("total").textContent = list.length + " / " + data.tasks.length;
  const header = el("tr", "");
  for (const title of [
    t("Workflow", "Uzdevums"),
    t("Type", "Veids"),
    t("Local", "Lokāli"),
    t("Cloud", "Mākonī"),
    t("Reviews", "Pārbaudes"),
    t("Minutes saved · estimates", "Ietaupītās minūtes · aplēses"),
  ])
    header.append(el("th", title));
  $("head").replaceChildren(header);
  $("body").replaceChildren(
    ...list.map((x) => {
      const row = el("tr", ""),
        title = el("td", name(x));
      title.append(el("small", dept(x.role) + " · " + x.id));
      row.append(
        title,
        el("td", x.ai ? t("AI", "MI") : t("Rules", "Noteikumi")),
      );
      for (const s of [
        x.state,
        cloud ? (cloud.enabled.has(x.id) ? "ready" : "excluded") : "unknown",
      ]) {
        const cell = el("td", "");
        cell.append(pill(s));
        row.append(cell);
      }
      row.append(
        el("td", x.count),
        el(
          "td",
          x.estimate ? x.estimate.minutes + " · " + x.estimate.reports : "—",
        ),
      );
      return row;
    }),
  );
  if (!list.length) {
    const row = el("tr", ""),
      cell = el("td", t("No matching workflows", "Nav atbilstošu uzdevumu"));
    cell.colSpan = 6;
    row.append(cell);
    $("body").append(row);
  }
}
function render() {
  document.documentElement.lang = lv ? "lv" : "en";
  $("lang").textContent = lv ? "EN" : "LV";
  $("brand").textContent = t("Administration", "Pārvaldība");
  $("workspace").textContent = t("Review workspace", "Pārbaudes rīki");
  $("workspace").hidden = !!preview;
  if (!data) return;
  $("opsTitle").textContent = t(
    "Servers, updates and local models",
    "Serveri, atjauninājumi un vietējie modeļi",
  );
  $("releaseLabel").textContent = t("Release SHA", "Versijas SHA");
  $("modelLabel").textContent = t("Model", "Modelis");
  $("guardLabel").textContent = t("Guard", "Filtrs");
  $("rollout").textContent = t(
    "Export rollout plan",
    "Eksportēt ieviešanas plānu",
  );
  $("opsHelp").textContent = t(
    "Use an approved release ID and two allowed tags, or leave both tags blank to switch AI off. A deployment operator must approve and run the plan.",
    "Izvēlieties apstiprinātu versiju un divus atļautos modeļus vai atstājiet abus tukšus, lai izslēgtu MI. Operatoram jāapstiprina un jāizpilda plāns.",
  );
  const tasks = data.tasks;
  $("departments").textContent = t("Departments", "Nodaļas");
  $("privacy").textContent = t(
    "Only configuration and totals are shown. Document text and user IDs stay out of this view.",
    "Redzami tikai iestatījumi un kopsummas. Dokumentu teksts un lietotāju ID nav iekļauti.",
  );
  $("nav").replaceChildren(
    ...["", ...new Set(tasks.map((x) => x.role))].map((r) => {
      const b = el("button", r ? dept(r) : t("All workflows", "Visi uzdevumi"));
      b.append(el("span", tasks.filter((x) => !r || x.role === r).length));
      b.setAttribute("aria-pressed", String(r === department));
      b.onclick = () => {
        department = r;
        render();
      };
      return b;
    }),
  );
  $("title").textContent = t("Workflow overview", "Uzdevumu pārskats");
  $("updated").textContent = preview
    ? t(
        "Interactive demo · Fictional configuration and counts",
        "Demonstrācija · Izdomāti iestatījumi un dati",
      )
    : t("Local configuration checked ", "Lokālā konfigurācija pārbaudīta ") +
      date(data.checked);
  $("refresh").textContent = t("Refresh local", "Atjaunot lokālos datus");
  $("stage").textContent = t("Plan changes", "Plānot izmaiņas");
  const ready = tasks.filter((x) => x.state === "ready"),
    ai = ready.filter((x) => x.ai);
  const cards = [
    [
      t("Local workflows", "Lokālie uzdevumi"),
      ready.length + " / " + tasks.length,
      t("Configured across all teams", "Visās nodaļās konfigurēti"),
    ],
    [
      t("Local AI", "Lokālais MI"),
      ai.length + " / " + tasks.filter((x) => x.ai).length,
      t("Configured AI tasks", "Konfigurēti MI uzdevumi"),
    ],
    [
      t("Cloud workflows", "Mākoņa uzdevumi"),
      cloud ? cloud.enabled.size + " / " + tasks.length : "—",
      cloud ? t("From snapshot", "No datnes") : t("No snapshot", "Nav datnes"),
    ],
    [
      t("Local reviews", "Lokālās pārbaudes"),
      tasks.reduce((n, x) => n + x.count, 0),
      t("Since ", "Kopš ") + date(data.since),
    ],
  ];
  $("cards").replaceChildren(
    ...cards.map(([title, value, sub]) => {
      const box = el("div", "");
      box.append(el("b", title), el("strong", value), el("small", sub));
      return box;
    }),
  );
  $("cloudTitle").textContent =
    "MI Tools · " +
    (cloud ? cloud.mode : t("Cloud comparison", "Mākoņa salīdzinājums"));
  $("cloudNote").textContent = cloud
    ? t("Snapshot from ", "Datu laiks ") +
      date(cloud.checked) +
      t(" · Imported, not live", " · Importētie dati") +
      (Date.now() - Date.parse(cloud.checked) > 86400000
        ? t(" · Over 24 hours old", " · Vecāki par 24 stundām")
        : "")
    : t(
        "Open a configuration snapshot locally to compare both deployments.",
        "Atveriet konfigurācijas datni, lai salīdzinātu abas vides.",
      );
  $("disconnect").hidden = !cloud;
  $("disconnect").textContent = t("Remove", "Noņemt");
  $("import").textContent = preview
    ? t("Load sample", "Ielādēt piemēru")
    : t("Import JSON", "Importēt JSON");
  $("query").placeholder = t("Search names or IDs", "Meklēt nosaukumu vai ID");
  $("query").setAttribute("aria-label", $("query").placeholder);
  $("type").setAttribute("aria-label", t("Workflow type", "Uzdevuma veids"));
  $("state").setAttribute("aria-label", t("Configuration", "Konfigurācija"));
  options("type", [
    ["", t("All types", "Visi veidi")],
    ["ai", t("AI", "MI")],
    ["basic", t("Rules", "Noteikumi")],
  ]);
  options("state", [
    ["", t("All states", "Visi stāvokļi")],
    ["ready", t("Local configured", "Lokāli konfigurēti")],
    ["off", t("Local unavailable", "Lokāli nepieejami")],
    ...(cloud ? [["different", t("Differences", "Atšķirības")]] : []),
  ]);
  $("foot").textContent = data.persistent ? t(
    "Aggregate reviews and estimates survive restarts. Configuration does not verify connectivity or individual access.",
    "Pārbaužu un aplēšu kopsummas saglabājas pēc restartēšanas. Konfigurācija neapliecina savienojumu vai lietotāja piekļuvi.",
  ) : t(
    "Configuration does not verify connectivity or individual access. Successful review counts reset when this gateway process restarts.",
    "Konfigurācija neapliecina savienojumu vai lietotāja piekļuvi. Sekmīgo pārbaužu skaits tiek atiestatīts, restartējot procesu.",
  );
  table();
}
function updatePlan() {
  const value = plan(data.tasks, cloud, $("target").value, removed);
  $("code").hidden = !value;
  $("code").value = value || "";
  $("change").textContent = removed.size
    ? value
      ? t("Excluded workflows", "Izslēgtie uzdevumi") + " · " + removed.size
      : t("Keep at least one workflow.", "Atstājiet vismaz vienu uzdevumu.")
    : t(
        "Clear a checkbox to exclude a workflow.",
        "Noņemiet atzīmi, lai izslēgtu uzdevumu.",
      );
  $("copy").disabled = !value;
  $("copy").textContent = t("Copy setting", "Kopēt iestatījumu");
}
function checklist() {
  removed.clear();
  const local = $("target").value === "local";
  const items = data.tasks.filter((x) =>
    local ? x.state === "ready" : cloud.enabled.has(x.id),
  );
  $("checklist").replaceChildren(
    ...items.map((x) => {
      const l = el("label", ""),
        c = document.createElement("input");
      c.type = "checkbox";
      c.checked = true;
      c.onchange = () => {
        if (c.checked) removed.delete(x.id);
        else removed.add(x.id);
        updatePlan();
      };
      l.append(c, " " + name(x));
      return l;
    }),
  );
  updatePlan();
  if (!items.length)
    $("change").textContent = t(
      "No configured workflows.",
      "Nav konfigurētu uzdevumu.",
    );
}
$("stage").onclick = () => {
  $("planTitle").textContent = t("Plan workflow access", "Plānot piekļuvi");
  $("planHelp").textContent = t(
    "Start with every configured workflow in the selected environment. Copy a narrower MI_TASKS list for review. Unavailable workflows will also be excluded. Nothing is applied here.",
    "Sākumā atlasīti visi konfigurētie uzdevumi izvēlētajā vidē. Kopējiet saīsināto MI_TASKS sarakstu pārbaudei. Nepieejamie uzdevumi arī tiks izslēgti. Šeit izmaiņas netiek piemērotas.",
  );
  options("target", [
    ["local", "MI Local Host"],
    ...(cloud ? [["cloud", "MI Tools · " + cloud.mode]] : []),
  ]);
  $("target").value = "local";
  checklist();
  $("dialog").showModal();
};
$("target").onchange = checklist;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("code").value);
    $("copy").textContent = t("Copied", "Nokopēts");
  } catch {
    $("code").select();
    $("change").textContent = t(
      "Copy the selected text manually.",
      "Kopējiet atlasīto tekstu manuāli.",
    );
  }
};
$("disconnect").onclick = () => {
  cloud = null;
  $("message").textContent = "";
  render();
};
$("import").onclick = () => {
  if (preview) {
    cloud = parseCloud(JSON.stringify(preview.cloud), data.tasks);
    render();
  } else $("file").click();
};
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  $("file").value = "";
  $("message").textContent = "";
  try {
    if (file.size > 16384) throw Error();
    cloud = parseCloud(await file.text(), data.tasks);
  } catch {
    cloud = null;
    $("message").textContent = t(
      "Invalid configuration snapshot. Cloud comparison cleared.",
      "Nederīga konfigurācijas datne. Salīdzinājums noņemts.",
    );
  }
  render();
};
$("query").oninput = table;
$("type").onchange = table;
$("state").onchange = table;
$("lang").onclick = () => {
  lv = !lv;
  render();
  if (!data) load();
};
async function load() {
  $("console").hidden = true;
  $("message").textContent = t("Loading…", "Ielādē…");
  $("lang").disabled = true;
  data = null;
  try {
    if (preview) {
      data = preview.local;
      cloud = parseCloud(JSON.stringify(preview.cloud), data.tasks);
    } else {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "admin" }),
        redirect: "error",
        cache: "no-store",
      });
      if (!r.ok) throw r.status;
      data = await r.json();
    }
    render();
    $("message").textContent = "";
    $("console").hidden = false;
    $("operations").hidden = !!preview;
    if (!preview) poll();
  } catch (e) {
    data = null;
    $("message").textContent =
      e === 403
        ? t(
            "A separate Windows admin group is required.",
            "Nepieciešama atsevišķa Windows administratoru grupa.",
          )
        : t(
            "Configuration unavailable. Reload to retry.",
            "Konfigurācija nav pieejama. Pārlādējiet lapu.",
          );
  } finally {
    $("lang").disabled = false;
  }
}
let generation = 0;
async function poll() {
  if (!data || preview || document.hidden) return;
  const current = ++generation;
  try {
    const response = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "fleet" }),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    if (current !== generation || !data) return;
    $("peers").textContent = [
      t("Local", "Lokālais") + " · " + (result.release || "—"),
      ...result.peers.map(
        (p) =>
          p.host +
          " · " +
          (p.ready ? p.version : t("Unavailable", "Nav pieejams")),
      ),
      date(Date.now()),
    ].join("   /   ");
    for (const id of ["model", "guard"]) {
      const old = $(id).value;
      $(id).replaceChildren(
        ...["", ...result.models].map(
          (x) => new Option(x || t("Off", "Izslēgts"), x),
        ),
      );
      if (result.models.includes(old)) $(id).value = old;
    }
    $("rollout").disabled = false;
  } catch {
    if (current !== generation) return;
    $("peers").textContent = t(
      "Monitoring unavailable",
      "Uzraudzība nav pieejama",
    );
    $("rollout").disabled = true;
    for (const id of ["model", "guard"]) $(id).replaceChildren();
  }
}
$("rollout").onclick = () => {
  const release = $("release").value,
    model = $("model").value,
    guard = $("guard").value;
  if (!/^[a-f0-9]{7,40}$/.test(release) || !!model !== !!guard) {
    $("message").textContent = t(
      "Check release and model pair.",
      "Pārbaudiet versiju un modeļu pāri.",
    );
    return;
  }
  $("message").textContent = "";
  const a = el("a", "");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ release, model, guard })], {
      type: "application/json",
    }),
  );
  a.download = "mi-rollout.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
setInterval(() => {
  if ($("operations").open) poll();
}, 60000);
$("refresh").onclick = load;
load();
