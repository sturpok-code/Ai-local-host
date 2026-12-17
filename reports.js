import { infraFormats } from "./infrastructure-catalog.mjs";
export const formats = {
  ...infraFormats,
  "legal.compare": [
    "Old version, then --- on its own line, then new version",
    "Vecā versija, atsevišķā rindā --- un jaunā versija",
  ],
  "legal.renewals": [
    "Contract | renewal date | notice days",
    "Līgums | pagarināšanas datums | dienas iepriekš",
  ],
  "finance.vat": [
    "Supplier | invoice ID | net EUR | VAT %",
    "Piegādātājs | rēķina Nr. | summa bez PVN EUR | PVN %",
  ],
  "finance.reconcile": [
    "Category | budget EUR | actual EUR",
    "Kategorija | budžets EUR | faktiskie izdevumi EUR",
  ],
  "project.schedule": ["Task | start | end", "Uzdevums | sākums | beigas"],
  "procurement.quotes": [
    "Supplier | unit EUR | quantity | shipping EUR",
    "Piegādātājs | vienības cena EUR | skaits | piegāde EUR",
  ],
  "it.assets": [
    "Asset ID | department | status",
    "Aktīva ID | nodaļa | statuss",
  ],
  "management.kpi": [
    "Department and KPI | target | actual",
    "Nodaļa un KPI | mērķis | faktiskā vērtība",
  ],
};
formats["procurement.contracts"] = formats["legal.renewals"];
