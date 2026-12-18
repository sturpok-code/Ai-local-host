import { columns, spreadsheet, priority } from "./pilot.js";
const $ = (id) => document.getElementById(id);
let lv = navigator.language.startsWith("lv"),
  tasks = [],
  items = [];
const t = (a, b) => (lv ? b : a);
let selected;
const task = () => tasks.find((x) => x.id === $("task").value);
function reset() {
  $("results").replaceChildren();
  $("status").textContent = "";
  items = [];
  $("csv").hidden = true;
}
function lock(busy) {
  for (const id of [
    "filter",
    "task",
    "source",
    "run",
    "clear",
    "example",
    "lang",
  ])
    $(id).disabled = busy;
  $("example").disabled = busy || !task()?.sample;
}
function render() {
  const old = $("task").value || tasks[0]?.id;
  const query = $("filter").value.trim().toLowerCase();
  const matches = tasks.filter((x) =>
    [x.role, x.id, x.en, x.lv].join(" ").toLowerCase().includes(query),
  );
  $("matches").textContent = query
    ? matches.length +
      t(
        " matches · current stays visible",
        " atbilstības · izvēlētais paliek redzams",
      )
    : "";
  $("filter").placeholder = t(
    "Search by workflow or ID",
    "Meklēt uzdevumu vai ID",
  );
  $("filter").setAttribute("aria-label", $("filter").placeholder);
  $("admin").textContent = t("Administration", "Pārvaldība");
  document.documentElement.lang = lv ? "lv" : "en";
  $("task").replaceChildren(
    ...tasks
      .filter((x) => matches.includes(x) || x.id === old)
      .map((x) => new Option((x.ai ? "AI · " : "") + t(x.en, x.lv), x.id)),
  );
  if (old) $("task").value = old;
  selected = old;
  for (const [id, en, la] of [
    ["lang", "Latviski", "English"],
    ["heading", "Review workspace", "Pārbaudes rīki"],
    [
      "note",
      "Fictional data only. Check every finding against the original.",
      "Tikai izdomāti dati. Pārbaudiet katru rezultātu oriģinālā.",
    ],
    ["pick", "Workflow", "Uzdevums"],
    ["run", "Review", "Pārbaudīt"],
    ["example", "Example", "Piemērs"],
    ["clear", "Clear", "Notīrīt"],
  ])
    $(id).textContent = t(en, la);
  $("hint").textContent = task()?.ai
    ? t(
        "Local AI · Suggested evidence only",
        "Vietējais MI · Iespējamie pierādījumi",
      )
    : task()?.format?.[Number(lv)] || "";
}
async function send(request) {
  reset();
  lock(true);
  $("status").textContent = t("Working…", "Apstrādā…");
  try {
    const response = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      redirect: "error",
    });
    if (!response.ok) throw response.status;
    const data = await response.json();
    $("status").textContent = "";
    if (data.tasks) {
      tasks = data.tasks;
      $("admin").hidden = !data.admin;
      $("review").hidden = !tasks.length;
      if (!tasks.length)
        $("status").textContent = t(
          "Open Administration to manage workflows.",
          "Atveriet pārvaldību, lai pārvaldītu uzdevumus.",
        );
      render();
      return;
    }
    items = data.items;
    $("status").textContent = t("Results", "Rezultāti") + " · " + items.length;
    if (data.coverage) {
      items.sort((a, b) => priority(a) - priority(b));
      $("status").textContent += t(
        " · Disagreements first. Section counts do not measure accuracy.",
        " · Vispirms nesakritības. Sadaļu skaits nenorāda precizitāti.",
      );
      $("status").textContent +=
        t(
          " Lines excluded by evidence rules: ",
          " Pēc atlases noteikumiem izlaistās rindas: ",
        ) +
        data.coverage.skippedLines +
        t(" · Filtered suggestions: ", " · Atfiltrētie ieteikumi: ") +
        data.coverage.rejectedMatches +
        t(
          ". Other wording may be missed. Read the full original.",
          ". Citi formulējumi var palikt nepamanīti. Izlasiet visu oriģinālu.",
        );
      if (data.coverage.capped)
        $("status").textContent += t(
          " Section limit reached.",
          " Sasniegts sadaļas limits.",
        );
    }
    for (const item of items) {
      const section = document.createElement("section");
      section.textContent = Object.entries(item)
        .map(([k, v]) => k + " · " + v)
        .join("\n");
      $("results").append(section);
    }
    $("csv").hidden = !columns.has(task().id);
  } catch (e) {
    $("status").textContent =
      {
        400: t("Check input format", "Pārbaudiet ievades formātu"),
        403: t("Access denied", "Piekļuve liegta"),
        422: t("Content blocked", "Saturs bloķēts"),
        429: t("Busy. Try later.", "Aizņemts. Mēģiniet vēlāk."),
      }[e] || t("Service unavailable", "Pakalpojums nav pieejams");
  } finally {
    lock(!tasks.length);
    $("lang").disabled = false;
  }
}
$("lang").onclick = () => {
  lv = !lv;
  reset();
  render();
};
$("filter").oninput = render;
$("task").onchange = () => {
  if (
    $("source").value.trim() &&
    !confirm(
      t(
        "Changing workflow clears the current input and results. Continue?",
        "Mainot uzdevumu, ievade un rezultāti tiks dzēsti. Turpināt?",
      ),
    )
  ) {
    $("task").value = selected;
    return;
  }
  $("filter").value = "";
  reset();
  $("source").value = "";
  render();
  lock(false);
};
$("source").oninput = () => {
  reset();
  if ($("source").value.includes("\u00ad"))
    $("source").value = $("source").value.replaceAll("\u00ad", "");
};
$("clear").onclick = () => {
  reset();
  $("source").value = "";
};
$("example").onclick = () => {
  if (
    $("source").value.trim() &&
    !confirm(
      t(
        "Replace the current input with an example?",
        "Aizstāt pašreizējo ievadi ar piemēru?",
      ),
    )
  )
    return;
  reset();
  $("source").value = task().sample;
};
$("run").onclick = () =>
  send({ action: "review", task: task().id, source: $("source").value });
$("csv").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([spreadsheet(task().id, items)], { type: "text/csv" }),
  );
  link.download = task().id + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
render();
send({ action: "list" });
