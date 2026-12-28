// Fictional holdout prepared for the 29 Dec comparison. The grader and these
// builders are never imported by the agents. Only question + records are sent.
import {challenge} from "./challenges.ts";

type Inputs = [number,number,number,number,number,number,number,number];
const {floor,ceil,min,max}=Math;
const verdict=(pass:boolean)=>pass?"YES":"NO";

function problem(id:string, label:string, task:string, names:string, columns:string,
  rows:Inputs[], solve:(...x:Inputs)=>string|number) {
  const fields=names.split(" ");
  const terms=columns.split("|");
  if (fields.length!==rows.length || terms.length!==8) throw Error(id);
  // Eight quantities per group. Interleave 2×8, 3×5 or 4×4 records.
  const widths=rows.length===2?[1,1,1,1,1,1,1,1]:rows.length===3?[2,1,2,1,2]:[2,2,2,2];
  let start=0;
  const records=widths.flatMap(width=>{
    const offset=start;
    start+=width;
    return rows.map((values,i)=>"["+fields[i]+"] "+terms.slice(offset,start)
      .map((term,k)=>term+" "+values[offset+k]+".").join(" "));
  });
  const prompt="For each group independently, "+task+
    " Cite all of that group's records in its result, including limits and exceptions even if inactive.";
  return challenge("deep-"+id,label,prompt,records,rows.map((row,i)=>
    [fields[i],String(solve(...row)),widths.map((_,k)=>1+i+k*rows.length)]));
}

const two=[
  problem("dailies","Render dailies","give minutes to deliver. Remove approved frames, add retakes, render the rest in whole simultaneous waves on working nodes. Include setup and export once.",
    "Canyon Mosaic","Frames|Approved|Retakes|Nodes|Offline nodes|Minutes per wave|Setup minutes|Export minutes",
    [[438,79,33,17,3,9,24,31],[517,108,56,25,4,7,13,42]],
    (a,b,c,d,e,f,g,h)=>ceil((a-b+c)/(d-e))*f+g+h),
  problem("freelance","Milestone settlement","find the balance due. Remove rejected hours from the regular block, add weekend work at its own rate, apply the percentage rebate to labour only, round labour down to whole credits, add travel and deduct the advance.",
    "Mica Vale","Regular hours|Rejected hours|Regular rate|Weekend hours|Weekend rate|Rebate percent|Travel|Advance",
    [[64,7,53,13,79,12,147,680],[81,14,61,16,96,17,85,930]],
    (a,b,c,d,e,f,g,h)=>floor(((a-b)*c+d*e)*(100-f)/100)+g-h),
  problem("storage","Archive migration","give the extra whole storage packs needed. Deduplicate the full images before counting their size. Add all incremental copies and reserve, subtract free space and use only the usable capacity of each pack.",
    "Pulsar Zenith","Full images|Duplicate full images|GB per full image|Incremental copies|GB per incremental|Reserve GB|Free GB|Usable GB per pack",
    [[93,21,46,17,8,170,560,224],[156,31,29,44,5,252,637,368]],
    (a,b,c,d,e,f,g,h)=>ceil(max(0,(a-b)*c+d*e+f-g)/h)),
  problem("shifts","Studio coverage","return YES if usable person-minutes meet the workload, otherwise NO. Absent staff do no work. Each attendee loses a break and training time. The external crew provides a single block of help.",
    "Myrtle Ivory","Staff|Absent|Shift minutes|Break minutes|Training minutes|External person-minutes|Tasks|Minutes per task",
    [[15,3,450,35,25,60,158,30],[17,4,420,40,23,46,188,25]],
    (a,b,c,d,e,f,g,h)=>verdict((a-b)*(c-d-e)+f>=g*h)),
  problem("concession","Festival concession","give vendor profit. Subtract cancelled orders. Round the percentage venue share up on ticketed sales revenue before applying its cap. Merchandise revenue is exempt. Deduct production cost per fulfilled order and fixed rent.",
    "Plaza River","Orders|Cancelled|Sale price|Venue percent|Venue cap|Merchandise revenue|Unit production cost|Rent",
    [[431,38,22,16,1040,810,9,425],[289,24,31,9,950,740,13,369]],
    (a,b,c,d,e,f,g,h)=>(a-b)*(c-g)-min(e,ceil((a-b)*c*d/100))+f-h),
  problem("spares","Machine spares","find complete production runs supported by both parts. Deduct quarantined units, respect the reserve of bolts and add the released motors. Return the smaller whole-run capacity.",
    "Forge Kiln","Bolts|Bolts quarantined|Bolt reserve|Bolts per run|Motors|Motors quarantined|Motors released from separate storage|Motors per run",
    [[873,54,96,23,244,41,9,8],[954,68,99,31,224,14,35,7]],
    (a,b,c,d,e,f,g,h)=>min(floor((a-b-c)/d),floor((e-f+g)/h))),
  problem("stream","Stream delivery","return YES only if the monthly data budget and peak concurrent slot constraint both hold. Cached plays consume no data. Reserved data is unavailable. Existing and additional slots both count. Otherwise return NO.",
    "Harbor Valley","Plays|Cached plays|MB per play|Data budget MB|Reserved MB|Existing slots|Additional slots|Slot limit",
    [[520,130,32,14000,900,240,17,260],[731,249,25,12750,700,186,45,230]],
    (a,b,c,d,e,f,g,h)=>verdict((a-b)*c<=d-e&&f+g<=h)),
  problem("tariff","Machine tariff","give the charge in credits. Combine metered runs, remove all downtime once, then apply the free minutes. Bill the first tier at its regular minute rate and the excess at the peak minute rate. Include connection once.",
    "Juniper Opal","Run A minutes|Run B minutes|Downtime minutes|Free minutes|First tier minutes|Regular rate|Peak rate|Connection",
    [[184,263,32,24,315,7,13,42],[195,124,46,23,276,6,11,56]],
    (a,b,c,d,e,f,g,h)=>min(e,a+b-c-d)*f+max(0,a+b-c-d-e)*g+h),
  problem("train","Connecting service","return YES if the next service can be caught with the required buffer, otherwise NO. Calculate arrival from departure and travel duration, add delay, subtract recovered minutes, then allow for walking and screening. All times are minutes from midnight on the same day.",
    "Signal Pebble","Departure|Travel duration|Delay|Recovered minutes|Walk|Screening|Buffer|Next departure",
    [[584,95,23,6,12,14,5,725],[715,48,19,8,17,9,12,812]],
    (a,b,c,d,e,f,g,h)=>verdict(a+b+c-d+e+f+g<=h)),
  problem("grant","Matching grant","give funds still payable. Remove ineligible costs from both budgets, apply the match percent, round down, cap the award, count the advance as already paid and add back the part of that advance repaid.",
    "Velvet Prism","Equipment|Ineligible equipment|Services|Ineligible services|Match percent|Award cap|Advance|Advance repaid",
    [[4810,365,2704,163,58,3650,980,130],[3785,495,3184,310,47,3050,740,85]],
    (a,b,c,d,e,f,g,h)=>min(floor((a-b+c-d)*e/100),f)-g+h),
  problem("filling","Bottle allocation","give full crates for sale. Combine the two vats in litres, subtract the spill and lab sample in mL, fill whole bottles, remove broken bottles and keep the display allocation out of crates.",
    "Vista Cedar","Vat A litres|Vat B litres|Spill mL|Lab sample mL|Bottle mL|Broken bottles|Display bottles|Bottles per crate",
    [[168,92,475,190,330,21,14,24],[117,146,680,235,425,11,25,18]],
    (a,b,c,d,e,f,g,h)=>floor((floor(((a+b)*1000-c-d)/e)-f-g)/h)),
  problem("exhibits","Exhibition gates","return YES only when both gallery rooms meet their revised minimum headcounts. Apply cancellations, move confirmed people from front to back, and send all walk-ins to the front. Otherwise return NO.",
    "Bronze Slate","Front confirmed|Back confirmed|Front cancellations|Back cancellations|Transfer count|Walk-ins|Front minimum|Back minimum",
    [[126,95,16,7,12,9,107,100],[148,77,18,9,15,23,132,87]],
    (a,b,c,d,e,f,g,h)=>verdict(a-c-e+f>=g&&b-d+e>=h)),
];

const three=[
  problem("retention","Renewal thresholds","return YES if the renewal rate among eligible members reaches the target percent AND the number renewed reaches the minimum, otherwise NO. Exempt members leave the denominator. Remove duplicate and reversed renewals and include reinstatements.",
    "Bluff Lawn Quay","Members|Exempt|Logged renewals|Duplicates|Reversals|Reinstated|Target percent|Minimum renewed",
    [[534,34,433,17,12,6,82,407],[721,21,590,28,14,5,80,545],[418,18,361,9,15,3,84,345]],
    (a,b,c,d,e,f,g,h)=>verdict(100*(c-d-e+f)>=(a-b)*g&&c-d-e+f>=h)),
  problem("relay","Cold storage relay","give the number of additional vans needed. Exclude rejected cartons, keep all accepted new cartons, and remove the cartons sent earlier. Apply the per-van reserve after calculating the weight capacity in whole cartons. Count booked vans toward the requirement.",
    "Shore Meadow Lane","Cartons in stock|Rejected|New accepted|Sent earlier|Payload kg|Kg per carton|Reserved carton spaces per van|Booked vans",
    [[965,53,106,131,725,17,5,14],[852,76,175,82,850,22,3,17],[1185,57,120,178,950,26,4,19]],
    (a,b,c,d,e,f,g,h)=>max(0,ceil((a-b+c-d)/(floor(e/f)-g))-h)),
  problem("fund","Campaign distribution","give proceeds per partner in whole credits. Calculate the percentage platform fee on gross pledges less refunds. Round that fee up, deduct it and the flat fee, add both sponsors and subtract the reserve before equal division. Round shares down.",
    "North South West","Pledges|Refunds|Platform percent|Flat fee|Sponsor A|Sponsor B|Reserve|Partners",
    [[8813,573,9,145,920,325,700,13],[7695,488,12,180,1140,425,935,11],[6327,369,7,139,770,244,638,8]],
    (a,b,c,d,e,f,g,h)=>floor((a-b-ceil((a-b)*c/100)-d+e+f-g)/h)),
  problem("grades","Weighted jury","give the final integer score. Drop exactly one smallest and one largest mark, average the remaining marks, then apply the bonus and penalty. Round down once and apply the ceiling.",
    "Chase Echo Peak","Judge A|Judge B|Judge C|Judge D|Judge E|Bonus|Penalty|Ceiling",
    [[71,88,75,84,90,14,8,85],[87,64,77,64,91,12,9,82],[91,97,96,83,90,16,7,95]],
    (a,b,c,d,e,f,g,h)=>min(h,floor([a,b,c,d,e].sort((u,v)=>u-v).slice(1,4).reduce((n,x)=>n+x,0)/3+f-g))),
  problem("credits","Compute credits","give the unpaid charge. Failed jobs are unbillable. Apply the included hours once to the remaining jobs' summed runtime in minutes. Round excess up to blocks, charge each block, add storage and deduct the coupon with a zero floor.",
    "Kestrel Heron Rook","Jobs|Failed jobs|Minutes per job|Included hours|Block minutes|Price per block|Storage|Coupon",
    [[156,27,17,28,35,46,39,170],[122,13,26,34,45,28,147,211],[113,18,19,27,50,75,56,410]],
    (a,b,c,d,e,f,g,h)=>max(0,ceil(max(0,(a-b)*c-d*60)/e)*f+g-h)),
  problem("hold","Fulfilment hold","return YES if confirmed units can all ship now AND the remaining usable inventory meets the safety floor. Exclude quarantined and damaged units and count incoming units only after subtracting losses in transit. Cancelled units reduce demand. Otherwise return NO.",
    "Agate Pearl Onyx","On hand|Quarantined|Damaged outside quarantine|Incoming|Transit losses|Confirmed|Cancelled|Safety floor",
    [[383,26,14,127,12,445,9,22],[451,37,21,84,17,502,29,15],[270,19,22,96,8,310,17,24]],
    (a,b,c,d,e,f,g,h)=>verdict(a-b-c+d-e>=f-g+h)),
  problem("reels","Reel delivery","give the complete seconds of footage. Deduct the handles on every clip and the overlap at each join between adjacent clips. Add opening and end cards and remove corrupted frames. Convert once and round down.",
    "Flint Rose Moss","Clips|Frames per clip|Total handle frames per clip|Overlap frames per join|Opening frames|End frames|Corrupted frames|Frames per second",
    [[27,217,8,13,94,117,51,24],[38,143,6,11,123,92,37,25],[31,185,9,17,81,134,49,30]],
    (a,b,c,d,e,f,g,h)=>floor((a*(b-c)-(a-1)*d+e+f-g)/h)),
  problem("airtime","Advertising airtime","return YES if all paid adverts and the mandatory break after each advert except the last fit in the available broadcast time. Deduct the opener and news from the window. Cancelled adverts do not air. Otherwise return NO.",
    "Pulse Dune Wave","Window minutes|Opener seconds|News seconds|Booked adverts|Cancelled adverts|Seconds per advert|Break seconds|Extra paid adverts",
    [[35,124,321,42,6,34,8,3],[32,90,243,36,4,37,9,5],[40,221,359,51,5,29,7,4]],
    (a,b,c,d,e,f,g,h)=>verdict((d-e+h)*f+(d-e+h-1)*g<=a*60-b-c)),
  problem("preorder","Preorder ledgers","give unfulfilled orders. Remove duplicates and buyer cancellations. Only quality-approved units in the two batches are available. Subtract reservations before applying the units per order. Never report a negative backlog.",
    "Juno Ceres Vesta","Orders|Duplicates|Cancellations outside duplicates|Batch A units|Batch B units|Rejected units|Units reserved|Units per order",
    [[339,18,26,700,827,116,48,5],[475,22,45,975,666,94,88,4],[286,32,15,431,569,39,73,3]],
    (a,b,c,d,e,f,g,h)=>max(0,a-b-c-floor((d+e-f-g)/h))),
  problem("triage","Ticket SLA","give late tickets as a whole percentage of valid tickets, rounded up. The two late queues overlap. Remove duplicates within their union and exclude approved extensions. The denominator excludes invalid and trial tickets. Invalid and trial sets are disjoint and absent from the late queues.",
    "Aspen Cypress Maple","Tickets|Invalid|Trial|Late queue A|Late queue B|Overlap|Further duplicate late entries|Approved extensions",
    [[1240,68,92,135,104,33,15,12],[980,78,54,94,63,18,11,5],[1515,92,107,163,132,55,21,17]],
    (a,b,c,d,e,f,g,h)=>ceil(100*(d+e-f-g-h)/(a-b-c))),
  problem("offset","Carbon target","return YES only if net emissions are at most the allowed fraction of baseline. Add both sites' gross emissions and deduct verified offsets after applying the offset cap. Remove disputed credits once from the sum of the two pools before capping it. Otherwise return NO.",
    "Jet Reef Tide","Site A gross|Site B gross|Offset pool A|Offset pool B|Disputed credits in total|Offset cap|Baseline|Allowed percent",
    [[452,237,91,83,14,140,760,73],[399,274,76,51,24,132,720,78],[584,339,168,91,22,164,990,77]],
    (a,b,c,d,e,f,g,h)=>verdict(100*(a+b-min(c+d-e,f))<=g*h)),
  problem("batch","Batch ingestion","give minutes to finish. Discard duplicate files, process batches in series, and round the last partial batch up to a whole batch. Each batch incurs parsing and indexing. Add setup once and a checkpoint after every full interval of batches, including a boundary at the end.",
    "Cloud Frost Mist","Files|Duplicates|Files per batch|Parse minutes|Index minutes|Setup minutes|Checkpoint interval in batches|Minutes per checkpoint",
    [[773,53,46,7,3,21,4,9],[981,108,52,8,4,15,6,13],[1247,113,77,5,7,24,3,11]],
    (a,b,c,d,e,f,g,h)=>{const n=ceil((a-b)/c);return n*(d+e)+f+floor(n/g)*h}),
];

const four=[
  problem("print","Label roll purchasing","give the minimum rolls to buy. Remove cancelled units and add replacement units. Each needs the stated labels plus one spare label. Use existing loose labels first. Each roll loses some labels to setup. Leave the emergency stock untouched.",
    "Helix Strand Coil Spool","Units|Cancelled|Replacements|Labels per unit before spare|Loose labels|Emergency labels included in loose stock|Labels per roll|Setup loss per roll",
    [[428,37,14,4,345,55,270,26],[587,19,26,5,731,82,348,24],[696,54,35,3,527,73,288,17],[359,28,16,6,419,87,355,28]],
    (a,b,c,d,e,f,g,h)=>ceil(((a-b+c)*(d+1)-e+f)/(g-h))),
  problem("supply","Reservoir endurance","give whole days the reservoir can support normal demand. Begin with measured stock, remove contamination and reserve, add the one-time delivery, then divide by daily net depletion after regular inflow and recycling.",
    "Alder Hazel Beech Spruce","Stock|Contamination|Reserve|Delivery|Daily demand|Daily leakage|Daily inflow|Daily recycling",
    [[4550,170,592,483,638,82,152,127],[5812,315,695,351,750,69,107,144],[3915,224,514,692,580,43,194,73],[6328,410,767,854,771,62,205,133]],
    (a,b,c,d,e,f,g,h)=>floor((a-b-c+d)/(e+f-g-h))),
  problem("rooms","Dual room screening","return YES if valid guests fit after the two rooms lose blocked seats AND guest demand is at least the required turnout. Remove cancellations and duplicate bookings. Otherwise return NO.",
    "Flare Ember Nova Spark","Room A seats|Room B seats|Blocked in A|Blocked in B|Bookings|Cancellations|Duplicates outside cancellations|Minimum turnout",
    [[137,114,12,7,262,22,8,220],[187,120,24,17,321,39,14,229],[113,92,11,5,201,14,7,185],[155,139,13,16,293,18,10,245]],
    (a,b,c,d,e,f,g,h)=>verdict(e-f-g<=a+b-c-d&&e-f-g>=h)),
  problem("cutting","Panel cutting","give complete kits. Each good sheet yields a whole number of strips after edge trim. Each strip consumes its width plus one blade loss. Pool the strips from good sheets with the loose usable strips.",
    "Granite Copper Marble Zinc","Sheets|Unusable sheets|Sheet width mm|Total trim mm per sheet|Strip width mm|Blade loss mm per strip|Loose usable strips|Strips per kit",
    [[56,7,1240,32,72,3,26,12],[79,11,955,21,51,4,37,16],[62,13,1133,42,63,5,17,11],[83,8,1510,29,88,2,44,15]],
    (a,b,c,d,e,f,g,h)=>floor(((a-b)*floor((c-d)/(e+f))+g)/h)),
  problem("market","Marketplace payouts","give the payout. Deduct refunds from sales, charge commission only on the remainder excluding exempt sales, round commission up and apply its minimum. Include shipping revenue, subtract shipping expenses and release the holdback.",
    "Arch Gate Bridge Pier","Sales|Refunds|Exempt sales after refunds|Commission percent|Minimum commission|Shipping revenue|Shipping expenses|Holdback released",
    [[6240,758,1135,7,315,455,339,152],[8549,981,1742,12,425,732,689,440],[5731,649,929,8,307,548,661,195],[7692,718,1587,9,492,527,433,254]],
    (a,b,c,d,e,f,g,h)=>a-b-max(ceil((a-b-c)*d/100),e)+f-g+h),
  problem("queue","Processing deadline","return YES if all tasks can finish before or at the cutoff. Drop cancelled tasks and add reruns. Use complete waves of active processors, rounding the last wave up. Setup applies once. Otherwise return NO.",
    "Dash Blur Glow Fade","Tasks|Cancelled|Reruns|Processors|Offline processors|Minutes per wave|Setup minutes|Cutoff minutes",
    [[284,43,12,22,5,8,17,137],[337,21,44,26,6,7,12,137],[495,63,13,38,7,11,23,192],[263,38,15,18,3,9,14,158]],
    (a,b,c,d,e,f,g,h)=>verdict(ceil((a-b+c)/(d-e))*f+g<=h)),
  problem("catering","Catering packs","give the number of extra trays required. Remove absences from registered guests, add volunteers, and budget portions for all attendees plus a fixed buffer. Use available portions before opening trays. Each tray loses its damaged portions.",
    "Basil Dill Mint Thyme","Registered|Absent|Volunteers|Portions per person|Buffer portions|Available portions|Portions per tray|Damaged per tray",
    [[174,26,18,3,17,86,48,4],[269,37,23,2,47,132,53,7],[315,29,31,4,38,255,64,5],[236,44,36,3,28,153,61,8]],
    (a,b,c,d,e,f,g,h)=>ceil(((a-b+c)*d+e-f)/(g-h))),
  problem("lag","Delivery score","give the final whole-number score. Average both base ratings. Charge the stated penalty per minute of delay beyond the grace period, up to the maximum total penalty. Apply the bonus, enforce the score ceiling and round down.",
    "Swift Falcon Lark Kite","First rating|Second rating|Delay minutes|Grace minutes|Penalty per excess minute|Maximum total penalty|Bonus|Score ceiling",
    [[89,94,23,17,3,14,7,93],[96,91,18,21,4,23,8,94],[84,79,17,12,2,19,9,89],[73,88,32,15,3,28,6,92]],
    (a,b,c,d,e,f,g,h)=>floor(min(h,(a+b)/2-min(max(0,c-d)*e,f)+g))),
  problem("inventory","Two-component safety","return YES if both component reserves are met after building all accepted units. Remove cancellations and include replacement units. Otherwise return NO.",
    "Pluto Titan Rhea Io","Orders|Cancellations|Replacements|Coils per unit|Seals per unit|Coils in store|Seals in store|Required reserve of each component",
    [[183,21,8,4,3,710,540,30],[142,24,7,5,2,640,284,24],[203,37,18,3,4,602,772,39],[156,32,14,2,5,324,738,40]],
    (a,b,c,d,e,f,g,h)=>verdict(f-(a-b+c)*d>=h&&g-(a-b+c)*e>=h)),
  problem("routing","Courier invoice","give total credits. Remove detours from the two legs' summed distance, deduct included distance, round up the excess to whole blocks and charge per block. Add the toll-inclusive base charge, then subtract the rebate.",
    "Sail Drift Anchor Wake","Outbound km|Inbound km|Detour km|Included km|Km per block|Credits per block|Base charge including tolls|Rebate",
    [[207,194,41,208,17,36,152,84],[317,285,52,315,23,48,201,47],[169,153,18,236,19,38,136,58],[226,243,33,328,15,35,115,63]],
    (a,b,c,d,e,f,g,h)=>ceil((a+b-c-d)/e)*f+g-h),
  problem("won","Match qualification","return YES if the adjusted score meets its cutoff AND the foul count does not exceed its limit. Score wins and draws at their own rates and subtract the fine per foul. Otherwise return NO.",
    "Azure Ruby Amber Jade","Wins|Draws|Points per win|Points per draw|Fouls|Fine per foul|Score cutoff|Foul limit",
    [[22,9,5,2,4,3,116,4],[18,6,7,3,6,2,118,5],[29,7,4,2,5,3,116,7],[32,8,6,3,9,4,178,10]],
    (a,b,c,d,e,f,g,h)=>verdict(a*c+b*d-e*f>=g&&e<=h)),
  problem("quota","Shared licence billing","give the monthly bill. Remove deactivated licences, include new starters and apply the free quota. Charge up to the tier size at the standard rate and any remaining paid licences at the reduced rate. Add support once.",
    "Mill Loft Hall Deck","Opening licences|Deactivated|Starters|Free quota|Tier size|Standard rate|Reduced rate|Support fee",
    [[349,63,52,34,250,13,8,329],[472,87,93,75,420,21,17,415],[278,34,78,46,250,22,14,195],[724,136,71,54,475,16,11,272]],
    (a,b,c,d,e,f,g,h)=>min(a-b+c-d,e)*f+max(0,a-b+c-d-e)*g+h),
];

export const deepSplit=two.flatMap((s,i)=>[s,three[i],four[i]]);
