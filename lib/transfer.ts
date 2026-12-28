import { challenge } from "./challenges.ts";

// New records and tasks written after freezing the general reasoning changes.
export const transfer = [
  challenge("kiln", "Ceramic production",
    "Find the usable tiles after firing and inspection, the number of complete cartons shipped and the tiles left over. Apply losses in order.", [
      "The kiln took 32 trays of 25 unfired tiles each.",
      "The dryer lost 17 tiles before the kiln was loaded.",
      "Firing destroyed one eighth of the tiles loaded.",
      "Inspection rejected 6 percent of the survivors.",
      "Each full export carton holds 24 usable tiles.",
      "The warehouse ships full cartons only.",
      "Decorative samples on a separate line use packs of 10."
    ], [["Usable","658",[1,3,4]],["Cartons","27",[1,3,4,5,6]],["Left","10",[1,3,4,5,6]]]),
  challenge("orchard", "Orchard yields",
    "Compute the combined number of trees, combined fruit weight in kilograms and average kilograms per tree for the mature blocks only. Weight the average by tree count.", [
      "North is mature with 48 trees.",
      "North produced 15 kg per tree.",
      "South is mature with 72 trees.",
      "South produced 20 kg per tree.",
      "East is a nursery with 40 trees.",
      "East produced 6 kg per tree.",
      "A proposal to classify East as mature was withdrawn."
    ], [["Trees","120",[1,3]],["Weight","2160",[1,2,3,4]],["Average","18",[1,2,3,4]]]),
  challenge("dilution", "Reservoir mixture",
    "Calculate initial grams of salt, grams remaining after draining and final concentration in grams per litre after the refill. Assume uniform mixing throughout.", [
      "The reservoir initially contains 90 litres.",
      "The initial concentration is 16 grams of salt per litre.",
      "A pump drains 30 litres of mixture.",
      "After draining, 20 litres of pure water are added.",
      "There are no further changes.",
      "The reserve reservoir holds 200 litres.",
      "A proposal to add brine was rejected."
    ], [["Initial","1440",[1,2]],["Remaining","960",[1,2,3]],["Concentration","12",[1,2,3,4]]]),
  challenge("gearing", "Gear train",
    "Find shaft B and shaft C speeds in whole rpm and shaft C direction as CW or CCW. Use the installed gear train viewed from the same side.", [
      "Input shaft A turns clockwise at 840 rpm.",
      "The installed 18 tooth gear on A meshes with the 42 tooth gear on B.",
      "A second gear fixed to B has 15 teeth and meshes with the 36 tooth gear on C.",
      "Each external mesh reverses direction.",
      "For each mesh multiply driver speed by driving teeth divided by driven teeth.",
      "The spare gear for C has 30 teeth.",
      "All installed gears use external meshes."
    ], [["Bspeed","360",[1,2,5]],["Cspeed","150",[1,2,3,5]],["Direction","CW",[1,2,3,4,7]]]),
  challenge("printing", "Print shop break-even",
    "Find the smallest integer order size at which press B is strictly cheaper than A, B's cost there and the savings over A there. Costs are in credits.", [
      "Press A setup costs 18 credits.",
      "Press A charges 7 credits per copy.",
      "Press B setup costs 102 credits.",
      "Press B charges 4 credits per copy.",
      "A retired press charged 2 credits per copy.",
      "Delivery is free on all orders.",
      "Only the first setup fee for the chosen press is charged."
    ], [["Copies","29",[1,2,3,4]],["Cost","218",[1,2,3,4]],["Savings","3",[1,2,3,4]]]),
  challenge("trail", "Hiking route",
    "Find the total kilometres walked, total moving minutes and elapsed minutes including the rest. Complete each listed leg once. Convert using 60 minutes per hour.", [
      "The ascent is 6 km.",
      "Uphill pace is 3 km per hour.",
      "The descent is 9 km.",
      "Downhill pace is 6 km per hour.",
      "The group rests once for 25 minutes at the summit.",
      "The optional lake detour is closed.",
      "The map shows 4 km for the excluded detour."
    ], [["Distance","15",[1,3]],["Moving","210",[1,2,3,4]],["Elapsed","235",[1,2,3,4,5]]]),
  challenge("restock", "Inventory priority",
    "Assign each item one uppercase action, HOLD, BUY or SKIP, using the active stock policy. Apply the override first.", [
      "Active policy: any recalled item is HOLD regardless of quantity.",
      "Otherwise BUY if on hand plus incoming is strictly below the reorder point, else SKIP.",
      "TAPE is not recalled. On hand 7, incoming 5, reorder point 12.",
      "CORD is not recalled. On hand 4, incoming 1, reorder point 7.",
      "GLUE has 1 on hand, none incoming, reorder point 9.",
      "The recall notice for GLUE is active.",
      "A supplier note requests that we always buy GLUE."
    ], [["Tape","SKIP",[2,3]],["Cord","BUY",[2,4]],["Glue","HOLD",[1,6]]]),
  challenge("crates", "Swapped crate labels",
    "Three crates contain only apples, only pears, or a mix, one of each. Every label is wrong. Report the contents of crates A, B and C as APPLES, PEARS or MIX.", [
      "A is labelled MIX.",
      "B is labelled APPLES.",
      "C is labelled PEARS.",
      "A single fruit drawn from A was a pear.",
      "A test draw from a different shipment yielded an apple.",
      "The clerk has not yet changed any labels.",
      "The scale reading gives no indication of fruit type."
    ], [["A","PEARS",[1,4]],["B","MIX",[1,2,4]],["C","APPLES",[1,2,4]]]),
  challenge("relaydesk", "Dispatch routing",
    "For each ticket, return the uppercase surname of the final duty officer. Use the active routing directory and apply the shift override to that desk only.", [
      "Tickets River, Lake and Hill are classified P, R and S respectively.",
      "The active directory sends P and S to Red desk and R to Blue desk.",
      "Standard Red officer is KING.",
      "Standard Blue officer is WONG.",
      "This shift only, Red desk has been taken over by ALI.",
      "The retired directory sent all R tickets to Red.",
      "A draft memo proposes PARK at Blue next month."
    ], [["River","ALI",[1,2,5]],["Lake","WONG",[1,2,4]],["Hill","ALI",[1,2,5]]]),
];
