import { readRows, report, readDocument } from "./office.js";
let recent = [],
  favourites = [],
  approved = false,
  feedback,
  busy = false;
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
  $("hits").replaceChildren();
  if (selected !== task()?.id) $("query").value = "";
  $("status").textContent = "";
  items = [];
  approved = false;
  if (task()) $("signoff").hidden = task().ai;
  $("notice").textContent = $("ticket").value = $("minutes").value = "";
  $("output").hidden = true;
  $("csv").hidden = true;
}
function lock(value) {
  busy = value;
  for (const el of document.querySelectorAll(
    "#guided input,#shortcuts button,#output button,#pin,#append",
  ))
    el.disabled = busy;
  for (const id of [
    "documentFile", "find", "query", "filter",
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
      .sort((a,b)=>t(a.en,a.lv).localeCompare(t(b.en,b.lv), lv ? "lv" : "en"))
      .map((x) => new Option(t(x.en, x.lv) + (x.ai ? t(" · AI"," · MI") : ""), x.id)),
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
  const single = tasks.length === 1;
  for (const id of ["task", "filter", "matches", "pick", "shortcuts", "pin", "units", "solo"])
    $(id).hidden = single;
  if (single) $("heading").textContent = t(tasks[0].en, tasks[0].lv);
  if (task()) workspace();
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
      const requested = new URLSearchParams(location.search).get("task");
      tasks = requested === null ? data.tasks : data.tasks.filter(x=>x.id===requested);
      if (requested !== null && !tasks.length) throw 403;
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
    feedback = data.feedback;
    $("record").hidden = $("minutes").hidden = $("timing").hidden = !feedback;
    $("output").hidden = !items.length;
    recent = [task().id, ...recent.filter((id) => id !== task().id)].slice(
      0,
      4,
    );
    shortcuts();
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
  $("fields").replaceChildren();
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
  $("fields").replaceChildren();
  render();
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
function shortcuts() {
  $("pin").textContent = favourites.includes(task().id)
    ? t("★ Unpin", "★ Atspraust")
    : t("☆ Favourite", "☆ Pievienot izlasei");
  $("shortcuts").replaceChildren();
  for (const id of new Set([...favourites, ...recent])) {
    const x = tasks.find((y) => y.id === id);
    if (!x) continue;
    const b = document.createElement("button");
    b.textContent = (favourites.includes(id) ? "★ " : "↺ ") + t(x.en, x.lv);
    b.disabled = busy;
    b.onclick = () => {
      if (selected === id) return;
      $("filter").value = "";
      render();
      $("task").value = id;
      $("task").onchange();
    };
    $("shortcuts").append(b);
  }
}
function labels() {
  return task()?.format?.[Number(lv)]?.split(" | ") ?? [];
}
function workspace() {
  const x = task();
  $("importBox").hidden = !x.ai;
  $("importLabel").textContent = t(
    "SharePoint, Teams or Outlook · Choose a local DOCX, VTT, TXT or MD file",
    "SharePoint, Teams vai Outlook · Izvēlieties lokālu DOCX, VTT, TXT vai MD failu",
  );
  $("library").hidden = !x.searchable;
  $("lookup").textContent = t("Search approved documents", "Meklēt apstiprinātajos dokumentos");
  $("question").textContent = x.ai
    ? t("Keywords · Local AI selects a passage", "Atslēgvārdi · Vietējais MI atlasa fragmentu")
    : t("Keywords · Exact word matches", "Atslēgvārdi · Precīza vārdu sakritība");
  $("find").textContent = t("Search", "Meklēt");
  $("units").textContent =
    t("My teams · ", "Manas nodaļas · ") +
    [...new Set(tasks.map((z) => z.role))].join(" · ");
  shortcuts();
  $("solo").href = "/?task=" + encodeURIComponent(x.id);
  $("solo").textContent = t("Open just this tool", "Atvērt tikai šo rīku");
  $("teams").textContent = t(
    "Share workflow in Teams ↗",
    "Kopīgot uzdevumu Teams ↗",
  );
  $("teams").href =
    "https://teams.microsoft.com/share?href=" +
    encodeURIComponent(location.origin + "/?task=" + encodeURIComponent(x.id));
  $("guided").hidden = labels().length < 2;
  $("guide").textContent = t(
    "Build a row or import a spreadsheet",
    "Pievienot rindu vai importēt tabulu",
  );
  $("append").textContent = t("Add row", "Pievienot rindu");
  $("sheet").textContent = t(
    "Drop or choose CSV / XLSX · One sheet, no header, dates as YYYY-MM-DD text",
    "Ievelciet vai izvēlieties CSV / XLSX · Viena lapa bez virsrakstiem, datumi kā GGGG-MM-DD teksts",
  );
  const values = Array.from(
    $("fields").querySelectorAll("input"),
    (i) => i.value,
  );
  $("fields").replaceChildren(
    ...labels().map((label, i) => {
      const l = document.createElement("label"),
        v = document.createElement("input");
      l.textContent = label;
      v.autocomplete = "off";
      v.value = values[i] || "";
      v.placeholder = x.sample?.split("\n")[0].split("|")[i]?.trim() || "";
      l.append(v);
      return l;
    }),
  );
  $("signoff").hidden = x.ai;
  $("submit").textContent = t("Get review code", "Saņemt pārbaudes kodu");
  $("explain").textContent = t(
    "Share the code and exact input separately with a second reviewer in your team. Valid for 30 minutes.",
    "Nododiet kodu un precīzu ievadi atsevišķi savas nodaļas pārbaudītājam. Derīgs 30 minūtes.",
  );
  $("ticket").placeholder = t("Review code", "Pārbaudes kods");
  $("approve").hidden = !x.approve;
  $("approve").textContent = t(
    "Approve matching result",
    "Apstiprināt atbilstošu rezultātu",
  );
  $("timing").textContent = t(
    "Minutes saved vs manual work (negative if slower)",
    "Ietaupītās minūtes (negatīvs skaitlis, ja lēnāk)",
  );
  $("record").textContent = t("Record estimate", "Saglabāt aplēsi");
}
$("pin").onclick = () => {
  const id = task().id;
  favourites = favourites.includes(id)
    ? favourites.filter((y) => y !== id)
    : [id, ...favourites];
  shortcuts();
};
$("append").onclick = () => {
  const fields = [...$("fields").querySelectorAll("input")];
  const values = fields.map((v) => v.value.trim());
  const source = [$("source").value, ...[values.join(" | ")]]
    .filter(Boolean)
    .join("\n");
  if (values.some((v) => !v || v.includes("|")) || source.length > 40000) {
    $("status").textContent = t(
      "Check all fields and length",
      "Pārbaudiet laukus un garumu",
    );
    return;
  }
  $("source").value = source;
  $("source").oninput();
  fields.forEach((v) => (v.value = ""));
};
async function ingest(files) {
  if (busy || $("guided").hidden) return;
  lock(true);
  try {
    if (files.length !== 1) throw Error();
    const next = await readRows(files[0], labels().length);
    if (
      $("source").value &&
      !confirm(t("Replace the current input?", "Aizstāt pašreizējo ievadi?"))
    )
      return;
    $("source").value = next;
    $("source").oninput();
    $("status").textContent = t(
      "Check every row before review.",
      "Pirms pārbaudes pārskatiet visas rindas.",
    );
  } catch {
    $("status").textContent = t(
      "Check columns, size, formulas and file format.",
      "Pārbaudiet kolonnas, izmēru, formulas un faila formātu.",
    );
  } finally {
    $("upload").value = "";
    lock(false);
  }
}
$("upload").onchange = (e) => ingest(e.target.files);
$("drop").ondragover = (e) => e.preventDefault();
$("drop").ondrop = (e) => {
  e.preventDefault();
  ingest(e.dataTransfer.files);
};
for (const kind of ["docx", "xlsx"])
  $(kind).onclick = () => {
    const a = document.createElement("a");
    a.download = task().id + "." + kind;
    a.href = URL.createObjectURL(
      report(
        kind,
        t(task().en, task().lv) +
          " · " +
          (approved
            ? t("Approved", "Apstiprināts")
            : t(
                "Draft · verify against original",
                "Melnraksts · salīdziniet ar oriģinālu",
              )),
        items,
      ),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
$("print").onclick = () => window.print();
for (const action of ["approve", "submit", "record"])
  $(action).onclick = async () => {
    if (busy) return;
    if (
      action === "record" &&
      (!$("minutes").value || !$("minutes").checkValidity())
    )
      return $("minutes").reportValidity();
    const request =
      action === "record"
        ? { action, feedback, minutes: Number($("minutes").value) }
        : {
            action,
            task: task().id,
            source: $("source").value,
            code: $("ticket").value,
          };
    lock(true);
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        redirect: "error",
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (action === "record") {
        $("minutes").hidden = $("timing").hidden = $("record").hidden = true;
        $("notice").textContent = t("Estimate recorded", "Aplēse saglabāta");
      } else if (action === "submit") {
        $("ticket").value = data.code;
        $("ticket").select();
        $("notice").textContent = t("Code ready", "Kods gatavs");
      } else if (data.approved) {
        approved = true;
        $("notice").textContent = t(
          "Approved by second reviewer",
          "Otrs pārbaudītājs apstiprināja",
        );
        $("signoff").hidden = true;
      }
    } catch {
      $("notice").textContent = t(
        "Request failed. Check access, input and expiry.",
        "Neizdevās. Pārbaudiet piekļuvi, ievadi un termiņu.",
      );
    } finally {
      lock(false);
    }
  };

$("query").oninput = () => $("hits").replaceChildren();
$("query").onkeydown = event => {
  if (event.key === "Enter") $("find").click();
};
$("find").onclick = async () => {
  if (busy || !task()?.searchable) return;
  const query = $("query").value.replaceAll("\u00ad", "").trim();
  const out = $("hits");
  out.textContent = t("Searching…", "Meklē…");
  lock(true);
  try {
    const response = await fetch("/api", {
      method: "POST", redirect: "error", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({action:"search",task:task().id,query}),
    });
    if (!response.ok) throw response.status;
    const {hits} = await response.json();
    out.textContent = hits.length
      ? t("Check each excerpt against the original.", "Salīdziniet fragmentus ar oriģinālu.")
      : t("No matching passage. Try other keywords.", "Nav atbilstību. Izmēģiniet citus vārdus.");
    for (const hit of hits) {
      const row = document.createElement("section");
      const cite = document.createElement("strong");
      cite.textContent = hit.title + t(" · line ", " · rinda ") + hit.line + " · " + hit.hash.slice(0,12);
      row.append(cite, document.createElement("br"), hit.excerpt);
      out.append(row);
    }
  } catch (e) {
    out.textContent = ({
      400:t("Enter a keyword", "Ievadiet atslēgvārdu"),
      403:t("Access denied", "Piekļuve liegta"),
      422:t("Content blocked", "Saturs bloķēts"),
      429:t("Busy. Try later.", "Aizņemts. Mēģiniet vēlāk."),
    })[e] || t("Collection or service unavailable", "Kolekcija vai pakalpojums nav pieejams");
  } finally { lock(false); }
};

$("documentFile").onchange = async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (busy || !file || !task()?.ai) return;
  lock(true);
  try {
    const text = await readDocument(file);
    if ($("source").value && !confirm(t("Replace current text?", "Aizstāt pašreizējo tekstu?"))) return;
    $("source").value = text;
    $("source").oninput();
    $("status").textContent = t(
      "Preview only. Check for omissions, sensitive data and permissions before review. Word imports body text only.",
      "Priekšskatījums. Pārbaudiet izlaisto tekstu, sensitīvos datus un atļaujas. Word importē tikai pamattekstu.",
    );
  } catch {
    $("status").textContent = t("Cannot import this file. Check its format and size.", "Failu nevar importēt. Pārbaudiet formātu un izmēru.");
  } finally { lock(false); }
};
