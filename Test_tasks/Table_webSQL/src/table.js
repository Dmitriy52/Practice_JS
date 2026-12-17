import {
  createElement,
  Pencil,
  Trash2,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
} from "lucide";
import { columns, display } from "./receipts.js";
function button(label, icon) {
  const element = document.createElement("button");
  element.title = label;
  element.setAttribute("aria-label", label);
  element.append(createElement(icon));
  return element;
}
export function renderTable(rows, key, order, query) {
  const head = document.querySelector("thead tr");
  head.replaceChildren();
  for (const [field, title] of Object.entries(columns)) {
    const th = document.createElement("th");
    const active = field === key;
    if (active)
      th.setAttribute("aria-sort", order === 1 ? "ascending" : "descending");
    const sort = button(
      title,
      active ? (order === 1 ? ArrowUp : ArrowDown) : ArrowUpDown,
    );
    sort.prepend(title);
    sort.dataset.sort = field;
    th.append(sort);
    head.append(th);
  }
  head.append(document.createElement("th"));
  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.dataset.id = row.id;
    for (const field of Object.keys(columns)) {
      const td = tr.insertCell();
      const value = display(row, field);
      const label = document.createElement("span");
      label.textContent = value;
      if (query && value.toLowerCase().replace(/\s/g, "").includes(query))
        label.className = "match";
      td.append(label);
    }
    const edit = button("Изменить запись №" + row.id, Pencil);
    const remove = button("Удалить запись №" + row.id, Trash2);
    remove.dataset.remove = "";
    tr.insertCell().append(edit, remove);
    fragment.append(tr);
  }
  document.querySelector("tbody").replaceChildren(fragment);
}
