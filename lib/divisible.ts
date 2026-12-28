import { challenge } from "./challenges.ts";
import { chooseRoute } from "./routing.ts";

// Each row is a separate work item with its own four sources. Deal the
// records round-robin so ranges of contiguous lines are not valid splits.
// The full data and exact same question go into all three entry points.
type Row = [string,string,string,string,string,string|number];
function workload(id:string, title:string, instruction:string, ...rows:Row[]) {
  const records = [1,2,3,4].flatMap(col=>rows.map(r=>"["+r[0]+"] "+r[col]));
  return challenge("div-"+id,title,instruction,records,
    rows.map((r,i)=>[r[0],String(r[5]),[0,1,2,3].map(k=>1+i+rows.length*k)]));
}

const pairs = [
  workload("tickets","Ticket proceeds","For each venue separately calculate the net ticket receipts in credits after refunds and the flat expense.",
    ["Atrium","Sold 93 tickets.","Each ticket cost 24 credits.","Seven tickets were fully refunded.","Deduct 110 credits in expenses.",(93-7)*24-110],
    ["Garden","Sold 125 tickets.","Each ticket cost 17 credits.","Five tickets were fully refunded.","Deduct 153 credits in expenses.",(125-5)*17-153]),
  workload("mix","Rendering queue","For each studio give wall time in minutes for its batch. Workers are identical and run concurrently. Include setup once.",
    ["Dusk","Render 103 frames.","Each frame takes 3 minutes.","There are 8 workers.","Setup takes 11 minutes.",Math.ceil(103/8)*3+11],
    ["Dawn","Render 92 frames.","Each frame takes 4 minutes.","There are 7 workers.","Setup takes 9 minutes.",Math.ceil(92/7)*4+9]),
  workload("rental","Rental deposit","For each rental calculate how much of the security deposit is returned after damages and daily late fees.",
    ["Juniper","Deposit was 480.","Damage cost 35.","Returned 3 days late.","Late fee is 17 per day.",480-35-3*17],
    ["Thyme","Deposit was 265.","Damage cost 42.","Returned 5 days late.","Late fee is 12 per day.",265-42-5*12]),
  workload("weave","Loom output","For each loom report the number of complete scarves made after trimming, rounding down to whole scarves.",
    ["Kite","Wove 19 metres.","Trim 70 cm of defects.","Each scarf takes 160 cm of fabric.","Each scarf also needs 15 cm for hems.",Math.floor((1900-70)/175)],
    ["Lark","Wove 27 metres.","Trim 110 cm of defects.","Each scarf takes 145 cm of fabric.","Each scarf also needs 25 cm for hems.",Math.floor((2700-110)/170)]),
  workload("water","Meter corrections","Calculate water consumption in litres for each site. Subtract the meter overcount before converting cubic metres.",
    ["Birch","Meter opened at 120 cubic metres.","Closed at 145 cubic metres.","Overcount was 3 cubic metres.","Each cubic metre equals 1000 litres.",22000],
    ["Maple","Meter opened at 281 cubic metres.","Closed at 319 cubic metres.","Overcount was 4 cubic metres.","Each cubic metre equals 1000 litres.",34000]),
  workload("proof","Proofing revisions","For each manuscript reconcile its final word count. Apply the correction instead of the provisional addition.",
    ["Saga","Original was 7150 words.","Removed 859 words.","Provisionally added 540 words.","Correction reduces that addition by 65 words.",7150-859+540-65],
    ["Fable","Original was 8430 words.","Removed 905 words.","Provisionally added 710 words.","Correction reduces that addition by 108 words.",8430-905+710-108]),
  workload("membership","Membership standing","For each club give membership at year end. Count a return only if previously removed.",
    ["Cobalt","Opened at 283 members.","47 new members joined.","36 members resigned.","8 of those resignations were reversed.",283+47-36+8],
    ["Indigo","Opened at 166 members.","27 new members joined.","32 members resigned.","6 of those resignations were reversed.",166+27-32+6]),
  workload("bid","Bid compliance","For each supplier decide eligibility. Return YES only if both regional conditions are met, otherwise NO. Cite both checks even if one fails.",
    ["Pine","Cost ceiling is 240.","Quote is 238.","Minimum warranty is 18 months.","Warranty offered is 17 months.","NO"],
    ["Reed","Cost ceiling is 185.","Quote is 185.","Minimum warranty is 24 months.","Warranty offered is 26 months.","YES"]),
  workload("bridge","Bridge inspections","For each crossing return GREEN if both inspections are within their local maximums, otherwise RED. Include both readings and limits in the evidence.",
    ["Topaz","Deflection measured 7 mm.","Maximum deflection is 7 mm.","Vibration measured 12 units.","Maximum vibration is 13 units.","GREEN"],
    ["Pearl","Deflection measured 8 mm.","Maximum deflection is 6 mm.","Vibration measured 9 units.","Maximum vibration is 11 units.","RED"]),
  workload("pumps","Pump controls","For each unit calculate the total litres delivered over both phases, excluding the pause within the first phase.",
    ["Mica","First phase lasted 42 minutes including pause.","Pause lasted 8 minutes.","Pump rate is 13 litres a minute in both phases.","Second phase pumped for 23 minutes.",(42-8+23)*13],
    ["Quartz","First phase lasted 48 minutes including pause.","Pause lasted 11 minutes.","Pump rate is 9 litres a minute in both phases.","Second phase pumped for 36 minutes.",(48-11+36)*9]),
  workload("prints","Photo delivery","For each order find total credits due. Charge for all prints except complimentary ones and add shipping.",
    ["Reef","Ordered 18 sheets.","Six prints per sheet.","12 prints are complimentary.","Each paid print costs 3 credits with 14 credits shipping per order.",(18*6-12)*3+14],
    ["Tide","Ordered 16 sheets.","Nine prints per sheet.","24 prints are complimentary.","Each paid print costs 2 credits with 11 credits shipping per order.",(16*9-24)*2+11]),
  workload("passes","Daily travel","For each city choose the cheaper option after including the pass activation fee. Return PASS or CASH.",
    ["Oslo","Six trips planned.","Cash fare is 8 per trip.","Day pass costs 42.","Activation fee is 9.","CASH"],
    ["Lima","Nine trips planned.","Cash fare is 4 per trip.","Day pass costs 27.","Activation fee is 5.","PASS"]),
];

const trios = [
  workload("freight","Freight dispatch","For each depot calculate the minimum vans to move today's outgoing parcels after cancellations. Round up.",
    ...[[16,23,17,44],[12,31,5,40],[19,18,9,39]].map(([n,b,c,k],i):Row=>
      [["East","West","South"][i],n+" bins.",b+" parcels per bin.",c+" parcels cancelled.",k+" parcels fit per van.",Math.ceil((n*b-c)/k)])),
  workload("quilt","Quilt stock","For each shop return unused patches after making as many complete quilts as possible.",
    ...[[14,15,7,32],[19,13,16,22],[16,23,21,35]].map(([n,b,c,k],i):Row=>
      [["Linen","Wool","Silk"][i],n+" boxes.",b+" patches per box.",c+" patches damaged.",k+" good patches per quilt.",(n*b-c)%k])),
  workload("cafe","Cafe close","For each cafe report the cash balance after all bills, sales and the bank deposit.",
    ...[[145,788,167,501],[235,472,162,328],[122,485,113,355]].map(([a,b,c,d],i):Row=>
      [["Ivy","Bean","Fig"][i],"Float was "+a+".","Cash sales were "+b+".","Cash bills were "+c+".","Moved "+d+" from till to bank.",a+b-c-d])),
  workload("sport","Athletics results","For each athlete find final points. Use the higher of the two qualifying attempts, add the final round and deduct the penalty.",
    ...[[68,74,82,4],[89,75,79,11],[62,69,94,7]].map(([a,b,c,d],i):Row=>
      [["Joy","Nell","Kim"][i],"First attempt "+a+".","Second attempt "+b+".","Final round "+c+".","Penalty "+d+".",Math.max(a,b)+c-d])),
  workload("edit","Audio edits","For each podcast give final duration in seconds after cuts and additions.",
    ...[[32,17,106,21],[14,35,208,48],[24,53,145,32]].map(([a,b,c,d],i):Row=>
      [["Echo","Signal","Wave"][i],"Raw whole minutes "+a+".","Raw additional seconds "+b+".","Cut "+c+" seconds.","Added "+d+" seconds of new audio.",60*a+b-c+d])),
  workload("deals","Supplier quotes","For each client calculate the final invoice after a percentage discount on materials only and an unchanged service fee.",
    ...[[12,45,15,37],[24,75,20,68],[14,80,25,45]].map(([a,b,c,d],i):Row=>
      [["Arch","Bend","Loop"][i],a+" material units.",b+" credits per unit.",c+" percent discount on materials.","Service fee of "+d+" credits.",a*b*(100-c)/100+d])),
  workload("parcel","Sorting belts","For each facility report parcels still waiting after both shifts. The second shift total includes reprocessing and those duplicates count only once.",
    ...[[520,216,187,35],[712,336,249,27],[396,161,143,48]].map(([a,b,c,d],i):Row=>
      [["Amber","Jade","Onyx"][i],a+" originally waiting.",b+" handled on shift one.",c+" handled on shift two.",d+" shift two items were already handled in shift one.",a-b-c+d])),
  workload("vessel","Water tanks","For each tank calculate litres retained after topping up, discarding any overflow and then draining the final amount.",
    ...[[490,180,600,59],[320,145,510,67],[389,171,500,94]].map(([a,b,c,d],i):Row=>
      [["Aqua","Bloom","Clay"][i],"Initially "+a+" litres.","Added "+b+" litres.","Capacity "+c+" litres.","Finally drained "+d+" litres.",Math.min(a+b,c)-d])),
  workload("tester","Compliance checks","For each instrument return PASS if its corrected value is inside its inclusive range and FAIL otherwise. Cite both limits.",
    ...[[83,-5,75,78],[54,7,49,60],[42,-4,39,46]].map(([a,b,c,d],i):Row=>
      [["Delta","Kappa","Sigma"][i],"Raw reading "+a+".","Signed adjustment "+b+" must be added.","Lower limit "+c+".","Upper limit "+d+".",a+b>=c&&a+b<=d?"PASS":"FAIL"])),
  workload("studio","Animation bookings","For each project calculate the number of billable hours. Subtract downtime, apply the stated free allowance, then round up to full hours.",
    ...[[9,14,42,17],[7,51,19,28],[6,32,42,55]].map(([a,b,c,d],i):Row=>
      [["Glade","Stream","Grove"][i],"Booked "+a+" whole hours.","Plus "+b+" minutes.",c+" minutes of downtime.",d+" minutes free.",Math.ceil((60*a+b-c-d)/60)])),
  workload("sales","Market stalls","For each stall compute the number of items sold. Reconcile opening, new deliveries, discarded stock and closing stock.",
    ...[[136,55,8,29],[162,43,17,62],[240,89,26,122]].map(([a,b,c,d],i):Row=>
      [["Plum","Peach","Apple"][i],"Opening count "+a+".","Delivered "+b+".","Discarded "+c+".","Closing count "+d+".",a+b-c-d])),
  workload("prize","Award thresholds","For each entrant decide whether they qualify. Use the sum of the two scores minus penalties and return YES if at least the local threshold, otherwise NO.",
    ...[[44,45,3,85],[39,49,8,81],[32,42,2,72]].map(([a,b,c,d],i):Row=>
      [["Leo","Ana","Uma"][i],"First score "+a+".","Second score "+b+".","Penalty "+c+".","Threshold "+d+".",a+b-c>=d?"YES":"NO"])),
];

// Each column is a separate fact, never an expected answer. Keep the
// arithmetic used to construct the answer key outside the execution code.
type Numbers = [number,number,number,number];
function quartet(id:string,title:string,request:string,labels:string,columns:string[],data:Numbers[],
  solve:(a:number,b:number,c:number,d:number)=>number|string) {
  return workload(id,title,"For each group separately "+request,
    ...data.map((values,i):Row=>[labels.split(" ")[i],
      ...columns.map((column,k)=>column.replace("#",String(values[k]))) as [string,string,string,string],solve(...values)]));
}
const fours = [
  quartet("bakery","Bakery packs","find complete boxes that can be shipped after quality checks.","Rye Wheat Oat Corn",
    ["# trays.","# loaves per tray.","# loaves rejected.","# loaves per box."],
    [[11,17,14,12],[16,28,27,15],[18,24,16,11],[13,19,25,14]],(a,b,c,d)=>Math.floor((a*b-c)/d)),
  quartet("circuit","Circuit distance","give total distance travelled in metres, including the outbound and return paths outside the circuit.","Fern Rose Elm Yew",
    ["Circuit length # metres.","Completed # laps.","Approach path # metres.","Return path # metres."],
    [[430,6,87,90],[210,12,44,51],[560,7,172,180],[280,9,99,123]],(a,b,c,d)=>a*b+c+d),
  quartet("band","Band fees","report net credits per musician. Subtract both expenses before splitting equally.","Moss Brass Neon Mint",
    ["Booking paid # credits.","Venue fee # credits.","Travel cost # credits.","# musicians."],
    [[1250,110,80,5],[940,105,85,6],[1350,135,95,7],[885,95,70,4]],(a,b,c,d)=>(a-b-c)/d),
  quartet("orchard","Juice yield","compute juice produced in millilitres after excluding damaged fruit.","Orange Lemon Lime Pear",
    ["# baskets of fruit.","# fruits per basket.","# fruits were damaged.","Each good fruit yields # mL."],
    [[21,25,41,28],[13,32,15,19],[15,21,33,31],[17,26,21,23]],(a,b,c,d)=>(a*b-c)*d),
  quartet("cache","Download budget","determine remaining megabytes of quota. Cached files count towards the file count but require no download.","Atlas Hermes Apollo Iris",
    ["# MB initial quota.","# files requested.","# of those files already cached.","Every file is # MB."],
    [[2800,45,13,48],[4700,73,15,52],[9100,89,24,94],[5300,57,19,63]],(a,b,c,d)=>a-(b-c)*d),
  quartet("summit","Summit fees","calculate total registration revenue in credits from both categories.","North South East West",
    ["# adult admissions.","# credits per adult.","# student admissions.","# credits per student."],
    [[117,35,73,12],[75,52,45,17],[83,47,64,15],[92,39,81,11]],(a,b,c,d)=>a*b+c*d),
  quartet("gate","Passage clearance","return YES if the equipment fits after reserving the specified space on both sides, otherwise NO. Use all dimensions.","Blue Gold Pink Teal",
    ["Gate width # cm.","Equipment width # cm.","Left clearance required # cm.","Right clearance required # cm."],
    [[182,151,17,14],[206,161,19,27],[185,158,15,13],[164,125,17,15]],(a,b,c,d)=>a>=b+c+d?"YES":"NO"),
  quartet("ink","Ink supplies","find how many new full cartridges must be bought for this job after using the loose ink. Round up.","Gold Leaf Sky Rain",
    ["Job needs # posters.","Each poster uses # mL.","Loose ink remaining # mL.","Cartridge size # mL."],
    [[91,9,31,140],[183,6,108,135],[129,5,55,120],[242,4,83,170]],(a,b,c,d)=>Math.ceil((a*b-c)/d)),
  quartet("archive","Archive transfer","compute total transfer time in seconds, including the one-off preparation time. Round only transfer seconds up.","Pearl Opal Coral Jasper",
    ["# files.","Each file is # MB.","Link speed # MB per second.","Preparation takes # seconds."],
    [[43,36,25,16],[69,14,19,24],[88,19,33,42],[57,21,18,33]],(a,b,c,d)=>Math.ceil(a*b/c)+d),
  quartet("repair","Service desk","return LATE for a missed service deadline and OK otherwise. Exclude the paused time. Exactly meeting the deadline is OK.","Red Cyan Purple Orange",
    ["Opened at minute #.","Completed at minute #.","Paused for # minutes.","Maximum active duration # minutes."],
    [[41,158,28,89],[53,209,31,114],[84,217,48,82],[131,275,18,129]],(a,b,c,d)=>b-a-c>d?"LATE":"OK"),
  quartet("sales2","Milestone rewards","decide eligibility by subtracting refunds and adding the bonus to awarded points. Return YES at or above the target and NO below.","Aster Clover Dahlia Poppy",
    ["Awarded # points.","Refunds remove # points.","Bonus adds # points.","Target is # points."],
    [[88,14,8,81],[66,8,14,73],[86,16,17,87],[75,12,7,74]],(a,b,c,d)=>a-b+c>=d?"YES":"NO"),
  quartet("brew","Brewery inventory","report final litres remaining after filling containers, accounting for the top-up.","Amber Hazel Almond Ruby",
    ["Started with # litres.","Filled # containers.","Each holds # litres.","Topped up tank by # litres."],
    [[1500,36,28,127],[1720,57,22,143],[2100,49,35,168],[1620,88,13,113]],(a,b,c,d)=>a-b*c+d),
];

export const divisible36=pairs.flatMap((p,i)=>[p,trios[i],fours[i]]);
export const strategies=["single","parallel","reviewed"] as const;
export function divisibleSchedule() {
  return divisible36.flatMap((scenario,i)=>{
    const decision=chooseRoute(scenario.question,scenario.records);
    // Balance launch order within each width. Run Auto in place of the
    // strategy it actually invokes. Never bill for a fourth copy.
    const first=(i+Math.floor(i/3))%3;
    return strategies.map((_,j)=>{
      const mode=strategies[(first+j)%3];
      return {scenario,system:mode===decision.mode ? "auto" as const : mode};
    });
  });
}
