// Lolo · sistema de marca
// LoloMark / LoloWordmark / LoloLogo / LoloSignal (hero) / LoloAppIcon / LoloPalette
// Estilo: redondo, pastel cálido, minimalista (estilo TikTok/Duolingo)
// La metáfora central: la huella de Caramelo proyectada en el cielo, como
// la señal de Batman, llamando a la comunidad al rescate.

// LoloMark vive también en lolo-screens.jsx; aquí lo repetimos con tamaño
// y opciones extendidas (anillo, sombra, claroscuro).
const LoloBrandMark = ({ size = 80, ring = true, glow = false, dark = false }) => {
  const cream = '#FFF4E0';
  const caramel = '#F4B85A';
  const caramelDeep = '#E08A2E';
  const ringCol = dark ? '#FFD79A' : '#FFE2BC';
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" style={{flexShrink:0, filter: glow ? 'drop-shadow(0 8px 24px rgba(224,138,46,0.55))' : 'none'}}>
      {ring && <circle cx="40" cy="40" r="39" fill={ringCol}/>}
      <circle cx="40" cy="40" r={ring ? 32 : 39} fill={caramel}/>
      <g fill={cream}>
        <circle cx="30" cy="35" r="4.4"/>
        <circle cx="40" cy="30" r="4.4"/>
        <circle cx="50" cy="35" r="4.4"/>
        <circle cx="24.5" cy="44.5" r="3.5"/>
        <circle cx="55.5" cy="44.5" r="3.5"/>
        <path d="M27.5 50 Q40 41 52.5 50 Q57 62 40 62 Q23 62 27.5 50 Z"/>
      </g>
      {/* sonrisa sutil debajo de la huella (toque "tierno") */}
      <path d="M34 56 Q40 60 46 56" stroke={caramelDeep} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.5"/>
    </svg>
  );
};

// Wordmark: "lolo" minúscula, redondeada, con la marca como segunda 'o'
const LoloWordmark = ({ size = 80, color = '#2A1E14' }) => {
  // Compone con tipografía (Nunito 900) + marca embebida como 2da 'o'.
  // Mantenemos la "L" en minúscula para el look amigable.
  return (
    <div style={{
      display:'inline-flex', alignItems:'center', gap: size * 0.06,
      fontFamily:'"Nunito", system-ui, sans-serif', fontWeight:900,
      letterSpacing: -size * 0.04, lineHeight:1,
    }}>
      <span style={{fontSize: size, color}}>lol</span>
      <LoloBrandMark size={size * 0.95} ring={false}/>
    </div>
  );
};

// Lock-up estándar: marca redonda + "lolo" al lado
const LoloLogo = ({ size = 56, color = '#2A1E14' }) => (
  <div style={{display:'inline-flex', alignItems:'center', gap: size * 0.22}}>
    <LoloBrandMark size={size}/>
    <span style={{
      fontFamily:'"Nunito", system-ui, sans-serif', fontWeight:900,
      fontSize: size * 0.78, color, letterSpacing: -size * 0.04, lineHeight:1,
    }}>lolo</span>
  </div>
);

// App icon (cuadrado redondeado, formato store)
const LoloAppIcon = ({ size = 120 }) => (
  <div style={{
    width: size, height: size, borderRadius: size * 0.225,
    background: 'linear-gradient(155deg, #FFE2BC 0%, #F4B85A 60%, #E08A2E 100%)',
    boxShadow: '0 18px 36px rgba(180,100,30,0.32), inset 0 -8px 16px rgba(180,100,30,0.18), inset 0 2px 4px rgba(255,255,255,0.55)',
    display:'flex', alignItems:'center', justifyContent:'center',
    position:'relative', overflow:'hidden',
  }}>
    {/* brillo superior */}
    <div style={{position:'absolute', top:0, left:0, right:0, height:'45%', background:'linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0))'}}/>
    {/* huella crema */}
    <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 60 60" style={{position:'relative'}}>
      <g fill="#FFF4E0">
        <circle cx="22" cy="22" r="5.5"/>
        <circle cx="30" cy="16" r="5.5"/>
        <circle cx="38" cy="22" r="5.5"/>
        <circle cx="17" cy="32" r="4.3"/>
        <circle cx="43" cy="32" r="4.3"/>
        <path d="M19 38 Q30 28 41 38 Q45 50 30 50 Q15 50 19 38 Z"/>
      </g>
    </svg>
  </div>
);

// LoloSignal — la "señal de Lolo" en el cielo (metáfora Bat-signal)
// SVG construido con primitivas: círculos, rectángulos, una bezier para la huella
const LoloSignal = ({ width = 520, height = 360 }) => (
  <svg viewBox="0 0 520 360" width={width} height={height} style={{maxWidth:'100%', display:'block'}}>
    <defs>
      <radialGradient id="lolo-sky" cx="50%" cy="55%" r="80%">
        <stop offset="0%" stopColor="#FFEACB"/>
        <stop offset="55%" stopColor="#FFCFA8"/>
        <stop offset="100%" stopColor="#E89B6B"/>
      </radialGradient>
      <radialGradient id="lolo-halo" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor="#FFF4E0" stopOpacity="0.95"/>
        <stop offset="55%" stopColor="#F4B85A" stopOpacity="0.55"/>
        <stop offset="100%" stopColor="#E08A2E" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="lolo-beam" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFF4E0" stopOpacity="0.0"/>
        <stop offset="55%" stopColor="#FFF4E0" stopOpacity="0.65"/>
        <stop offset="100%" stopColor="#FFF4E0" stopOpacity="0.0"/>
      </linearGradient>
    </defs>

    {/* cielo cálido al atardecer */}
    <rect width="520" height="360" fill="url(#lolo-sky)"/>

    {/* estrellitas suaves */}
    <g fill="#FFF4E0" opacity="0.7">
      <circle cx="70"  cy="50"  r="1.4"/>
      <circle cx="130" cy="30"  r="1"/>
      <circle cx="420" cy="40"  r="1.6"/>
      <circle cx="470" cy="80"  r="1.2"/>
      <circle cx="360" cy="20"  r="1"/>
    </g>

    {/* haz de luz desde la ciudad hacia la señal */}
    <polygon points="230,330 245,150 275,150 290,330" fill="url(#lolo-beam)"/>

    {/* halo radial */}
    <circle cx="260" cy="140" r="120" fill="url(#lolo-halo)"/>

    {/* la señal: círculo crema con anillo caramelo */}
    <circle cx="260" cy="140" r="78" fill="#FFE2BC"/>
    <circle cx="260" cy="140" r="68" fill="#FFF4E0"/>
    <circle cx="260" cy="140" r="68" fill="none" stroke="#F4B85A" strokeWidth="3"/>

    {/* huella en el centro, en caramelo profundo */}
    <g fill="#E08A2E">
      <circle cx="240" cy="124" r="9"/>
      <circle cx="260" cy="112" r="9"/>
      <circle cx="280" cy="124" r="9"/>
      <circle cx="229" cy="146" r="7.5"/>
      <circle cx="291" cy="146" r="7.5"/>
      <path d="M232 154 Q260 138 288 154 Q294 174 260 176 Q226 174 232 154 Z"/>
    </g>
    {/* sonrisa sutil */}
    <path d="M250 168 Q260 174 270 168" stroke="#B5651D" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.45"/>

    {/* skyline silueta de Barranquilla */}
    <path d="M 0 360 L 0 290 L 30 290 L 30 270 L 55 270 L 55 280 L 90 280 L 90 245 L 110 245 L 110 230 L 130 230 L 130 250 L 155 250 L 155 295 L 180 295 L 180 265 L 210 265 L 210 285 L 235 285 L 235 270 L 260 270 L 260 290 L 285 290 L 285 260 L 310 260 L 310 280 L 340 280 L 340 250 L 370 250 L 370 240 L 395 240 L 395 285 L 425 285 L 425 270 L 460 270 L 460 290 L 490 290 L 490 280 L 520 280 L 520 360 Z" fill="#3C2A19"/>

    {/* Catedral Metropolitana de Barranquilla (silueta característica) */}
    <g fill="#3C2A19">
      <rect x="240" y="225" width="40" height="55"/>
      <polygon points="240,225 260,205 280,225"/>
      <rect x="252" y="195" width="16" height="10"/>
      <polygon points="252,195 260,185 268,195"/>
    </g>
    <circle cx="260" cy="240" r="3.5" fill="#F4B85A" opacity="0.85"/>

    {/* ventanas iluminadas */}
    <g fill="#F4B85A" opacity="0.9">
      <rect x="40"  y="275" width="3" height="5"/>
      <rect x="100" y="252" width="3" height="5"/>
      <rect x="165" y="270" width="3" height="5"/>
      <rect x="195" y="270" width="3" height="5"/>
      <rect x="320" y="265" width="3" height="5"/>
      <rect x="380" y="258" width="3" height="5"/>
      <rect x="440" y="278" width="3" height="5"/>
    </g>
  </svg>
);

// Paleta como swatches
const LoloPalette = () => {
  const cols = [
    { name: 'Cream',         hex: '#FFF4E0', text:'#2A1E14', role:'Fondo principal' },
    { name: 'Caramel Light', hex: '#FFE2BC', text:'#2A1E14', role:'Superficies suaves' },
    { name: 'Caramel',       hex: '#F4B85A', text:'#2A1E14', role:'Marca · alegría' },
    { name: 'Caramel Deep',  hex: '#E08A2E', text:'#FFF4E0', role:'Acción primaria' },
    { name: 'Cacao',         hex: '#3C2A19', text:'#FFF4E0', role:'Texto · contraste' },
    { name: 'Honey',         hex: '#F4B400', text:'#2A1E14', role:'Highlight · señal' },
    { name: 'Coral',         hex: '#E84545', text:'#FFFFFF', role:'Crítico · urgencia' },
    { name: 'Mint',          hex: '#2BB673', text:'#FFFFFF', role:'Éxito · rescatado' },
    { name: 'Soft Pink',     hex: '#FFD9D9', text:'#2A1E14', role:'Pastel acento' },
    { name: 'Soft Mint',     hex: '#CFEFDE', text:'#2A1E14', role:'Pastel acento' },
  ];
  return (
    <div style={{display:'grid', gridTemplateColumns:'repeat(5, 1fr)', gap:10}}>
      {cols.map(c => (
        <div key={c.hex} style={{
          aspectRatio:'1 / 1.2', borderRadius:14, background:c.hex, color:c.text,
          padding:10, display:'flex', flexDirection:'column', justifyContent:'space-between',
          fontFamily:'"Nunito", system-ui, sans-serif',
          boxShadow:'0 4px 14px rgba(180,100,30,0.10)',
        }}>
          <div style={{fontSize:11, fontWeight:900, lineHeight:1.1}}>{c.name}</div>
          <div>
            <div style={{fontSize:10, opacity:0.75, lineHeight:1.2, marginBottom:2}}>{c.role}</div>
            <div style={{fontSize:10, fontWeight:900, letterSpacing:0.4}}>{c.hex}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

// Typography spec
const LoloType = () => (
  <div style={{display:'flex', flexDirection:'column', gap:14}}>
    {[
      { sample:'Yo lo rescato',  font:'Nunito',  w:900, s:42, role:'Display · botones hero · titulares' },
      { sample:'Bienvenidos a Lolo',  font:'Nunito',  w:800, s:26, role:'H1 · pantalla' },
      { sample:'Lolo te acompaña paso a paso',  font:'Nunito',  w:700, s:18, role:'H2 · sección' },
      { sample:'Catedral Metropolitana, Barranquilla',  font:'Nunito',  w:600, s:14, role:'Body · 14px' },
      { sample:'REPORTADO POR · ETIQUETAS UI',  font:'Nunito',  w:900, s:11, role:'Etiqueta · uppercase 0.6 letter-spacing' },
    ].map((r, i) => (
      <div key={i} style={{padding:14, borderRadius:14, background:'#FFFFFF', boxShadow:'0 4px 14px rgba(180,100,30,0.08)'}}>
        <div style={{
          fontFamily:`"${r.font}", system-ui, sans-serif`, fontWeight:r.w,
          fontSize:r.s, lineHeight:1.1, color:'#2A1E14',
          letterSpacing: r.s > 30 ? -1 : 0,
          textTransform: r.role.includes('uppercase') ? 'uppercase' : 'none',
        }}>{r.sample}</div>
        <div style={{marginTop:6, fontSize:11, fontWeight:700, color:'#7A6650', letterSpacing:0.3}}>{r.font} {r.w} · {r.s}px · {r.role}</div>
      </div>
    ))}
  </div>
);

Object.assign(window, {
  LoloBrandMark, LoloWordmark, LoloLogo, LoloAppIcon, LoloSignal, LoloPalette, LoloType,
});
