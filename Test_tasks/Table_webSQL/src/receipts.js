export const columns = {
  id: "№",
  date: "Дата",
  provider: "Поставщик",
  warehouse: "Склад",
  product: "Товар",
  quantity: "Кол-во, шт.",
  price: "Цена за ед., ₽",
  total: "Сумма, ₽",
};
export const fields = ["provider", "warehouse", "product"];
export function withPrice(row) {
  return { ...row, price: Math.round(row.total / row.quantity) };
}
function cents(value) {
  const amount = String(value).replace(",", ".");
  const result = Math.round(Number(amount) * 100);
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(result))
    throw Error("Укажите цену и сумму с точностью до копеек");
  return result;
}
export function calculateAmount(quantity, value, fromTotal) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return "";
  const amount = Math.round(value * 100);
  const result = fromTotal ? Math.round(amount / quantity) : amount * quantity;
  return Number.isSafeInteger(result) ? (result / 100).toFixed(2) : "";
}
export function receipt(input) {
  const date = input.date
    ?.trim()
    .replace(/^(\d\d)\.(\d\d)\.(\d{4})$/, "$3-$2-$1");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    date < "1990-01-01" ||
    date > "2030-12-31" ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Укажите корректную дату за 1990–2030 годы");
  const row = { date };
  for (const key of fields) {
    const value = input[key]?.trim();
    if (!value || value.length > 120)
      throw Error(columns[key] + ": введите от 1 до 120 символов");
    row[key] = value;
  }
  const quantity = Number(input.quantity);
  if (
    !/^\d+$/.test(input.quantity) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1
  )
    throw Error("Количество должно быть целым и положительным");
  const result = withPrice({ ...row, quantity, total: cents(input.total) });
  if (input.price !== undefined && cents(input.price) !== result.price)
    throw Error("Цена не соответствует сумме и количеству");
  return result;
}
export const number = (value) => value.toLocaleString("ru-RU");
export function display(row, key) {
  if (key === "date") return row.date.split("-").reverse().join(".");
  if (key === "total" || key === "price") return number(row[key] / 100);
  if (key === "quantity") return number(row.quantity);
  return String(row[key]);
}
const collator = new Intl.Collator("ru", {
  numeric: true,
  sensitivity: "base",
});
export function selectRows(rows, filters, key, order) {
  const query = filters.query.trim().toLowerCase().replace(/\s/g, "");
  return rows
    .filter(
      (row) =>
        fields.every(
          (field) => !filters[field] || row[field] === filters[field],
        ) &&
        (!query ||
          Object.keys(columns).some((field) =>
            display(row, field)
              .toLowerCase()
              .replace(/\s/g, "")
              .includes(query),
          )),
    )
    .sort(
      (a, b) =>
        order *
        (typeof a[key] === "number"
          ? a[key] - b[key]
          : collator.compare(a[key], b[key])),
    );
}
