import { missingExamples } from "./demo.js";
import {
  createIcons,
  Boxes,
  Moon,
  Sun,
  Upload,
  Download,
  Printer,
  Plus,
  ClipboardList,
  Package,
  Wallet,
  Search,
  RotateCcw,
  PackageOpen,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide";
import { openStorage } from "./storage.js";
import {
  receipt,
  fields,
  selectRows,
  number,
  withPrice,
  calculateAmount,
} from "./receipts.js";
import { renderTable } from "./table.js";
import { encode, decode } from "./csv.js";
const $ = (selector) => document.querySelector(selector);
const filters = $("#filters"),
  editor = $("#editor"),
  dialog = $("dialog");
let db,
  rows = [],
  selected = [],
  page = 1,
  key = "date",
  order = -1,
  editing,
  timer;
function theme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").innerHTML = dark
    ? '<i data-lucide="sun"></i>'
    : '<i data-lucide="moon"></i>';
  createIcons({
    icons: {
      Boxes,
      Moon,
      Sun,
      Upload,
      Download,
      Printer,
      Plus,
      ClipboardList,
      Package,
      Wallet,
      Search,
      RotateCcw,
      PackageOpen,
      ChevronLeft,
      ChevronRight,
      Trash2,
    },
  });
}
theme(localStorage.theme === "dark");
$("#theme").onclick = () => {
  const dark = !document.documentElement.classList.contains("dark");
  theme(dark);
  localStorage.theme = dark ? "dark" : "light";
};
function notify(text) {
  clearTimeout(timer);
  const node = $("#notice");
  (dialog.open ? dialog : document.body).append(node);
  node.textContent = text;
  node.hidden = false;
  timer = setTimeout(() => (node.hidden = true), 4500);
}
function render(print = false) {
  const criteria = Object.fromEntries(new FormData(filters));
  selected = selectRows(rows, criteria, key, order);
  const count = selected.length,
    size = Number($("#size").value);
  const pages = Math.max(1, Math.ceil(count / size));
  page = Math.min(page, pages);
  const start = (page - 1) * size;
  renderTable(
    print ? selected : selected.slice(start, start + size),
    key,
    order,
    criteria.query.toLowerCase().replace(/\s/g, ""),
  );
  $("#count").textContent = number(count);
  $("#units").textContent =
    number(selected.reduce((sum, row) => sum + row.quantity, 0)) + " шт.";
  $("#sum").textContent =
    number(selected.reduce((sum, row) => sum + row.total, 0) / 100) + " ₽";
  $("#empty").hidden = count > 0;
  $("#empty h2").textContent = rows.length
    ? "Ничего не найдено"
    : "Поступлений пока нет";
  $("#empty p").textContent = rows.length
    ? "Измените запрос или сбросьте фильтры."
    : "Добавьте первое поступление или начните с примера.";
  $("#sample").textContent = rows.length
    ? "Сбросить фильтры"
    : "Загрузить 200 демозаписей";
  $("#range").textContent = count
    ? start + 1 + "–" + Math.min(start + size, count) + " из " + count
    : "0 записей";
  $("#page").textContent = page + " / " + pages;
  $("#prev").disabled = page === 1;
  $("#next").disabled = page === pages;
  $("#clear").hidden = !rows.length;
  $("#print").disabled = $("#export").disabled = !count;
}
async function refresh() {
  rows = (await db.all()).map(withPrice);
  const missing = missingExamples(rows);
  $("#moreDemo").hidden = !rows.length || !missing.length;
  $("#moreDemo").textContent = "Добавить демозаписи (+" + missing.length + ")";
  $("#moreDemo").onclick = () => addDemo(missing);
  for (const field of fields) {
    const select = filters.elements[field],
      previous = select.value;
    const options = [...new Set(rows.map((row) => row[field]))].sort((a, b) =>
      a.localeCompare(b, "ru"),
    );
    select.replaceChildren(
      select.options[0],
      ...options.map((value) => new Option(value, value)),
    );
    select.value = options.includes(previous) ? previous : "";
  }
  render();
}
let busy = false;
async function save(action, message, reset = false) {
  if (busy) return;
  busy = true;
  try {
    await action();
    dialog.close();
    if (reset) {
      filters.reset();
      page = 1;
    }
    await refresh();
    notify(message);
  } catch (error) {
    notify("Ошибка хранилища: " + error.message);
  } finally {
    busy = false;
  }
}
function edit(row) {
  editing = row?.id;
  editor.reset();
  $("#heading").textContent = row
    ? "Поступление №" + row.id
    : "Новое поступление";
  if (row) {
    for (const control of editor.querySelectorAll("input"))
      control.value = ["price", "total"].includes(control.name)
        ? row[control.name] / 100
        : row[control.name];
  } else {
    const now = new Date();
    editor.elements.date.value = new Date(now - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }
  dialog.showModal();
}
$("#add").onclick = () => edit();
editor.oninput = ({ target }) => {
  const { quantity, price, total } = editor.elements;
  if (![quantity, price, total].includes(target)) return;
  const fromTotal = target === total || (target === quantity && !price.value);
  const [source, destination] = fromTotal ? [total, price] : [price, total];
  destination.value = calculateAmount(
    quantity.valueAsNumber,
    source.valueAsNumber,
    fromTotal,
  );
};
$("#cancel").onclick = () => dialog.close();
editor.onsubmit = (event) => {
  event.preventDefault();
  try {
    const row = receipt(Object.fromEntries(new FormData(editor)));
    if (editing)
      save(() => db.update({ ...row, id: editing }), "Изменения сохранены");
    else save(() => db.add([row]), "Поступление добавлено", true);
  } catch (error) {
    notify(error.message);
  }
};
$("tbody").onclick = (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = Number(button.closest("tr").dataset.id);
  if (button.hasAttribute("data-remove")) {
    if (confirm("Удалить поступление №" + id + "?"))
      save(() => db.remove(id), "Поступление удалено");
  } else edit(rows.find((row) => row.id === id));
};
$("tbody").ondblclick = (event) => {
  const cell = event.target.closest("td");
  if (cell && !cell.matches(":last-child"))
    edit(rows.find((row) => row.id === Number(cell.parentElement.dataset.id)));
};
$("thead").onclick = (event) => {
  const field = event.target.closest("button")?.dataset.sort;
  if (!field) return;
  order = field === key ? -order : 1;
  key = field;
  render();
};
function firstPage() {
  page = 1;
  render();
}
filters.oninput = firstPage;
filters.onsubmit = (event) => event.preventDefault();
function resetFilters() {
  filters.reset();
  firstPage();
}
$("#resetFilters").onclick = resetFilters;
$("#size").onchange = firstPage;
$("#prev").onclick = () => {
  page--;
  render();
};
$("#next").onclick = () => {
  page++;
  render();
};
function addDemo(batch) {
  return save(
    () => db.add(batch),
    "Добавлено демозаписей: " + batch.length,
    true,
  );
}
$("#sample").onclick = () =>
  rows.length ? resetFilters() : addDemo(missingExamples(rows));
$("#clear").onclick = () => {
  if (
    confirm(
      "Удалить все поступления (" +
        rows.length +
        "), включая скрытые фильтрами? Отменить действие нельзя.",
    )
  )
    save(() => db.clear(), "База очищена", true);
};
$("#print").onclick = () => window.print();
window.onbeforeprint = () => render(true);
window.onafterprint = () => render();
$("#export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([encode(selected)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "receipts.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$("#import").onclick = () => $("#file").click();
$("#file").onchange = async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  event.target.value = "";
  try {
    const batch = decode(await file.text());
    if (
      confirm(
        "Добавить записей: " + batch.length + "? Дубликаты не исключаются.",
      )
    )
      await save(() => db.add(batch), "Импортировано: " + batch.length, true);
  } catch (error) {
    notify(error.message);
  }
};
$("main").inert = true;
try {
  db = await openStorage();
  await refresh();
  $("#status").textContent = "Локальное хранилище";
  $("#status").className = "ready";
  $("main").inert = false;
} catch (error) {
  $("#status").textContent = "Ошибка загрузки: " + error.message;
}
