import { useId, useMemo } from "react";

const SIZE_MAP = {
  small: { width: 38, height: 52 },
  medium: { width: 88, height: 116 },
  large: { width: 112, height: 148 },
};

const CHROME = ["#151018","#fcfaff","#a89da9","#281d28","#070609","#8e858e","#fff","#eee8ec","#615361","#151119","#fff"];
const BOTTLE_GLITTER = Array.from({length: 230}, (_, i) => [
  6 + (i * 53.7) % 88, 77 + (i * i * 1.79 + i * 13) % 47, .38 + (i % 6) * .19,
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
  const strength = material.glitter || material.shimmer;
  const bottle = <svg aria-hidden="true" className={`polish-bottle-figure ${selected ? "is-selected" : ""}`} width={dims.width} height={dims.height} viewBox="0 0 100 132" data-polish-finish={resolvedFinish} data-polish-color={colorHex} data-polish-opacity={opacity} data-polish-viscosity={viscosity} data-polish-shine={shine} data-bottle-model="Muse" style={selected ? { filter: "drop-shadow(0 1px 3px #ff148ac9)" } : undefined} data-bottle-renderer="anitaset-signature-v1">
    <defs>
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
      <path fill={paint("rim")} d="M31 72 C31 51 49 9 61 10 C43 20 33 57 58 71Z" stroke="none"/>
      <path d="M35 44 Q49 8 61 7 M46 53 Q58 50 64 20 M61 48 Q60 61 68 71" fill="none"/>
      <rect x="27" y="71" width="46" height="4" rx="2" fill={paint("chrome")}/>
    </g>
    <g data-bottle-layer="body">
      <rect x="1" y="74" width="98" height="55" rx="18" fill={colorHex} fillOpacity=".35" stroke={matte ? "#ded6df" : paint("rim")} strokeWidth="1.6"/>
      <rect x="3" y="75" width="94" height="52" rx="16" fill="white" fillOpacity={matte ? .36 : .1} stroke="#fff" strokeOpacity={matte ? .16 : .65}/>
      <g clipPath={paint("inside")}>
        {resolvedFinish === "Jelly" && <path d="M49 76h3v33l4 14H45l4-14Z" fill="#0b0712"/>}
        <rect data-bottle-layer="polish-content" x="6" y="77" width="88" height="47" fill={colorHex} fillOpacity={resolvedFinish === "Jelly" ? material.liquidOpacity * .82 : material.liquidOpacity}/>
        {strength > 0 && <g data-bottle-material-layer="suspended-glitter-particles">
          {BOTTLE_GLITTER.slice(0, Math.ceil((small ? 80 : 230)*Math.sqrt(strength))).map(([cx,cy,r], i) =>
            <circle key={i} cx={cx} cy={cy} r={r} fill={["#fff","#ffda96","#bdefff","#ffd4fd"][i%4]} opacity={.45 + (i%5)*.13}/>)}
        </g>}
        <rect x="6" y="77" width="88" height="47" fill={paint("shade")}/>
        {resolvedFinish === "Jelly" && <path d="M6 80 Q49 82 94 80" stroke="white" opacity=".6"/>}
      </g>
      <path data-bottle-layer="front-reflection" d="M8 99 Q7 79 23 79 H64 M89 83 Q94 88 92 105 M20 125 H78" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity={material.reflectionOpacity}/>
      {!small && <rect x="17" y="106" width="66" height="6" rx="3" fill="white" opacity=".72"/>}
      <svg data-bottle-layer="label" x="12" y="89" width="76" height="23" viewBox={small ? "34 808 1920 438" : "34 808 1920 593"} overflow="hidden">
        <image href="/anitaset-logo-main.png" width="2000" height="2000"/>
      </svg>
    </g>
  </svg>;

  if (onClick) return <button type="button" aria-label={accessibleLabel} title={accessibleLabel} onClick={onClick} className={`polish-bottle-button ${className}`.trim()}>{bottle}</button>;
  return <span role="img" aria-label={accessibleLabel} title={accessibleLabel} className={`polish-bottle-static ${className}`.trim()}>{bottle}</span>;
}
