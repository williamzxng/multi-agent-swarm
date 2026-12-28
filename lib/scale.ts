import { challenge } from "./challenges.ts";

// First-use comparison. One fixed attempt per architecture and problem.
// Case order is fixed before running. Launch order rotates within each family.
export const quantities = [
  challenge("legumes","Market bagging",
    "Find usable grams, the number of complete retail bags and the grams left over. Use 1000 grams per kilogram.",[
      "The delivery weighed 18.4 kilograms including the container.",
      "The empty container weighs 1.6 kilograms.",
      "Packing trials used different stock.",
      "Inspectors removed 950 grams from this delivery.",
      "Each retail bag contains 375 grams.",
      "The old bag size was 400 grams.",
      "The tare weight has not been deducted from the delivery figure."
    ],[["Usable","15850",[1,2,4]],["Bags","42",[1,2,4,5]],["Remainder","100",[1,2,4,5]]]),
  challenge("turbine","Wind farm production",
    "Calculate total generated megawatt-hours for the stated period, energy delivered after transmission and total credits earned from delivered energy.",[
      "Farm A supplied 8 MW for 9 hours.",
      "Farm B's rating is 6 MW.",
      "B ran at half rated output for 12 hours.",
      "One MW for one hour produces 1 MWh.",
      "Only 90 percent of generated energy reaches the grid.",
      "The grid pays 50 credits per delivered MWh.",
      "Farm C is offline.",
      "Farm C used to run for 4 hours at 7 MW."
    ],[["Generated","108",[1,2,3]],["Delivered","97.2",[1,2,3,5]],["Credits","4860",[1,2,3,5,6]]]),
  challenge("canvasroll","Fabric order",
    "Determine the finished length in centimetres needed for one banner including hems, the maximum number from the roll and remaining centimetres. Cut sequentially, no cutting waste.",[
      "A banner face uses 176 cm of fabric length.",
      "The top hem takes 7 cm extra.",
      "The lower hem takes 11 cm extra.",
      "The roll initially contains 3200 cm.",
      "A damaged 86 cm at the end cannot be used.",
      "The roll width is 122 cm.",
      "An earlier design specified equal hems."
    ],[["Length","194",[1,2,3]],["Banners","16",[1,2,3,4,5]],["Remaining","10",[1,2,3,4,5]]]),
  challenge("tileset","Streaming download",
    "Calculate megabytes to transfer, whole seconds spent transferring and total elapsed seconds including each required pause.",[
      "There are 16 assets of 75 MB apiece.",
      "Four of the assets are already cached and need no transfer.",
      "The connection transfers 15 MB per second.",
      "Pause for 7 seconds after every group of three transmitted assets except after the final group.",
      "Verification after the last group takes 9 seconds.",
      "The earlier link delivered 9 MB per second.",
      "Cached assets were verified yesterday."
    ],[["Size","900",[1,2]],["Sending","60",[1,2,3]],["Elapsed","90",[1,2,3,4,5]]]),
  challenge("climb","Elevation survey",
    "Find final elevation, total ascent and total distance moved vertically including both climbs and descents. Give metres.",[
      "The route begins at 530 metres above sea level.",
      "Leg one climbs 175 metres.",
      "Leg two descends 92 metres.",
      "Leg three climbs 126 metres.",
      "The final leg descends 64 metres.",
      "The optional lookout spur climbing another 55 metres is closed.",
      "The trail was originally planned to begin at 500 metres."
    ],[["Final","675",[1,2,3,4,5]],["Ascent","301",[2,4]],["Vertical","457",[2,3,4,5]]]),
  challenge("scanners","Scanner performance",
    "Calculate the total inspected items, total rejected items and combined rejection percentage across both lines. Do not average the two percentages.",[
      "Line A inspected 240 items.",
      "Line B inspected 360 items.",
      "Line A rejected 5 percent.",
      "Line B rejected 10 percent.",
      "All items passed through exactly one line.",
      "A separate demonstration rejected 30 items.",
      "The plant target was 6 percent."
    ],[["Inspected","600",[1,2]],["Rejected","48",[1,2,3,4]],["Percentage","8",[1,2,3,4]]]),
  challenge("studiohire","Studio fee",
    "Calculate the chargeable minutes, chargeable half-hour blocks and final amount due in credits. Round only the billable duration up to whole blocks.",[
      "A single booking started at 09:48.",
      "It ended at 13:07 the same day.",
      "The first 25 minutes of this booking were free.",
      "Each started half-hour after the free period costs 17 credits.",
      "A fixed equipment fee adds 14 credits.",
      "The adjacent room is charged hourly.",
      "No deposit was paid."
    ],[["Minutes","174",[1,2,3]],["Blocks","6",[1,2,3,4]],["Due","116",[1,2,3,4,5]]]),
  challenge("strips","Electronics yield",
    "Calculate the number of usable strips, finished kits and spare usable strips after assembling the maximum number of complete kits. Each kit requires both components.",[
      "Eight boxes each contain 29 strips.",
      "Seventeen strips are defective.",
      "There are 62 working controllers.",
      "A complete kit needs four usable strips.",
      "A complete kit needs two working controllers.",
      "Defective controllers were removed before the working count.",
      "A design using a single controller was rejected."
    ],[["Strips","215",[1,2]],["Kits","31",[1,2,3,4,5]],["Spare","91",[1,2,3,4,5]]]),
  challenge("vapour","Evaporation experiment",
    "Find initial dissolved mass in grams, final volume in litres and final concentration in grams per litre after evaporation and dilution. Only water evaporates.",[
      "The vessel starts with 40 litres of solution.",
      "Initial concentration is 21 grams per litre.",
      "A quarter of the starting volume evaporates.",
      "After evaporation, 5 litres of pure water are added.",
      "A separate control sample holds 4 litres.",
      "The control concentration is 18 grams per litre.",
      "The planned second dilution was cancelled."
    ],[["Mass","840",[1,2]],["Volume","35",[1,3,4]],["Concentration","24",[1,2,3,4]]]),
  challenge("magazine","Magazine printing",
    "Calculate interior pages per finished magazine, sheets required per magazine and total sheets for the order including the specified spoilage allowance. A partially used sheet still counts.",[
      "Each magazine has 62 editorial pages and 12 ad pages.",
      "The cover is printed separately and excluded.",
      "A folded sheet carries four interior pages.",
      "The client ordered 150 magazines.",
      "Add 2 percent of the order's sheet count for spoilage.",
      "The previous order had 220 copies.",
      "Digital editions do not use stock."
    ],[["Pages","74",[1]],["Sheets","19",[1,3]],["Order","2907",[1,3,4,5]]]),
  challenge("fountain","Fountain cycle",
    "Calculate how many complete cycles fit in the session, the total seconds of active spraying including the final incomplete cycle, and litres consumed.",[
      "The session runs for 287 seconds starting at the beginning of a cycle.",
      "Each cycle starts with 14 seconds of spraying.",
      "It then pauses for 9 seconds before restarting.",
      "Spray rate is 3 litres per second.",
      "There is no water used while paused.",
      "A smaller fountain runs for 6 seconds at a time.",
      "Yesterday's session ran 310 seconds."
    ],[["Cycles","12",[1,2,3]],["Active","179",[1,2,3]],["Litres","537",[1,2,3,4]]]),
  challenge("playhouse","Theatre seating",
    "Determine available seats for sale, actual tickets sold, and ticket income in whole credits. The occupancy fraction refers to available seats only.",[
      "The auditorium has 24 rows of 18 seats.",
      "Two entire rows are closed.",
      "A further 12 seats in open rows are reserved for staff.",
      "Seven eighths of the remaining seats sold.",
      "Each sold ticket costs 16 credits.",
      "Staff tickets are complimentary.",
      "A plan to close a third row was abandoned."
    ],[["Available","384",[1,2,3]],["Sold","336",[1,2,3,4]],["Income","5376",[1,2,3,4,5]]]),
];

export const decisions = [
  challenge("wardrobe","Wardrobe dispatch",
    "Return the uppercase destination city for each costume, Cape, Hat and Boot, after applying the final routing memo.",[
      "Cape is in crate J, Hat in crate K and Boot in crate L.",
      "The manifest assigns J and L to ship Iris, K to ship Dawn.",
      "The final memo moves crate L alone from Iris to ship Fern.",
      "Iris sails to PERTH.",
      "Dawn sails to HOBART.",
      "Fern sails to DARWIN.",
      "A discarded draft moved J instead of L.",
      "An itinerary from a prior season lists Iris as bound for SYDNEY."
    ],[["Cape","PERTH",[1,2,4]],["Hat","HOBART",[1,2,5]],["Boot","DARWIN",[1,3,6]]]),
  challenge("residency","Workshop admission",
    "Determine ACCEPT or DECLINE for each application under the current admission requirements. Use uppercase answers.",[
      "Applicants need a portfolio and either a reference or a completed audition.",
      "Returning members are exempt only from the portfolio requirement.",
      "Jo is returning and has a reference but no portfolio.",
      "Ren is new, has a portfolio and lacks a reference.",
      "Ren completed the audition.",
      "Kim is returning, has a portfolio, but lacks both a reference and an audition.",
      "An unsigned comment requests that all returning members be accepted.",
      "A proposal to remove auditions was never adopted."
    ],[["Jo","ACCEPT",[1,2,3]],["Ren","ACCEPT",[1,4,5]],["Kim","DECLINE",[1,2,6]]]),
  challenge("shelving","Shelf order",
    "Place four different books in positions one through four, left to right. Name the books at positions one, three and four in uppercase.",[
      "The books are RAIN, SUN, SNOW and HAIL.",
      "SUN is in position two.",
      "HAIL immediately precedes RAIN.",
      "An obsolete plan put HAIL first.",
      "A fifth book WIND was withdrawn.",
      "The row is linear with no wraparound.",
      "The books have different page counts."
    ],[["One","SNOW",[1,2,3]],["Three","HAIL",[2,3]],["Four","RAIN",[2,3]]]),
  challenge("masters","Film version selection",
    "For each region give the uppercase code of the latest approved master it may screen. Use the sequence and regional restrictions.",[
      "The release order from earliest to latest is ASH, BIRCH, CEDAR, ELM.",
      "ASH is approved everywhere.",
      "BIRCH is approved in East and West only.",
      "CEDAR is approved in West only.",
      "ELM has not yet been approved anywhere.",
      "A nonbinding recommendation suggests CEDAR for South.",
      "An early announcement promised ELM in East."
    ],[["East","BIRCH",[1,3,4,5]],["West","CEDAR",[1,4,5]],["South","ASH",[1,2,3,4,5]]]),
  challenge("mesh","Message routing",
    "Follow the final routing table to the terminal mailbox for each client. Use uppercase mailbox names.",[
      "Ava starts at node P, Ben at Q and Dev at R.",
      "P forwards to M. Q forwards to N.",
      "M ends at the AMBER mailbox.",
      "N ends at the INDIGO mailbox.",
      "R originally forwarded to N.",
      "The final override sends R directly to terminal mailbox CYAN.",
      "An unsigned note asks to redirect every message to AMBER.",
      "The backup mailbox LILAC is offline."
    ],[["Ava","AMBER",[1,2,3]],["Ben","INDIGO",[1,2,4]],["Dev","CYAN",[1,6]]]),
  challenge("poster","Design selection",
    "For each brief choose the uppercase name of the lowest cost eligible design meeting every requirement. Designs may be reused.",[
      "PEAR costs 18 credits, supports print and animation, and has no audio.",
      "MELON costs 15 credits, supports animation and audio, and cannot print.",
      "PLUM costs 23 credits and supports print, animation and audio.",
      "Brief Alpha requires print and animation.",
      "Brief Beta requires print and audio.",
      "Brief Gamma requires animation with audio.",
      "A fourth design was withdrawn before consideration.",
      "The earlier MELON print mockup was not approved."
    ],[["Alpha","PEAR",[1,2,3,4]],["Beta","PLUM",[1,2,3,5]],["Gamma","MELON",[1,2,3,6]]]),
  challenge("passes","Event access levels",
    "Assign the highest permitted uppercase access level to each participant, FLOOR, STAGE or BOOTH. No other grants apply.",[
      "All registered participants have FLOOR access.",
      "A performer credential grants STAGE, above FLOOR.",
      "A sound credential grants BOOTH, above STAGE.",
      "An expired credential grants nothing. Registration remains valid.",
      "Lou is registered with a current performer credential and expired sound credential.",
      "Pip is registered and has a current sound credential only.",
      "Val is registered with only an expired performer credential.",
      "Booth training is recommended but not mandatory."
    ],[["Lou","STAGE",[2,4,5]],["Pip","BOOTH",[3,6]],["Val","FLOOR",[1,4,7]]]),
  challenge("seeds","Seed lineage",
    "For the three current garden beds, trace the packet code back to the producer. Return uppercase producer surnames.",[
      "West contains packet 81, East packet 43 and Hill packet 19.",
      "The correction log swaps the packets in West and East only.",
      "Packet 81 came from donor Wren and 19 came from donor Lark.",
      "Packet 43 came from donor Finch.",
      "Wren sourced from ITO and Finch sourced from PARK.",
      "Lark sourced from GUPTA.",
      "A speculative label on Hill says ITO.",
      "A storage company named REED delivered all packets."
    ],[["West","PARK",[1,2,4,5]],["East","ITO",[1,2,3,5]],["Hill","GUPTA",[1,3,6]]]),
  challenge("repairqueue","Maintenance priority",
    "Assign each ticket NOW, TODAY or LATER using the current priority order. Use uppercase answers.",[
      "Every ticket starts as LATER.",
      "Loss of service raises a ticket to TODAY.",
      "A confirmed safety alarm raises it to NOW and outranks a service loss.",
      "Test alarms do not count as confirmed alarms.",
      "Elm reports loss of service with a test alarm.",
      "Bay has a confirmed safety alarm but service is working.",
      "Oak reports a test alarm and no service disruption.",
      "A retired policy escalated all test alarms."
    ],[["Elm","TODAY",[2,4,5]],["Bay","NOW",[3,6]],["Oak","LATER",[1,4,7]]]),
  challenge("badges","Museum labels",
    "Which uppercase exhibit name is displayed in each room after both swaps? Apply swaps in chronological order, moving the current contents each time.",[
      "Initially North displays WAVE, Central displays LEAF, South displays FLAME.",
      "At 10:00 North and Central exchanged contents.",
      "At 11:00 Central and South exchanged contents.",
      "At 12:00 a proposed North and South exchange was cancelled.",
      "The same three rooms were used last season.",
      "Last season North displayed FLAME.",
      "The building closes at 18:00."
    ],[["North","LEAF",[1,2]],["Central","FLAME",[1,3]],["South","WAVE",[1,2,3]]]),
  challenge("rankings","League tie resolution",
    "Name the uppercase teams ranked first, second and third after final adjustments. Use only the published ranking and tie rules.",[
      "Teams rank by adjusted points descending, then higher goal difference.",
      "JET has 18 points with goal difference 5.",
      "KITE has 21 points with goal difference 3.",
      "WING has 18 points with goal difference 8.",
      "A final ruling deducts three points from KITE.",
      "A discarded proposal deducted points from WING.",
      "No other teams qualify."
    ],[["First","WING",[1,2,3,4,5]],["Second","JET",[1,2,3,4,5]],["Third","KITE",[1,2,3,4,5]]]),
  challenge("soundstage","Session bookings",
    "For the final studio timetable return the uppercase performer booked for the morning, afternoon and evening respectively. One performer per slot and no repeats.",[
      "The available performers are NIA, MAX and TAO.",
      "MAX cannot attend in the morning.",
      "TAO is only available in the afternoon.",
      "A provisional morning booking for TAO was released.",
      "An invited performer JAY declined.",
      "The timetable has exactly three slots.",
      "A suggestion to allow repeat performances was rejected."
    ],[["Morning","NIA",[1,2,3]],["Afternoon","TAO",[3]],["Evening","MAX",[1,2,3]]]),
];

export const reconciliation = [
  challenge("grantpool","Community grant account",
    "Use the signed opening balance. Find the closing pool after approved changes, maximum number of whole grants and credits left unallocated.",[
      "Monday's signed opening balance is 1540 credits.",
      "A donation of 170 credits was already reflected in that opening balance.",
      "On Tuesday a new donation added 330 credits.",
      "A Wednesday invoice deducted 116 credits.",
      "A Thursday pledge of 400 credits remains unconfirmed and cannot be counted.",
      "Each grant is 125 credits.",
      "The Friday correction credits back 21 of the Wednesday charge.",
      "A separate youth fund holds 870 credits."
    ],[["Closing","1775",[1,3,4,7]],["Grants","14",[1,3,4,6,7]],["Unallocated","25",[1,3,4,6,7]]]),
  challenge("courtyard","Court booking audit",
    "Calculate total valid reservation minutes, peak minutes within the published peak window and total charge in credits. Bill actual minutes without rounding.",[
      "Peak pricing runs from 17:00 inclusive until 19:00 exclusive.",
      "K booked 16:40 to 17:35.",
      "L booked 18:10 to 19:20.",
      "M booked 17:40 to 18:00.",
      "M cancelled before play and was not charged.",
      "The fee is 3 credits per peak minute and 1 credit per other minute.",
      "An old poster advertises all-day peak pricing.",
      "Unreserved time is not charged."
    ],[["Total","125",[2,3,5]],["Peak","85",[1,2,3,5]],["Cost","295",[1,2,3,5,6]]]),
  challenge("habitat","Wildlife field observations",
    "For accepted transects calculate total sightings, number of observation hours and combined sightings per hour. Include accepted observations only.",[
      "Transect Reed logged 21 sightings over three hours.",
      "Transect Fog logged 18 sightings over two hours.",
      "Transect Moss initially logged 19 sightings over four hours.",
      "The final log subtracts five duplicates from Moss without changing hours.",
      "Fog was disqualified in full because its clock failed.",
      "Training staff saw 14 animals before the transects began.",
      "A training walk lasted one hour.",
      "The target was six sightings per hour."
    ],[["Sightings","35",[1,3,4,5]],["Hours","7",[1,3,5]],["Rate","5",[1,3,4,5]]]),
  challenge("pressrun","Press run recovery",
    "Compute usable posters from run A and run B separately and the combined number of complete sets. Use the final defect log, count each defective poster once within its run.",[
      "Run A printed 460 posters.",
      "Run B printed 385 posters.",
      "Final A report lists 28 torn and 17 faded posters, including 6 with both defects.",
      "Final B report lists 20 torn and 13 faded posters with no overlap.",
      "One complete set contains 12 usable posters. Runs may be pooled.",
      "A preliminary count listed 32 damaged A posters.",
      "Trial prints were discarded before both runs.",
      "An unrelated promotional set contains 10 prints."
    ],[["RunA","421",[1,3]],["RunB","352",[2,4]],["Sets","64",[1,2,3,4,5]]]),
  challenge("kite","Kite results",
    "Determine the final scores of entries AX and BY after replacing superseded marks, dropping exactly one lowest mark for each entry, then applying penalties. Give the positive winning margin.",[
      "AX originally received 14, 17, 15 and 19.",
      "BY received 16, 18, 17 and 16.",
      "The judge corrected AX's 14 to 20. Other AX marks stand.",
      "AX incurs a 3 point penalty.",
      "BY receives no penalty.",
      "A proposal to remove both tied lowest marks was rejected.",
      "A practice score of 22 was published by mistake and does not count."
    ],[["AX","53",[1,3,4]],["BY","51",[2,5]],["Margin","2",[1,2,3,4,5]]]),
  challenge("pallets","Warehouse transfer",
    "Starting with the signed count at Dock A, find units still physically at A, units received at B and total usable units across both docks after the transfer. Dock B started empty.",[
      "Dock A's signed count is 840 units.",
      "A previous shipment removed 40 units before the signed count.",
      "A loads 19 pallets of 24 units for B.",
      "Five units were destroyed in transit.",
      "B received every surviving unit.",
      "A later inspection rejected 7 units still at A as unusable. They remain physically at A.",
      "A trial shipment was cancelled."
    ],[["AtA","384",[1,3]],["Received","451",[3,4,5]],["Usable","828",[1,4,6]]]),
  challenge("samplelots","Quality control",
    "Determine total eligible pieces tested, combined number passing and combined pass percentage across the production lots. Exclude calibration lots.",[
      "Lot J contributed 160 pieces and 12 failed.",
      "Lot K contributed 80 pieces and 9 failed.",
      "Lot L contributed 125 pieces and 25 failed.",
      "L was a calibration lot only.",
      "The final review changed three of K's failures to passes.",
      "J and K were production lots.",
      "An earlier forecast expected a 90 percent pass rate.",
      "The proposed retest of J never occurred."
    ],[["Tested","240",[1,2,6]],["Passed","222",[1,2,5,6]],["Percent","92.5",[1,2,5,6]]]),
  challenge("language","Translation queue",
    "Find completed words for this week, outstanding words after the approved scope change, and whole additional workdays needed at the stated daily rate.",[
      "The original translation job was 18500 words.",
      "At the start of this week 4500 words were already complete.",
      "This week the translator finished 1800 words on each of three days.",
      "An approved change removed 1300 untranslated words.",
      "The rate from next week is 1200 words per day.",
      "A requested 2400 word addition was rejected.",
      "A different translator handled 700 words on another contract."
    ],[["Week","5400",[3]],["Outstanding","7300",[1,2,3,4]],["Days","7",[1,2,3,4,5]]]),
  challenge("marbles","Container ledger",
    "Identify the final number of marbles in each jar after the authorised moves only. Each move transfers existing marbles.",[
      "Initially Red has 54, Blue has 26 and Green has 20.",
      "The first approved move sends 14 from Red to Blue.",
      "Next, half of Blue's then current contents are sent to Green.",
      "Another proposed move from Red to Green was vetoed.",
      "The final approved move sends 7 from Green to Red.",
      "The proposed move of 12 more to Blue remains pending.",
      "A historical ledger showed 120 marbles in total."
    ],[["Red","47",[1,2,5]],["Blue","20",[1,2,3]],["Green","33",[1,2,3,5]]]),
  challenge("clipedit","Video edit length",
    "After the final edit find total raw selected frames, final frames after transition overlap and final running time in seconds at the delivery rate.",[
      "Clip A contributes 540 frames.",
      "Clip B originally contributed 420 frames.",
      "The approved trim removes 60 frames from B.",
      "Clip C contributes 360 frames.",
      "The two joins each overlap by 18 frames. Subtract overlap once per join.",
      "The delivery rate is 24 frames per second.",
      "The 30 fps preview is obsolete.",
      "An unused alternate ending has 120 frames."
    ],[["Selected","1260",[1,2,3,4]],["Final","1224",[1,2,3,4,5]],["Seconds","51",[1,2,3,4,5,6]]]),
  challenge("libraryvan","Bookmobile reconciliation",
    "Report today's total books lent, books returned and closing on-board stock. Ignore movements from other days.",[
      "Opening stock today was 520 books.",
      "Stop A lent 47 and received 19 returns.",
      "Stop B lent 32 and received 43 returns.",
      "Stop C initially reported 21 loans and 8 returns.",
      "Stop C corrected its loans to 18. Its returns stand.",
      "Yesterday 24 books were lent at stop A.",
      "Three books were repaired on board and remained in stock."
    ],[["Loans","97",[2,3,5]],["Returns","70",[2,3,4]],["Closing","493",[1,2,3,4,5]]]),
  challenge("kitchen","Cooking competition",
    "Calculate final adjusted points for teams SAGE and THYME and give the uppercase winner. Use the official rubric and apply penalties after weighting.",[
      "Official rubric counts taste twice and presentation once.",
      "SAGE scored 37 for taste and 22 for presentation.",
      "THYME scored 34 for taste and 29 for presentation.",
      "A final correction replaces SAGE's presentation score with 26.",
      "Only SAGE incurs a penalty of 5 points.",
      "A draft rubric counted presentation twice.",
      "The public vote does not enter the official result."
    ],[["SAGE","95",[1,2,4,5]],["THYME","97",[1,3]],["Winner","THYME",[1,2,3,4,5]]]),
];

// Interleave families so delays during one part of a run do not target a single family.
export const scale = quantities.flatMap((s,i)=>[s, decisions[i],reconciliation[i]]);
