import { useId, useMemo } from "react";

const SIZE_MAP = {
  small: { width: 38, height: 52 },
  medium: { width: 88, height: 116 },
  large: { width: 112, height: 148 },
};

const CHROME = ["#151018","#fcfaff","#a89da9","#281d28","#070609","#8e858e","#fff","#eee8ec","#615361","#151119","#fff"];
// Stable microflakes share three batched paths, even on a full rack.
function flecks(count) {
  let seed = 117;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({length: count}, () => {
    const x = (6 + 88 * random()).toFixed(1);
    const y = (77 + 47 * random()).toFixed(1);
    return "M" + x + " " + y + "l.32-.45.41.5-.42.36Z";
  });
}
const FLAKES = flecks(1350);
const BOTTLE_GLITTER = Array.from({length: 110}, (_, i) => [
  6 + (i * 53.7) % 88, 77 + (i * i * 1.79 + i * 13) % 47, .26 + (i % 7) * .145,
]);

function bottleFinish(finish, opacity, shine, glitterDensity, shimmerIntensity) {
  return {
    liquidOpacity: finish === "Jelly" ? .48 + opacity * .32 : finish === "Matte" ? .94 : Math.max(.58, opacity),
    reflectionOpacity: finish === "Matte" ? .1 : Math.min(.62, .2 + shine * .45),
    glitter: finish === "Glitter" ? glitterDensity : 0,
    shimmer: ["Shimmer", "Cat Eye"].includes(finish) ? shimmerIntensity : 0,
  };
}

/** UI-only rendering of the Founder-approved Muse bottle (POL-R01). */
export default function PolishBottle({ colorHex = "#E8A3B6", label, selected = false, size = "small", polishType, finish, opacity = 1, viscosity = .5, shine = .62, shimmerIntensity = .35, glitterDensity = .35, name = "AnitaSet", onClick, className = "" }) {
  const dims = SIZE_MAP[size] || SIZE_MAP.small;
  const resolvedFinish = finish || polishType || "Cream";
  const material = useMemo(() => bottleFinish(resolvedFinish, opacity, shine, glitterDensity, shimmerIntensity), [resolvedFinish, opacity, shine, glitterDensity, shimmerIntensity]);
  const reactId = useId();
  const uid = `anitaset-bottle-${reactId.replace(/:/g, "")}`;
  const accessibleLabel = label || `${name} ${colorHex} ${resolvedFinish} polish bottle preview`;
  const paint = key => `url(#${uid}-${key})`;
  const matte = resolvedFinish === "Matte";
  const small = dims === SIZE_MAP.small;
  const jelly = resolvedFinish === "Jelly";
  const strength = Math.min(1, Math.max(0, material.glitter || material.shimmer));
  const sparkle = useMemo(() => {
    if (!strength) return [];
    const count = Math.ceil((small ? 90 : 450) * Math.sqrt(strength));
    return [0, 450, 900].map(start => FLAKES.slice(start, start + count).join(""));
  }, [small, strength]);
  const bottle = <svg aria-hidden="true" className={`polish-bottle-figure ${selected ? "is-selected" : ""}`} width={dims.width} height={dims.height} viewBox="0 0 100 132" data-polish-finish={resolvedFinish} data-polish-color={colorHex} data-polish-opacity={opacity} data-polish-viscosity={viscosity} data-polish-shine={shine} data-bottle-model="Muse" style={selected ? { filter: "drop-shadow(0 1px 3px #ff148ac9)" } : undefined} data-bottle-renderer="anitaset-signature-v1">
    <defs>
      <linearGradient id={uid+"-silver"} x1="0" y1=".35" x2=".9" y2=".6">
        {["#110e15","#615761","#fff","#fff","#cfc9d4","#514c53","#100c14","#050306","#89838d","#fff","#302431"].map((stopColor,i) =>
          <stop key={i} offset={i/10} stopColor={stopColor}/>)}
      </linearGradient>
      <linearGradient id={uid+"-edge"} x2=".02" y2="1">
        <stop stopColor="white" stopOpacity=".94"/>
        <stop offset=".08" stopColor="white" stopOpacity=".04"/>
        <stop offset=".58" stopColor={colorHex} stopOpacity=".06"/>
        <stop offset=".92" stopColor="#0a0312" stopOpacity=".56"/>
        <stop offset="1" stopColor="white" stopOpacity=".74"/>
      </linearGradient>
      <radialGradient id={uid+"-light"}>
        <stop stopColor="#fff"/>
        <stop offset="1" stopColor="white" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={uid+"-base"}>
        <stop stopColor={colorHex} stopOpacity=".65"/>
        <stop offset="1" stopColor={colorHex} stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={uid+"-chrome"} x2="1" y2=".19">
        {CHROME.map((stopColor,i) => <stop key={i} offset={i/(CHROME.length-1)} stopColor={stopColor}/>)}
      </linearGradient>
      <linearGradient id={uid+"-rim"} x2=".13" y2="1">
        {CHROME.map((stopColor,i) => <stop key={i} offset={i/(CHROME.length-1)} stopColor={stopColor}/>)}
      </linearGradient>
      <radialGradient id={uid+"-shade"} cx=".48" cy=".36" r=".7">
        <stop stopColor="white" stopOpacity={matte ? .28 : .07}/>
        <stop offset=".52" stopOpacity="0"/>
        <stop offset=".87" stopColor="#130418" stopOpacity={matte ? .14 : .48}/>
        <stop offset="1" stopColor="white" stopOpacity=".5"/>
      </radialGradient>
      <clipPath id={uid+"-inside"}><rect x="6" y="77" width="88" height="47" rx="14"/></clipPath>
    </defs>
    <g data-bottle-layer="cap" stroke="#fff5fe" strokeWidth=".55">
      <path fill={paint("chrome")} fillRule="evenodd" d="M28 73 C27 49 47 2 62 2 C77 2 63 39 64 51 Q64 63 72 73Z M43 52 C36 46 54 11 60 14 C67 18 53 55 43 52Z"/>
      <path fill={paint("silver")} stroke="none" d="M29 71 C30 48 48 4 62 3 C73 3 69 26 64 40 C62 48 63 62 70 71 H35 C56 60 68 29 63 14 C59 4 35 33 29 71Z"/>
      <path d="M30 66 Q32 37 54 10 Q38 31 30 66 M44 53 Q56 53 65 18 Q60 51 44 53" fill="white" stroke="none"/>
      <path d="M36 39 Q51 2 63 4 M41 50 C36 41 52 13 60 13 M63 46 Q60 62 68 70" fill="none"/>
      <path d="M32 69 Q46 66 59 45 Q50 63 62 70Z" fill={paint("light")} stroke="none"/>
      <rect x="27" y="71" width="46" height="4" rx="2" fill={paint("chrome")}/>
    </g>
    <ellipse cx="50" cy="129" rx="49" ry="3" fill={paint("base")}/>
    <g data-bottle-layer="body">
      <rect x="1" y="74" width="98" height="55" rx="18" fill={colorHex} fillOpacity={matte ? .82 : .45} stroke={matte ? colorHex : paint("rim")} strokeWidth="1.6"/>
      <rect x="3" y="75" width="94" height="52" rx="16" fill="white" fillOpacity={matte ? .32 : .12} stroke="#fff" strokeOpacity={matte ? .16 : .65}/>
      <g clipPath={paint("inside")}>
        {jelly && <g data-bottle-layer="submerged-brush">
          <path d="M48 76h4v33l4 13H44l4-13Z" fill="#08030f"/>
          <path d="M49 77v30" stroke="white" opacity=".34"/>
          {!small && Array.from({length: 13}, (_, i) =>
            <path key={i} d={`M${48+i/3} 108L${44+i} ${122+(i%3)*.4}`} stroke={i%3 ? "#120913" : colorHex} strokeWidth=".32"/>)}
        </g>}
        <rect data-bottle-layer="polish-content" x="6" y="77" width="88" height="47" fill={colorHex} fillOpacity={jelly ? material.liquidOpacity * .58 : material.liquidOpacity}/>
        {strength > 0 && <g data-bottle-material-layer="suspended-glitter-particles">
          {sparkle.map((d,i) => <path key={"dust"+i} d={d} fill={["#fff","#ffc2ec","#a2ddff"][i]} opacity={.42+i*.16}/>)}
          {!small && BOTTLE_GLITTER.slice(0, Math.ceil(27*strength)).map(([x,y],i) =>
            <path key={"glint"+i} transform={`translate(${x} ${y})`} d="M0-2 .3-.3 2 0 .3.3 0 2-.3.3-2 0-.3-.3Z" fill="white"/>)}
          {BOTTLE_GLITTER.slice(0, Math.ceil((small ? 36 : 110)*Math.sqrt(strength))).map(([cx,cy,r], i) =>
            <circle key={i} cx={cx} cy={cy} r={r} fill={["#fff","#ffda96","#bdefff","#ffd4fd"][i%4]} opacity={.53 + (i%5)*.11}/>)}
        </g>}
        <rect x="6" y="77" width="88" height="47" fill={paint("shade")}/>
        {jelly && <g data-bottle-layer="meniscus">
          <ellipse cx="50" cy="80" rx="41" ry="3.4" fill={colorHex} fillOpacity=".28" stroke="white" strokeWidth=".45"/>
          <path d="M16 81 Q44 85 83 81" stroke="white" strokeWidth=".6" fill="none"/>
        </g>}
      </g>
      <rect x="2" y="74" width="96" height="54" rx="17" fill={paint("edge")} opacity={matte ? .31 : .78}/>
      {matte ? <g data-bottle-layer="frost">
        <rect x="1" y="74" width="98" height="55" rx="18" fill={colorHex} opacity=".41"/>
        <ellipse cx="33" cy="85" rx="58" ry="23" fill={paint("light")} opacity=".21" clipPath={paint("inside")}/>
      </g> : <g fill="none" stroke={paint("chrome")} strokeWidth=".52">
        <rect x="4" y="76" width="92" height="50" rx="15"/>
        <path d="M2 100 V91 Q3 75 21 75 H76 M98 98 V111 Q98 128 80 128 H19 Q3 128 2 111"/>
        <path d="M9 119 Q11 128 31 127 H72 Q88 127 92 117" stroke="white" opacity=".65"/>
      </g>}
      <g data-bottle-layer="front-reflection" opacity={material.reflectionOpacity} fill="white">
        {!matte && <path d="M16 84 Q17 79 35 79 Q25 85 16 84 M45 79 Q76 77 81 82 Q65 82 45 79"/>}
        {!matte && <path d="M4 104 Q2 84 14 80 Q6 85 4 104 M96 94 Q98 110 92 117 Q95 111 96 94"/>}
        <ellipse cx="29" cy="126" rx="14" ry="1.6" fill={paint("light")}/>
      </g>
      {!small && <rect x="17" y="106" width="66" height="6" rx="3" fill="white" opacity=".72"/>}
      <svg data-bottle-layer="label" x="12" y="89" width="76" height="23" viewBox={small ? "34 808 1920 438" : "34 808 1920 593"} overflow="hidden">
        <image href="/anitaset-logo-main.png" width="2000" height="2000"/>
      </svg>
    </g>
  </svg>;

  if (onClick) return <button type="button" aria-label={accessibleLabel} title={accessibleLabel} onClick={onClick} className={`polish-bottle-button ${className}`.trim()}>{bottle}</button>;
  return <span role="img" aria-label={accessibleLabel} title={accessibleLabel} className={`polish-bottle-static ${className}`.trim()}>{bottle}</span>;
}
