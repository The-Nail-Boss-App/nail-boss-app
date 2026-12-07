import { useId } from 'react';
export const hardwareCollection = 'Studs, Rivets & Hoops';
export const hardwareNames = ['Dome Stud','Pyramid Stud','Flat-Head Rivet','Hollow Rivet','Open Hoop'];
export const hardwareAssets = hardwareNames.map(name => ({
  id:'hardware-'+name.toLowerCase().replace(/ /g,'-'),name,collection:hardwareCollection,tool:'charm-studio',size:.29,hardware:true,
}));

export function MetalHardware({ name }) {
  const id=useId(), paint='url(#'+id+')', dome=name==='Dome Stud';
  return <g data-hardware={name}><defs>{dome ?
    <radialGradient id={id} cx=".29" cy=".23" r=".82"><stop stopColor="#fff"/><stop offset=".28" stopColor="#c8d1da"/><stop offset=".68" stopColor="#79828f"/><stop offset="1" stopColor="#303844"/></radialGradient> :
    <linearGradient id={id} x2=".7" y2="1"><stop stopColor="#46515b"/><stop offset=".22" stopColor="#f7fcff"/><stop offset=".52" stopColor="#8794a0"/><stop offset=".76" stopColor="#dae0e8"/><stop offset="1" stopColor="#49515b"/></linearGradient>}</defs>
    {dome && <circle r="29" fill={paint}/>}
    {name==='Pyramid Stud' && <g><path d="M-27-24H27L3-3Z" fill="#f3f5f9"/><path d="M27-24V26L3-3Z" fill="#a3afbd"/><path d="M27 26H-27L3-3Z" fill="#556171"/><path d="M-27 26V-24L3-3Z" fill="#c6d1dc"/></g>}
    {name==='Flat-Head Rivet' && <><circle r="29" fill={paint}/><circle r="22" fill="#a5afba" stroke="#616976" strokeWidth="2"/><path d="M-13 2 13-2" stroke="#596270" strokeWidth="3"/></>}
    {name==='Hollow Rivet' && <><circle r="20" fill="none" stroke={paint} strokeWidth="17"/><circle r="11" fill="none" stroke="#545b68" strokeWidth="2"/></>}
    {name==='Open Hoop' && <path d="M17-21a26 26 0 1 0 9 23" stroke={paint} strokeWidth="8" fill="none" strokeLinecap="round"/>}
  </g>;
}
