/** Minimal RFC 4180 parser: quoted fields, doubled quotes, embedded commas and newlines. */
export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = input.replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      rows.push([...row, field]);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length > 0) rows.push([...row, field]);
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export const CSV_HEADERS = ["sku", "title", "description", "price", "stock", "category", "active"] as const;

export const CSV_TEMPLATE = [
  CSV_HEADERS.join(","),
  'TEA-250,Assam Tea 250g,"Strong, malty leaf tea",180,30,groceries,true',
  "PEN-10,Gel Pens (pack of 10),,120,50,stationery,true",
].join("\r\n");
