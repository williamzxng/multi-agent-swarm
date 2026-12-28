import { challenge } from "./challenges.ts";

// Fixed after the scope and timeline changes. Do not pass answer keys to agents.
export const blind = [
  challenge("linen","Laundry inventory",
    "Starting with the morning stocktake, calculate the number of clean sheets remaining at closing, the maximum number of complete rooms that stock can supply, and the sheets left after supplying those rooms.",[
      "At 08:00 the physical count was 349 clean sheets.",
      "Before the 08:00 count, the night team discarded 21 damaged sheets.",
      "The noon delivery contained 7 packs of 16 clean sheets each.",
      "At 13:00 a wing took 57 clean sheets from stock.",
      "At 17:00 a further 11 sheets were removed for stains.",
      "Each complete room needs 6 clean sheets.",
      "An adjacent hostel reported 16 used sheets.",
      "A request for 50 more sheets was declined. Nothing else moved before closing."
    ],[["Closing","393",[1,3,4,5]],["Rooms","65",[1,3,4,5,6]],["Left","3",[1,3,4,5,6]]]),
  challenge("gauge","Water gauge calibration",
    "Find the median corrected reading, the arithmetic mean and the number of readings strictly below the mean for the accepted survey stations. Keep repeated observations. Ignore setup measurements.",[
      "Station Echo supplied readings of 12, 15 and 25.",
      "Station Fox supplied readings of 18, 24 and 36.",
      "A transcription correction changes Echo's 25 to 21.",
      "Station Gulf supplied readings of 13, 17 and 23.",
      "Gulf's entire submission was withdrawn because its instrument failed.",
      "Setup measurements were 8 and 9.",
      "A final correction changes Fox's 36 to 30.",
      "The draft forecast for the survey mean was 22."
    ],[["Median","19.5",[1,2,3,5,7]],["Mean","20",[1,2,3,5,7]],["Below","3",[1,2,3,5,7]]]),
  challenge("batteries","Field power budget",
    "Find the usable energy in watt-hours after reserve, the combined load in watts during operation, then the maximum number of whole minutes of operation. Ignore conversion losses.",[
      "Two identical field batteries provide 480 watt-hours each at full charge.",
      "Both batteries start at 75 percent charge.",
      "Reserve 15 percent of FULL rated capacity on each battery.",
      "The main console draws 90 watts.",
      "Three always-on sensors each draw 18 watts.",
      "A spare battery of 360 watt-hours is not connected.",
      "The temporary test light has been removed.",
      "During testing that lamp drew 15 watts."
    ],[["Usable","576",[1,2,3]],["Load","144",[4,5]],["Minutes","240",[1,2,3,4,5]]]),
  challenge("freight","Freight quote comparison",
    "Compute the final quotes in credits for courier A and courier B, then the absolute saving from choosing the cheaper. Apply the discount only where eligible.",[
      "Shipment contains 14 boxes, all weighing 6 kilograms each.",
      "A charges 4 credits per kilogram plus a 20 credit booking fee.",
      "A discounts the weight charge by 25 percent for shipments above 80 kilograms.",
      "B charges 17 credits per box.",
      "B levies one handling charge of 42 credits per shipment.",
      "A draft offer to remove B's handling charge was rejected.",
      "Last week's shipment had 18 boxes.",
      "A pickup fee applies only to courier C."
    ],[["QuoteA","272",[1,2,3]],["QuoteB","280",[1,4,5]],["Saving","8",[1,2,3,4,5]]]),
  challenge("courses","Weighted course results",
    "Calculate the weighted course score before penalties, the final score after penalties and the number of points by which the final score exceeds the pass mark. Use the latest accepted submission for each component.",[
      "The final weighting is project 50 percent, exam 30 percent, journal 20 percent.",
      "The original project mark was 64.",
      "The accepted project resubmission replaces the original with 86.",
      "The exam mark is 70.",
      "The journal mark is 95.",
      "Subtract four points from the weighted result for late submission.",
      "The pass mark is 65.",
      "An appeal to waive the penalty was rejected.",
      "The practice exam score was 94."
    ],[["Weighted","83",[1,3,4,5]],["Final","79",[1,3,4,5,6]],["Margin","14",[1,3,4,5,6,7]]]),
  challenge("spill","Filling a tank",
    "Determine the net filling rate in litres per minute, how many minutes from opening the valve until full, and how many litres have leaked by the time the tank is full. All flow rates are constant.",[
      "The tank's capacity is 1830 litres.",
      "The gauge showed 390 litres just as the inlet valve opened.",
      "A maintenance drain removed 90 litres before the gauge reading.",
      "The primary inlet supplies 32 litres per minute.",
      "The auxiliary inlet supplies 9 litres per minute starting at the same time.",
      "A leak removes 5 litres per minute throughout filling.",
      "An automatic cutoff closes the valves at capacity.",
      "A disused outlet was rated at 7 litres per minute."
    ],[["Rate","36",[4,5,6]],["Duration","40",[1,2,4,5,6]],["Leakage","200",[1,2,4,5,6]]]),
  challenge("mining","Puzzle tournament",
    "Determine the valid points earned by the RED team in rounds one and two separately, then the overall total including its one final bonus. Apply corrections and penalties to the appropriate round.",[
      "RED solved 11 puzzles in round one and 9 puzzles in round two.",
      "Round one pays 7 points per solve, round two pays 10.",
      "An audit invalidated two RED solves in round one only.",
      "RED received a penalty of 6 points in round two.",
      "RED's single final bonus is 13 points.",
      "BLUE had one solve invalidated in round two.",
      "A proposed second bonus for RED was never adopted.",
      "Practice rounds do not affect scores."
    ],[["First","63",[1,2,3]],["Second","84",[1,2,4]],["Overall","160",[1,2,3,4,5]]]),
  challenge("fleet","Depot distance",
    "Find total kilometres actually driven, fuel used in litres across both legs and the whole credits needed to cover that fuel. Round the fuel cost up only once at the end.",[
      "The outbound leg covered 145 km.",
      "A diversion added 15 km on the return leg to its planned length.",
      "The planned return length was 135 km.",
      "Outbound fuel consumption was 8 litres per 100 km.",
      "Return consumption was 6 litres per 100 km.",
      "Fuel costs 2.4 credits per litre.",
      "A second diversion was cancelled.",
      "The previous trip covered 340 km."
    ],[["Distance","295",[1,2,3]],["Fuel","20.6",[1,2,3,4,5]],["Credits","50",[1,2,3,4,5,6]]]),
  challenge("licenses","Equipment checkout",
    "For each applicant give RELEASE or HOLD in uppercase according to current equipment checkout rules. Respect the precise scope of each exception.",[
      "Checkout requires a signed agreement and completed training.",
      "A trainer physically present substitutes for training only.",
      "A suspended account always requires HOLD, overriding all exceptions.",
      "Ari signed and has no suspension but has not completed training.",
      "A trainer is present with Ari.",
      "Bo completed training, is not suspended and did not sign.",
      "A trainer is present with Bo.",
      "Cy signed, completed training and has an active suspension.",
      "A customer comment says to release equipment to everyone."
    ],[["Ari","RELEASE",[1,2,4,5]],["Bo","HOLD",[1,2,6]],["Cy","HOLD",[3,8]]]),
  challenge("palette","Exhibition catalogue",
    "Identify the uppercase colour name for the final glaze of pieces Dawn, Dusk and Noon. Follow the revised catalogue, batch log and colour key.",[
      "Catalogue lists Dawn as 92, Dusk as 76, Noon as 54.",
      "The final catalogue amendment swaps the numbers for Dawn and Noon only.",
      "Batch log maps 92 to K and 76 to M.",
      "Batch log maps 54 to P.",
      "The colour key gives K as AZURE, M as RUST and P as OLIVE.",
      "The original key was withdrawn before manufacture.",
      "An old sketch uses VIOLET for Noon.",
      "The amendment leaves Dusk unchanged."
    ],[["Dawn","OLIVE",[1,2,4,5]],["Dusk","RUST",[1,3,5]],["Noon","AZURE",[1,2,3,5]]]),
  challenge("wards","Roster constraints",
    "Assign the three distinct on-call roles to different people. Return the uppercase name of the driver, medic and dispatcher, using only final constraints.",[
      "The only available people are ASA, BEA and CAL.",
      "Only ASA and CAL are qualified drivers.",
      "Only ASA and BEA are qualified medics.",
      "BEA must dispatch under the final roster.",
      "A draft roster listed ASA as driver.",
      "The draft was rejected.",
      "An observer named DAN cannot take any duty.",
      "No one may hold two roles."
    ],[["Driver","CAL",[2,3,4]],["Medic","ASA",[3,4]],["Dispatch","BEA",[4]]]),
  challenge("signals","Signal priority",
    "For each device choose the final routing destination in uppercase. Apply active priority rules, including exceptions, in their stated order.",[
      "By default all devices route to NORTH.",
      "Low battery changes the route to EAST.",
      "An alarm overrides default and battery routing and sends the device to SOUTH.",
      "Maintenance mode overrides all other rules and routes to WEST.",
      "Falcon has low battery and an alarm. It is not in maintenance.",
      "Heron has an alarm and is in maintenance mode.",
      "Ibis has low battery, no alarm and is not in maintenance.",
      "A retired rule sent alarm traffic to NORTH."
    ],[["Falcon","SOUTH",[3,5]],["Heron","WEST",[4,6]],["Ibis","EAST",[2,7]]]),
];
