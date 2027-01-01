import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import Papa from "papaparse";

// Run manually when updating the Chinese item snapshot. Weekly jobs need no extra fetch.
const url = "https://raw.githubusercontent.com/thewakingsands/ffxiv-datamining-cn/ae29be8b21a32329e3356709422427540bf7e364/Item.csv";
const bytes = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(url)).arrayBuffer());
if (createHash("sha256").update(bytes).digest("hex") !== "56506a0e1e553ce4ce1c87abd743e74a63b09c44adc32d8f7f8b109f4dd4a3d3")
  throw Error("Unexpected CN Item.csv");
const names = {};
Papa.parse(bytes.toString(), {
  delimiter: ",",
  step({ data: row }) {
    if (+row[0] > 0 && +row[18] > 0 && row[10]) names[row[0]] = row[10];
  },
});
writeFileSync("src/fashion-gear-cn.json", JSON.stringify(names, null, 2) + "\n");
