import { calculate, type Evidence } from "./calculator.ts";

// Variables are local to one Writer. No model-generated code is executed.
// Only simple, unambiguous numeric records are eligible for template reuse.
type Operand = { symbol: string; value: number; source: number };
export type GroupMath = { shape: string; inputs: Operand[]; scales: number[]; averaging?: boolean; mean?: { divisor:number; ids:number[] } };
const small = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const number = /(?<![\w.])-?\d+(?:\.\d+)?(?!\w)/g;
const variable = /\b[A-Z]\b/g;

export function groupMath(records: Evidence[], question: string): GroupMath | undefined {
  const inputs: Operand[] = [];
  const shapes: string[] = [];
  const bind = (value: number, source: number) => {
    const symbol = String.fromCharCode(65 + inputs.length);
    inputs.push({symbol,value,source});
    return symbol;
  };
  for (const {id,quote} of records) {
    const body = quote.trim().replace(/^(?:\[[\w-]+\]|[\w-]+:)\s*/, "");
    if (/\d,\d|\d[-–:/]\d|\b\d+(?:st|nd|rd|th)\b/i.test(body)) return;
    const before = inputs.length;
    // A leading written quantity is common in short records. Leave words in
    // phrases like "shift one" alone. Keep descriptions in the fingerprint.
    const shape = body.toLowerCase().replace(/^[a-z]+(?=\s)/, w =>
      small.includes(w) ? bind(small.indexOf(w),id) : w
    ).replace(number, n=>bind(Number(n),id));
    if (before===inputs.length || inputs.length>16) return;
    shapes.push(shape);
  }
  if (inputs.length<2 || inputs.some(x=>!Number.isFinite(x.value))) return;
  const units = question + " " + shapes.join(" ");
  const scales = [0,1];
  // Geometry, two-sided transfers and top-k means can introduce a
  // multiplier or divisor even when it is absent from the numeric cells.
  if (/\b(?:two|both|twice|double|half|each (?:end|side)|one side .{0,40}the other)\b/i.test(question)) scales.push(2);
  for (const [,count] of question.matchAll(/\b(?:best|top|lowest|highest)\s+(two|three|four|five|six|[2-6])\b/gi)) {
    const n=Number(count) || small.indexOf(count.toLowerCase());
    if (!scales.includes(n)) scales.push(n);
  }
  if (/\b(?:seconds?|minutes?|hours?)\b/i.test(units)) scales.push(60,3600);
  if (/\b(?:day|days|daily)\b/i.test(units) && /\bhours?\b/i.test(units)) scales.push(24);
  if (/percent|%|\b(?:cm|centimetres?|centimeters?|cents?)\b/i.test(units)) scales.push(100);
  if (/\b(?:km|kg|ml|kilometres?|kilometers?|kilograms?|millilitres?|milliliters?)\b/i.test(units)) scales.push(1000);
  // A mean has a derived divisor. Infer it only for a single, explicitly
  // indexed family of readings, with the complete set of cited sources.
  const families = new Map<string, Operand[]>();
  for (const shape of shapes) {
    for (const [,label,variable] of shape.matchAll(/(?:^|\.\s+)([a-z]+)\s+[a-z]\s+([A-Z])(?=\.|$)/g)) {
      const input = inputs.find(i=>i.symbol===variable)!;
      families.set(label,[...(families.get(label) ?? []),input]);
    }
  }
  const series = [...families.values()].filter(items=>items.length>=2);
  const group:GroupMath = {shape:JSON.stringify(shapes),inputs,scales};
  if (/\b(?:average|mean)\b/i.test(question)) group.averaging=true;
  if (series.length===1 && group.averaging) {
    const trim = /\b(?:drop|discard|remove)\b[^.]*\b(?:smallest|lowest)\b[^.]*\b(?:largest|highest)\b/i.test(question);
    const divisor=series[0].length-(trim?2:0);
    if (divisor>=2) group.mean={divisor,ids:series[0].map(i=>i.source)};
  }
  return group;
}

// Accept arithmetic over record symbols or legacy formulas with original
// quantities. Reject invented operands and convert percentages explicitly.
export function bindExpression(expr: string, group: GroupMath, ids: number[]) {
  const cited = group.inputs.filter(x=>ids.includes(x.source));
  const result = expr.replace(variable, symbol=>{
    const input = cited.find(x=>x.symbol===symbol);
    if (!input) throw Error("Unknown or uncited input");
    return input.value < 0 ? "("+input.value+")" : String(input.value);
  });
  return result;
}

// Strip parentheses only if they enclose the whole expression. For example
// (A+B)>=(C+D) must keep both arithmetic groups intact.
export function unwrap(text: string) {
  let expr = text.trim();
  while (expr.startsWith("(") && expr.endsWith(")")) {
    let depth = 0;
    for (let i=0;i<expr.length;i++) {
      if (expr[i]==="(") depth++;
      if (expr[i]===")") depth--;
      if (depth===0 && i<expr.length-1) return expr;
    }
    if (depth!==0) throw Error("Unclosed group");
    expr=expr.slice(1,-1).trim();
  }
  return expr;
}

function conditions(text:string):string[] {
  const expr=unwrap(text);
  let depth=0;
  for (let i=0;i<expr.length;i++) {
    if (expr[i]==="(") depth++;
    if (expr[i]===")") depth--;
    if (depth<0) throw Error("Unclosed group");
    if (depth===0 && expr.startsWith("&&",i))
      return [...conditions(expr.slice(0,i)),...conditions(expr.slice(i+2))];
  }
  if (depth) throw Error("Unclosed group");
  return [expr];
}

// Validate both sides of every comparison, even after a false condition.
export function decision(expr: string, group: GroupMath, ids: number[]) {
  if (expr.length>390) throw Error("Malformed decision");
  const match = unwrap(expr).match(/^([^?]+)\?\s*([a-z][\w-]{0,39})\s*:\s*([a-z][\w-]{0,39})$/i);
  if (!match || match[2]===match[3]) throw Error("Malformed decision");
  const comparisons = conditions(match[1]);
  if (comparisons.length>4) throw Error("Too many conditions");
  const checks = comparisons.map(comparison=>{
    const parts = comparison.match(/^([^<>=!]+)(<=|>=|==|<|>)([^<>=!]+)$/);
    if (!parts) throw Error("Malformed comparison");
    if (!/\b[A-Z]\b/.test(comparison)) throw Error("Missing input");
    const operand = (v:string) => {
      const result = bindExpression(unwrap(v),group,ids);
      if (!grounded(result,group,ids) && !group.scales.includes(Number(result))) throw Error("Unsupported operand");
      return calculate(result);
    };
    const a=operand(parts[1]), b=operand(parts[3]);
    switch (parts[2]) {
      case ">": return a>b;
      case "<": return a<b;
      case ">=": return a>=b;
      case "<=": return a<=b;
      default: return a===b;
    }
  });
  return checks.every(Boolean) ? match[2] : match[3];
}

export function withoutMeanDivisor(formula:string, group:GroupMath, ids:number[]) {
  // In a simple arithmetic mean the divisor is the number of addends.
  // Recognise it both before binding (A+B)/2 and afterwards (84+79)/2.
  if (group.averaging) {
    formula=formula.replace(/\(([^()]+)\)\s*\/\s*(\d+)(?![\d.])/g,(match,sum:string,n)=>{
      const terms=sum.split("+");
      if (terms.length!==Number(n) || !terms.every(t=>/^(?:[A-Z]|\d+(?:\.\d+)?)$/.test(t.trim()))) return match;
      return "("+sum+")/1";
    });
  }
  const mean=group.mean;
  if (!mean || !mean.ids.every(id=>ids.includes(id))) return formula;
  return formula.replace(/\/\s*(\d+)(?![\d.])/g,(match,n)=>Number(n)===mean.divisor?"/1":match);
}

export function grounded(formula:string, group:GroupMath, ids:number[]) {
  const quantities=group.inputs.filter(i=>ids.includes(i.source));
  const values = withoutMeanDivisor(formula,group,ids).match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (!values.length) return false;
  const supplied = (v:number)=>quantities.some(i=>Math.abs(i.value)===v);
  const percent = (v:number)=>group.scales.includes(100) && quantities.some(i=>i.value/100===v);
  return values.some(v=>supplied(v) || percent(v)) &&
    values.every(v=>supplied(v) || percent(v) || group.scales.includes(v));
}

// Rebuild a reusable expression from a successful branch only if every
// quantity can be traced unambiguously. Never transplant a value or prose.
export function template(formula:string, group:GroupMath, refs:number[]) {
  if (group.inputs.some(x=>x.value<0 || !refs.includes(x.source)) ||
      /members|duration|\$|[{}]/i.test(formula)) return;
  let ambiguous=false;
  const expr=formula.replace(/\d+(?:\.\d+)?/g, token=>{
    const value=Number(token);
    const matches=group.inputs.filter(x=>x.value===value);
    if (matches.length===1 && !group.scales.includes(value)) return matches[0].symbol;
    if (!matches.length && group.scales.includes(value)) return token;
    ambiguous=true;
    return token;
  });
  if (ambiguous || group.inputs.some(x=>!expr.match(variable)?.includes(x.symbol))) return;
  return expr;
}

export type Rule = { group: GroupMath; expr: string };

// Rules have to agree on every row, including the one being repaired.
// Expressions evaluate with each row's own numbers and original source IDs.
export function recover(rules: Rule[], target: GroupMath) {
  const peers = rules.filter(r=>r.group.shape===target.shape);
  if (!peers.length) return;
  try {
    const apply = (expr:string, group:GroupMath) =>
      bindExpression(expr,group,group.inputs.map(i=>i.source));
    for (const group of [target,...peers.map(p=>p.group)]) {
      const values = peers.map(p=>calculate(apply(p.expr,group)));
      if (new Set(values).size!==1) return;
    }
    const formula=apply(peers[0].expr,target);
    return {formula, result:calculate(formula), references:[...new Set(target.inputs.map(i=>i.source))]};
  } catch {
    return;
  }
}
