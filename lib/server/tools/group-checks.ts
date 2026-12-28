import type { Evidence } from "../calculator.ts";
import { groupMath } from "../group-math.ts";

// Closed-form checks for two common unit relationships. Require every
// row to have a unique role and refuse ambiguous, extra or missing units.
type Line = { value:number; text:string };
const normal = (s:string) => s.replace(/(x|ch|sh|ss|zz)es$/,"$1").replace(/([^s])s$/,"$1");
function one(lines:Line[], pattern:RegExp) {
  const found=lines.flatMap(line=>{
    const match=line.text.match(pattern);
    return match ? [{...line,words:match.slice(1).map(normal)}] : [];
  });
  return found.length===1 ? found[0] : undefined;
}

// Count containers, convert to items, subtract losses and form whole lots.
function lots(question:string, lines:Line[]) {
  if (!/\b(?:unused|leftover|remaining|left over|remainder)\b/i.test(question) ||
      !/\b(?:complete|whole|full|as many)\b/i.test(question)) return;
  const containers=one(lines,/^# ([a-z]+)$/);
  const loss=one(lines,/^# ([a-z]+) (?:damaged|lost|spoiled|rejected|discarded|broken)$/);
  const rates=lines.flatMap(line=>{
    const match=line.text.match(/^# (?:good |usable )?([a-z]+) per ([a-z]+)$/);
    return match ? [{n:line.value,item:normal(match[1]),unit:normal(match[2])}] : [];
  });
  if (!containers || !loss || rates.length!==2 || rates.some(r=>r.item!==loss.words[0])) return;
  const incoming=rates.find(r=>r.unit===containers.words[0]);
  const outgoing=rates.find(r=>r.unit!==containers.words[0]);
  if (!incoming || !outgoing || !incoming.n || !outgoing.n) return;
  const words=question.toLowerCase().match(/[a-z]+/g)?.map(normal) ?? [];
  if (!words.includes(outgoing.unit) || !words.includes(loss.words[0])) return;
  const available=containers.value*incoming.n-loss.value;
  if (!Number.isSafeInteger(available) || available<0) return;
  const count=Math.floor(available/outgoing.n);
  return {value:String(available%outgoing.n),
    method:containers.value+" × "+incoming.n+" − "+loss.value+" leaves "+available+
      " usable items. "+count+" whole lots use "+count*outgoing.n+" of them."};
}

// Compare a metered option with a fixed price and a named one-off fee.
// Option names come from the request and must also occur in the price rows.
function prices(question:string, lines:Line[]) {
  const choice=question.match(/\b(?:return|answer|output)\s+([a-z]+)\s+or\s+([a-z]+)\b/i);
  if (!choice || !/\b(?:cheaper|cheapest|least expensive|lower cost)\b/i.test(question)) return;
  const quantity=one(lines,/^# ([a-z]+)(?: planned| needed| requested)?$/);
  const rate=one(lines,/^([a-z]+) (?:fare|price|cost|rate)(?: is)? # per ([a-z]+)$/);
  const flat=one(lines,/^(?:day |daily |weekly |monthly |annual |flat )?([a-z]+) (?:costs|price is|cost is) #$/);
  const fee=one(lines,/^([a-z]+) (?:fee|charge)(?: is| of)? #$/);
  if (!quantity || !rate || !flat || !fee || rate.words[1]!==quantity.words[0]) return;
  const labels=choice.slice(1);
  const fixed=labels.find(l=>normal(l.toLowerCase())===flat.words[0]);
  const metered=labels.find(l=>normal(l.toLowerCase())===rate.words[0]);
  if (!fixed || !metered || fixed===metered) return;
  const bill=new RegExp("\\b"+fixed+" "+fee.words[0]+" (?:fee|charge)\\b","i");
  if (!bill.test(question) || /\b(?:exclude|excluding|waived|without|unless|discount|except|free|ignore)\b/i.test(question)) return;
  const total=quantity.value*rate.value, bundle=flat.value+fee.value;
  if (total===bundle || !Number.isSafeInteger(total) || !Number.isSafeInteger(bundle)) return;
  return {value:total<bundle ? metered : fixed, method:metered+" costs "+quantity.value+" × "+rate.value+
    " or "+total+". "+fixed+" costs "+flat.value+" + "+fee.value+" or "+bundle+"."};
}

export function checkGroup(question:string, findings:Evidence[]) {
  const math=groupMath(findings,question);
  if (!math || !findings.every(f=>math.inputs.filter(i=>i.source===f.id).length===1)) return;
  if (math.inputs.some(i=>i.value<0 || !Number.isSafeInteger(i.value))) return;
  const shapes:string[]=JSON.parse(math.shape);
  const lines=math.inputs.map(({value,symbol},i)=>({value,text:shapes[i].replace(symbol,"#").replace(/\.$/,"")}));
  if (lines.length!==4) return;
  const result=lots(question,lines) ?? prices(question,lines);
  return result && {...result,references:findings.map(f=>f.id)};
}
