import { receipt } from "./receipts.js";
const original = [
  ["2026-12-16", "BMW", "Основной", "Двигатель", 1, 50000],
  ["2026-12-15", "Audi", "Запасной", "Свечи", 6, 3000],
  ["2026-12-14", "Lada", "Основной", "Катушка", 3, 1500],
  ["2026-12-13", "Audi", "Основной", "Масляный фильтр", 12, 10800],
  ["2026-12-12", "BMW", "Запасной", "Тормозные колодки", 4, 16400],
  ["2026-12-11", "Lada", "Запасной", "Ремень ГРМ", 8, 9600],
].map(([date, provider, warehouse, product, quantity, total]) =>
  receipt({ date, provider, warehouse, product, quantity, total }),
);

const suppliers = [
  "BMW",
  "Audi",
  "Lada",
  "Toyota",
  "Kia",
  "Renault",
  "Ford",
  "Hyundai",
  "Nissan",
];
const warehouses = ["Основной", "Запасной", "Северный", "Южный"];
const catalog = [
  ["Воздушный фильтр", 850],
  ["Амортизатор", 6250],
  ["Свечи", 500],
  ["Масляный фильтр", 900],
  ["Тормозные колодки", 4100],
  ["Ремень ГРМ", 1200],
  ["Аккумулятор", 9750],
  ["Салонный фильтр", 650],
  ["Катушка", 1500],
  ["Тормозной диск", 3800],
  ["Радиатор", 12400],
  ["Щётки стеклоочистителя", 1150],
  ["Водяной насос", 3450],
  ["Генератор", 15900],
  ["Термостат", 1750],
  ["Ступичный подшипник", 2850],
  ["Стартер", 11500],
];

export const examples = [
  ...original,
  ...Array.from({ length: 200 - original.length }, (_, i) => {
    const date = new Date(Date.UTC(2026, 11, 10 - i))
      .toISOString()
      .slice(0, 10);
    const [product, price] = catalog[i % catalog.length];
    const quantity = 1 + ((i * 13) % 31);
    return receipt({
      date,
      provider: suppliers[i % suppliers.length],
      warehouse: warehouses[i % warehouses.length],
      product,
      quantity,
      total: price * quantity,
    });
  }),
];

function signature({ date, provider, warehouse, product, quantity, total }) {
  return JSON.stringify([date, provider, warehouse, product, quantity, total]);
}
export function missingExamples(rows) {
  const existing = new Set(rows.map(signature));
  return examples.filter((row) => !existing.has(signature(row)));
}
