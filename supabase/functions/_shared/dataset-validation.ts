export type PriceRow = { date: string; material: string; price: number; predicted?: number; label?: string; unit?: string; market?: string; variety?: string; frequency?: string; kind?: string; source?: string; source_url?: string; source_reference?: string; source_id?: string };
export type Validation = { valid: boolean; errors: string[]; count: number };
export const MAX_DATASET_BYTES = 5 * 1024 * 1024;

export function parseCSV(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false, closed = false;
  const pushField = () => { row.push(value.trim()); value = ""; closed = false; };
  const pushRow = () => { pushField(); if (row.some(Boolean)) rows.push(row); row = []; };
  content = content.replace(/^\uFEFF/, "");
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (quoted) {
      if (ch === '"' && content[i + 1] === '"') { value += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else value += ch;
    } else if (ch === ',' ) pushField();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && content[i+1] === '\n') i++; pushRow(); }
    else if (ch === '"' && !value.trim() && !closed) { value = ""; quoted = true; }
    else if (closed && /\s/.test(ch)) continue;
    else if (closed || ch === '"') throw new Error("Invalid CSV quoting");
    else value += ch;
  }
  if (quoted) throw new Error("Unclosed quoted CSV field");
  if (row.length || value.length || closed) pushRow();
  return rows;
}
function isoDate(value: unknown): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10) === value;
}
function positiveNumber(value: string): boolean {
  return /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value)) && Number(value)>0;
}
export function parsePriceDataset(content: string): { rows: PriceRow[]; errors: string[] } {
  const rows: PriceRow[] = [], errors: string[] = [];
  let table: string[][];
  try { table = parseCSV(content); }
  catch (error) { return {rows,errors:[error instanceof Error ? error.message : "Invalid CSV"]}; }
  if (table.length < 2) return {rows,errors:["CSV requires a header and at least one data row"]};
  const headers=table[0].map(h=>h.toLowerCase());
  if (new Set(headers).size !== headers.length) return {rows,errors:["Duplicate CSV header"]};
  const di=headers.indexOf("date"), mi=headers.indexOf("material"), pi=headers.indexOf("price"), fi=headers.indexOf("predicted");
  if ([di,mi,pi].some(i=>i<0)) return {rows,errors:["Required headers: date, material, price"]};
  const seen = new Set<string>();
  const metadataKeys = ["label","unit","market","variety","frequency","kind","source","source_url","source_reference","source_id"] as const;
  const seriesMeta = new Map<string,string>();
  for (let i=1;i<table.length;i++) {
    const row=table[i];
    const date=row[di], material=row[mi]?.toLowerCase(), price=row[pi], predicted=fi<0?"":row[fi];
    const meta = Object.fromEntries(metadataKeys.map(key=>[key,row[headers.indexOf(key)]||""]).filter(([,value])=>value));
    const signature = JSON.stringify(["label","unit","market","variety","frequency","kind"].map(key=>meta[key]||""));
    let message="";
    if(row.length!==headers.length) message="Column count mismatch";
    else if(!isoDate(date)) message="Date must be a valid YYYY-MM-DD";
    else if(!material) message="Material is required";
    else if(!positiveNumber(price)) message="Price must be a finite positive number";
    else if(predicted && !positiveNumber(predicted)) message="Predicted price must be a finite positive number";
    else if(meta.frequency==="monthly" && !date.endsWith("-01")) message="Monthly observations require the first day as a month label";
    else if(meta.frequency && !["daily","weekly","monthly","irregular"].includes(meta.frequency)) message="Unsupported frequency";
    else if(seriesMeta.has(material) && seriesMeta.get(material)!==signature) message="Mixed series metadata; use separate material identifiers";
    else if(seen.has(date+"|"+material)) message="Duplicate material/date observation";
    if(message) { if(errors.length<20) errors.push("Row "+(i+1)+": "+message); continue; }
    seen.add(date+"|"+material);
    seriesMeta.set(material,signature);
    rows.push({date,material,price:Number(price),...meta,...(predicted?{predicted:Number(predicted)}:{})});
  }
  return {rows,errors};
}
export function validateDataset(content: unknown, type: unknown): Validation {
  if(typeof content!=="string" || new TextEncoder().encode(content).length>MAX_DATASET_BYTES) return {valid:false,errors:["Dataset must be text and no larger than 5 MiB"],count:0};
  if(type==="price") {
    const {rows,errors}=parsePriceDataset(content);
    return {valid:rows.length>0 && errors.length===0,errors,count:rows.length};
  }
  if(type!=="news") return {valid:false,errors:["Unsupported dataset type"],count:0};
  let parsed: unknown;
  try { parsed=JSON.parse(content); } catch {return {valid:false,errors:["Invalid JSON"],count:0};}
  if(!Array.isArray(parsed)||!parsed.length) return {valid:false,errors:["News JSON must be a nonempty array"],count:0};
  let count=0; const errors:string[]=[];
  for(const [i,item] of parsed.entries()) {
    const valid=item && typeof item==="object" && !Array.isArray(item) && ["id","title","summary"].every(k=>typeof item[k]==="string" && item[k].trim()) && isoDate(item.date);
    if(valid) count++; else if(errors.length<20) errors.push("Item "+(i+1)+": nonempty id, title, summary and YYYY-MM-DD date required");
  }
  return {valid:count===parsed.length,errors,count};
}
