import { examples as demo, missingExamples } from "../src/demo.js";
import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { receipt, selectRows, calculateAmount } from "../src/receipts.js";
import { encode, decode } from "../src/csv.js";
import { openStorage } from "../src/storage.js";
const examples = demo.slice(0, 6);
const input = { ...examples[0], price: "123,45", total: "123,45" };
it("пересчитывает цену и сумму в копейках", () => {
  expect(calculateAmount(3, 10.15, false)).toBe("30.45");
  expect(calculateAmount(3, 100, true)).toBe("33.33");
  expect(() => receipt({ ...input, price: "5" })).toThrow();
});
it("сохраняет сумму старого CSV при округлении цены", () => {
  const rows = decode(
    "date;provider;warehouse;product;quantity;total\n2026-01-01;BMW;Склад;Товар;3;100",
  );
  expect(rows[0]).toMatchObject({ price: 3333, total: 10000 });
  expect(decode(encode(rows))).toEqual(rows);
});
it("сохраняет копейки и нормализует дату", () => {
  expect(receipt({ ...input, date: "29.02.2024" })).toMatchObject({
    total: 12345,
    date: "2024-02-29",
  });
});
it.each([
  { quantity: 0 },
  { quantity: -1 },
  { quantity: 1.2 },
  { date: "2023-02-29" },
  { total: "1.234" },
  { total: "-1" },
  { warehouse: "  " },
])("отклоняет %o", (change) => {
  expect(() => receipt({ ...input, ...change })).toThrow();
});
it("комбинирует поиск с фильтрами и сортирует числа", () => {
  const rows = selectRows(
    examples,
    { query: "aUdI", warehouse: "Запасной" },
    "quantity",
    1,
  );
  expect(rows).toEqual([examples[1]]);
  expect(
    selectRows(examples, { query: "" }, "quantity", 1).map(
      (row) => row.quantity,
    ),
  ).toEqual([1, 3, 4, 6, 8, 12]);
});
it("CSV сохраняет кавычки, разделители и копейки", () => {
  const rows = [receipt({ ...input, provider: 'ООО "А;Б"', product: "=1+2" })];
  expect(decode(encode(rows))).toEqual(rows);
});
it("отклоняет весь CSV с ошибкой в конце", () => {
  expect(() => decode(encode(examples) + "\r\nневерно")).toThrow();
});
it("хранит изменения после открытия и допускает добавление после очистки", async () => {
  const db = await openStorage("crud");
  await db.add(examples);
  const [first, second] = await db.all();
  await db.update({ ...first, provider: "O'Neil" });
  await db.remove(second.id);
  db.close();
  const reopened = await openStorage("crud");
  const rows = await reopened.all();
  expect(rows).toHaveLength(5);
  expect(rows[0].provider).toBe("O'Neil");
  await reopened.clear();
  expect(await reopened.all()).toEqual([]);
  await reopened.add([first]);
  expect(await reopened.all()).toEqual([first]);
  reopened.close();
});
it("откатывает пакет при конфликте ключей", async () => {
  const db = await openStorage("atomic");
  const row = { ...examples[0], id: 1 };
  await expect(db.add([row, row])).rejects.toBeTruthy();
  expect(await db.all()).toEqual([]);
  db.close();
});
it("дополняет первые шесть записей до 200 без повторов", () => {
  expect(demo).toHaveLength(200);
  expect(new Set(demo.map((row) => row.date)).size).toBe(200);
  expect(
    missingExamples(examples.map((row, id) => ({ ...row, id }))),
  ).toHaveLength(194);
  expect(missingExamples(demo)).toEqual([]);
  expect(decode(encode(demo))).toEqual(demo);
});
