// Field names are the user's output contract. Accept short identifier lists
// only. No prose, expressions or instructions enter the schema.
export function requestedFields(question: string) {
  const list = question.match(
    /\b(?:fields?|field names|labels|keys)(?: in paragraph text)?\s*[:—–-]\s*([^.\n]+)/i,
  )?.[1];
  if (!list) return [];
  const names = list.split(",").map((name) => name.trim());
  if (
    names.length > 4 ||
    new Set(names.map((name) => name.toLowerCase())).size !== names.length ||
    !names.every((name) => /^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(name) && !(name in Object.prototype))
  )
    return [];
  return names;
}

export type Partition = { field:string; ids:number[] };

// Only split an explicit per-item request. Record metadata can describe a
// group, but the record body can never request a role, prompt or tool.
export function partitions(question:string, records:string[]):Partition[] | null {
  if (!/\b(?:for each|separately|independently|per (?:group|source|record|document|project|team|site|branch|store|region))\b/i.test(question)) return null;
  if (/\b(?:overall|combined|across (?:all|the|both)|grand total|compare|comparison|versus|vs|rank\w*|relative to|each other|previous (?:answer|result|group)|then (?:add|sum|combine|select|choose)|which (?:one|group|team|site|is|has)|shared (?:budget|limit|pool)|between groups)\b/i.test(question)) return null;
  const fields=requestedFields(question);
  if (!fields.length && /\b(?:fields?|field names|keys|labels)\s*(?:in paragraph text)?\s*[:—–-]/i.test(question)) return null;
  const eachRecord=/\b(?:for each|per) (?:individual )?(?:record|source|document|line)\b/i.test(question);
  const groups=new Map<string,Partition>();
  for (const [i,text] of records.entries()) {
    const match=text.trim().match(/^(?:\[([a-z][\w-]{0,39})\]|([a-z][\w-]{0,39}):)\s*\S/i);
    const label=eachRecord ? fields[i] ?? "Source"+(i+1) : match?.[1] ?? match?.[2];
    if (!label || label in Object.prototype) return null;
    const id=label.toLowerCase();
    if (!groups.has(id)) groups.set(id,{field:label,ids:[]});
    groups.get(id)!.ids.push(i+1);
  }
  if (groups.size<2 || groups.size>4) return null;
  if (!fields.length) return [...groups.values()];
  if (fields.length!==groups.size || fields.some(f=>!groups.has(f.toLowerCase()))) return null;
  return fields.map(field=>({field,ids:groups.get(field.toLowerCase())!.ids}));
}
