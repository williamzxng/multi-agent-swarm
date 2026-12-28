import type { Name } from "../lib/data";

const ink = "#410e13";
const paper = "#fff9f2";

function Eyes({ x, y }: { x: number; y: number }) {
  return <g fill={ink}>
    <ellipse cx={x} cy={y} rx="3.6" ry="7.2"/>
    <ellipse cx={x+21} cy={y} rx="3.6" ry="7.2"/>
    <path d={`M${x+5} ${y+11}q5 7 11 0`} stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none"/>
  </g>;
}

function Orchestrator() {
  return <>
    <path d="M17 74Q15 26 72 19Q126 14 133 72Q142 122 73 124Q8 127 17 74" fill="#ff7466"/>
    <path d="M28 39Q53 10 114 29L104 12Q73 1 46 13Z" fill={ink}/>
    <path d="M35 35Q74 23 111 31" stroke={ink} strokeWidth="7" strokeLinecap="round"/>
    <Eyes x={62} y={63}/>
    <path d="M74 99l-16-8v17l16-7 16 7V91Z" fill={ink}/>
    <g stroke={ink} strokeWidth="3.5" strokeLinecap="round" fill="none">
      <path d="M45 84Q23 101 10 67M106 84Q130 96 136 73"/>
      <path d="M139 81L122 29"/>
    </g>
    <circle cx="136" cy="72" r="7" fill={ink}/>
    <circle cx="10" cy="66" r="7" fill={ink}/>
    <path d="M6 39h14M13 32v14M133 16l7-9m-3 15 11-4" stroke="#ef4540" strokeWidth="3.5" strokeLinecap="round"/>
  </>;
}

function Researcher() {
  return <>
    <path d="M39 99Q11 100 6 77T25 47Q19 17 50 19 69 -8 90 16 121 9 124 39 151 52 133 78 144 108 111 110 94 136 71 117 44 132 39 99" fill="#fa5148"/>
    <path d="M48 80q-21 11-22 1" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round"/>
    <ellipse cx="48" cy="56" rx="4" ry="8" fill={ink}/>
    <path d="M57 70q6 10 13 1" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round"/>
    <g transform="rotate(-32 81 52)" stroke={ink}>
      <path d="M81 79v32" strokeWidth="10" strokeLinecap="round"/>
      <circle cx="81" cy="52" r="26" fill="#ffd2c8" strokeWidth="5"/>
      <ellipse cx="79" cy="54" rx="5.6" ry="10" stroke="none" fill={ink} transform="rotate(32 79 54)"/>
      <path d="M66 46q5-11 18-10" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <path d="M124 80q0 16-18 14" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    <ellipse cx="104" cy="93" rx="8" ry="7" fill={ink}/>
    <path d="M15 8q1 10 10 11-9 1-10 11-1-10-10-11Q14 18 15 8" fill="#ee4944"/>
  </>;
}

function Analyst() {
  return <>
    <rect x="18" y="15" width="111" height="106" rx="27" transform="rotate(-6 74 67)" fill="#ff9995"/>
    <path d="M78 15Q83 1 95 5M78 15Q76 3 68 2" stroke={ink} strokeWidth="3.3" fill="none" strokeLinecap="round"/>
    <g stroke={ink} strokeWidth="3.7" fill={paper}>
      <circle cx="50" cy="53" r="18"/><circle cx="93" cy="53" r="18"/>
      <path d="M68 52q3-4 7 0M22 50l10 2m79 0 15-5" fill="none"/>
    </g>
    <g fill={ink}>
      <ellipse cx="53" cy="56" rx="3.6" ry="6.8"/><ellipse cx="92" cy="56" rx="3.6" ry="6.8"/>
    </g>
    <path d="M66 71q6 7 12 0M28 82q-23 13 11 21M124 76q27 15-2 24" stroke={ink} strokeWidth="3.4" fill="none" strokeLinecap="round"/>
    <g transform="rotate(6 78 103)">
      <rect x="40" y="83" width="78" height="44" rx="5" fill={paper} stroke={ink} strokeWidth="2.8"/>
      <path d="M54 116v-9m15 9v-17m15 17v-12m15 12V93" stroke="#ef4540" strokeWidth="9"/>
      <path d="M46 117h61" stroke={ink} strokeWidth="2"/>
    </g>
    <g fill={ink}><ellipse cx="39" cy="102" rx="8" ry="6"/><ellipse cx="118" cy="101" rx="8" ry="6"/></g>
    <path d="M129 18l7-10m-2 17 11-4" stroke="#fb625b" strokeWidth="3" strokeLinecap="round"/>
  </>;
}

function Writer() {
  return <>
    <path d="M12 92C7 70 22 53 38 32 53 11 64 2 82 9 100 15 128 54 135 84S118 121 79 123 16 119 12 92Z" fill="#f73736"/>
    <Eyes x={53} y={58}/>
    <path d="M41 84q-25 26-36-6" stroke={ink} strokeWidth="3.4" fill="none" strokeLinecap="round"/>
    <circle cx="6" cy="78" r="6" fill={ink}/>
    <g transform="rotate(29 111 67)" stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
      <rect x="101" y="4" width="20" height="96" rx="5" fill="#ffadae"/>
      <path d="M101 19h20v80l-10 25-10-25z" fill="#ffddae"/>
      <path d="M111 20v79" stroke="#e68452" strokeWidth="4"/>
      <path d="M101 17h20v8h-20z" fill={paper}/>
      <path d="M101 99l5-3 5 3 5-3 5 3M108 116h6l-3 8Z" fill={ink}/>
    </g>
    <path d="M122 87q-6 15-22 5" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    <ellipse cx="99" cy="91" rx="8.5" ry="7" fill={ink}/>
    <path d="M19 13q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13" fill="#ef4540"/>
    <path d="M34 3q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7" fill="#ff9b92"/>
  </>;
}

function Critic() {
  return <>
    <path d="M18 86Q7 59 21 30L24 9 55 20Q78 14 98 22L124 10 129 40Q145 86 116 110Q80 138 38 112Z" fill="#f67876"/>
    <g fill={paper} stroke={ink} strokeWidth="3.4">
      <circle cx="49" cy="54" r="19"/><circle cx="95" cy="54" r="19"/>
      <path d="M68 54q4-5 8 0M20 49l10 2m84 0 13-4" fill="none"/>
    </g>
    <g fill={ink}>
      <ellipse cx="53" cy="55" rx="4" ry="7"/><ellipse cx="91" cy="55" rx="4" ry="7"/>
      <path d="M66 68h13l-7 9z"/>
    </g>
    <path d="M31 32l22 5M111 31l-19 5M41 103Q22 105 13 90" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round"/>
    <g transform="rotate(11 108 100)">
      <rect x="82" y="75" width="50" height="51" rx="10" fill={paper} stroke={ink} strokeWidth="3"/>
      <path d="M94 101l10 9 17-20" stroke="#dc2626" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <circle cx="83" cy="102" r="7" fill={ink}/>
  </>;
}

export default function Mascot({ name }: { name: Name }) {
  const Character = { Orchestrator, Researcher, Analyst, Writer, Critic }[name];
  return <svg className="mascot" viewBox="-3 -2 156 153" aria-hidden="true">
    <ellipse cx="75" cy="140" rx="55" ry="6" fill="#facac8"/>
    <g fill="none" stroke={ink} strokeLinecap="round">
      <path d="M55 108l-4 29m39-29 4 29" strokeWidth="4.5"/>
      <path d="M51 137H40m54 0h11" strokeWidth="8"/>
    </g>
    <Character/>
  </svg>;
}
