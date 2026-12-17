import Papa from "papaparse";
import { receipt, columns } from "./receipts.js";
const keys = Object.keys(columns).slice(1);
export function encode(rows) {
  return (
    "\uFEFF" +
    Papa.unparse(
      [
        keys.map((key) => columns[key]),
        ...rows.map((row) =>
          keys.map((key) =>
            key === "total" || key === "price"
              ? (row[key] / 100).toFixed(2).replace(".", ",")
              : row[key],
          ),
        ),
      ],
      { delimiter: ";", escapeFormulae: true },
    )
  );
}
export function decode(text) {
  const { data, errors } = Papa.parse(text, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ","],
  });
  const header = data.shift();
  const inputKeys =
    header?.length === 6 ? keys.filter((key) => key !== "price") : keys;
  if (
    errors.length ||
    !data.length ||
    header.length !== inputKeys.length ||
    inputKeys.some((key, i) => ![key, columns[key]].includes(header[i]))
  )
    throw Error("Проверьте заголовок и строки CSV по образцу экспорта");
  return data.map((cells, index) => {
    try {
      if (cells.length !== inputKeys.length)
        throw Error("Число полей не совпадает с заголовком");
      return receipt(
        Object.fromEntries(
          inputKeys.map((key, i) => [
            key,
            cells[i].replace(/^'(?=[=+@-])/, ""),
          ]),
        ),
      );
    } catch (error) {
      throw Error("Запись " + (index + 1) + ": " + error.message);
    }
  });
}
