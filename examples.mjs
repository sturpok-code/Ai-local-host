// Fixed demonstrations only. Evaluation documents live separately.
const examples = {
  "legal.clauses": [
    "The agreement renews annually.",
    "renewal",
    "Piegādātājam jānodrošina apkope.",
    "obligation",
  ],
  "legal.privacy": [
    "Records are kept for 90 days.",
    "retention",
    "Klients piekrita datu apstrādei.",
    "consent",
  ],
  "finance.invoice": [
    "Supplier is Blue Finch Ltd.",
    "supplier",
    "Maksājuma termiņš ir 7. marts.",
    "due date",
  ],
  "finance.budget": [
    "Forecast expenditure is EUR 500.",
    "forecast",
    "Faktiskie izdevumi ir 450 EUR.",
    "actual",
  ],
  "project.status": [
    "The board decided to postpone the launch.",
    "decision",
    "Par testēšanu atbild Ieva.",
    "owner",
  ],
  "project.risks": [
    "We depend on the permit being issued.",
    "dependency",
    "Riska mazināšanai piesaistīsim otru piegādātāju.",
    "mitigation",
  ],
  "procurement.tender": [
    "Bids close on 3 June.",
    "deadline",
    "Pretendentam jāiesniedz divas atsauksmes.",
    "requirement",
  ],
  "it.tickets": [
    "Please install the approved editor.",
    "service request",
    "Lietotājs nevar piekļūt mapei.",
    "access",
  ],
  "it.knowledge": [
    "The display flickers.",
    "symptom",
    "Pēc remonta tests bija sekmīgs.",
    "verification",
  ],
  "management.summary": [
    "Reducing delays is our top priority.",
    "priority",
    "Vadība apstiprināja jauno grafiku.",
    "decision",
  ],
  "infra.documentation": [
    "The dashboard tracks storage usage.",
    "monitoring",
    "Par sistēmu atbild atbalsta nodaļa.",
    "owner",
  ],
  "infra.incident": [
    "Service was restored at noon.",
    "recovery",
    "Lietotne rādīja kļūdu.",
    "symptom",
  ],
  "infra.change": [
    "The change board approved the release.",
    "approval",
    "Pārbaudē salīdzinās atskaišu rezultātus.",
    "test",
  ],
};
export function demonstrations(task) {
  const [en, a, lv, b] = examples[task];
  return [
    {
      input: [
        { line: 1, text: en },
        { line: 2, text: "Document footer" },
      ],
      output: { items: [{ line: 1, label: a }] },
    },
    {
      input: [
        { line: 1, text: "Pielikums" },
        { line: 2, text: lv },
      ],
      output: { items: [{ line: 2, label: b }] },
    },
    { input: [{ line: 1, text: "Page 1 of 2" }], output: { items: [] } },
  ];
}
