// Lolo — pantallas simplificadas del flujo fundamental
// 1. Mapa con pins en vivo (entrada)
// 2. Cámara abierta con geolocalización (al pulsar +)
// 3. Reportar avistamiento (revisar foto + urgencia + descripción)
// 4. Detalle del can · "Yo lo rescato"
// 5. Rescate activo: IA chatbot + Planner
// 6. Seguimiento de evolución + cierre del ciclo

// ────────────────────────────────────────────────────────────
// Tema único cálido — inspirado en la raza CARAMELO
// ────────────────────────────────────────────────────────────
const LOLO_T = {
  bg: '#FFF4E0',
  surface: '#FFFFFF',
  surfaceAlt: '#FFE9C2',
  surfaceDeep: '#3C2A19',
  text: '#2A1E14',
  textSoft: '#7A6650',
  textOnDark: '#FFF4E0',
  primary: '#E08A2E',      // caramelo
  primaryDeep: '#B5651D',
  primarySoft: '#FFE2BC',
  accent: '#F4B400',       // miel
  danger: '#E84545',
  dangerSoft: '#FFD9D9',
  success: '#2BB673',
  successSoft: '#CFEFDE',
  pastelPink: '#FFD9D9',
  pastelMint: '#CFEFDE',
  pastelSky: '#D6E9F7',
  border: '#F0DEB8',
  borderSoft: '#FAEDD2',
  shadow: '0 10px 30px rgba(180,100,30,0.12)',
  shadowSm: '0 4px 14px rgba(180,100,30,0.08)',
  radius: 24,
  radiusSm: 14,
  fontHead: '"Nunito", system-ui, sans-serif',
  fontBody: '"Nunito", system-ui, sans-serif',
};

// ────────────────────────────────────────────────────────────
// Iconos extra (sin emojis en toda la UI)
// ────────────────────────────────────────────────────────────
const LoloIco = ({ name, size = 20, color = 'currentColor', sw = 2 }) => {
  const paths = {
    hand:    <><path d="M9 11V5.5a1.25 1.25 0 012.5 0V11"/><path d="M11.5 11V4a1.25 1.25 0 012.5 0v7"/><path d="M14 11V5a1.25 1.25 0 012.5 0v8c0 3.8-2.4 6-6 6s-6-2.2-6-6v-2a1.25 1.25 0 012.5 0v1"/></>,
    flag:    <><path d="M5 21V4"/><path d="M5 4h12l-2.5 4 2.5 4H5"/></>,
    flip:    <><path d="M3 7a8 8 0 0114-3l3 3"/><path d="M21 17a8 8 0 01-14 3l-3-3"/><path d="M17 4h3V1M7 20H4v3"/></>,
    gallery: <><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="1.6"/><path d="M3 17l5-4 4 3 4-4 5 5"/></>,
    list:    <><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M8 9h8M8 13h8M8 17h5"/></>,
    sparkle: <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/></>,
    rays:    <><circle cx="12" cy="12" r="2.5"/><path d="M16 8a5 5 0 010 8M8 16a5 5 0 010-8"/><path d="M19 5a10 10 0 010 14M5 19a10 10 0 010-14"/></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
      {paths[name] || null}
    </svg>
  );
};

// ────────────────────────────────────────────────────────────
// Marca Lolo — round mark + wordmark (para headers)
// ────────────────────────────────────────────────────────────
const LoloMark = ({ size = 40, beam = false }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink:0}}>
    {beam && <circle cx="32" cy="32" r="31" fill="#FFE2BC"/>}
    <circle cx="32" cy="32" r="26" fill="#F4B85A"/>
    <g fill="#FFF4E0">
      <circle cx="24" cy="28" r="3.6"/>
      <circle cx="32" cy="23.5" r="3.6"/>
      <circle cx="40" cy="28" r="3.6"/>
      <circle cx="19.5" cy="36" r="2.8"/>
      <circle cx="44.5" cy="36" r="2.8"/>
      <path d="M22 40 Q32 32 42 40 Q46 50 32 50 Q18 50 22 40 Z"/>
    </g>
  </svg>
);

// Datos mock — Barranquilla, sector Catedral Metropolitana / El Prado
const LOLO_PINS = [
  { id: 'p1', name: 'Sin nombre', photo: 'https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=300&q=80', lat: 36, lng: 28, ago: '4 min',  dist: '180 m',  critical: true,  reporter: 'María J.',  raisedHands: 0, addr: 'Cra 46 #53-15 · Catedral' },
  { id: 'p2', name: 'Caramelo',   photo: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=300&q=80', lat: 58, lng: 60, ago: '17 min', dist: '320 m',  critical: false, reporter: 'Andrés P.', raisedHands: 1, addr: 'Plaza de la Paz · El Prado' },
  { id: 'p3', name: 'Sin nombre', photo: 'https://images.unsplash.com/photo-1568572933382-74d440642117?w=300&q=80', lat: 74, lng: 20, ago: '32 min', dist: '1.1 km', critical: false, reporter: 'Luis F.',    raisedHands: 0, addr: 'Cll 72 · Alto Prado'    },
  { id: 'p4', name: 'Sin nombre', photo: 'https://images.unsplash.com/photo-1546238232-20216dec9f72?w=300&q=80', lat: 22, lng: 76, ago: '1 h',    dist: '2.3 km', critical: false, reporter: 'Sofía M.',  raisedHands: 0, addr: 'Vía 40 · Las Flores'    },
];

// ────────────────────────────────────────────────────────────
// Map canvas reutilizable (calles del centro de Barranquilla)
// ────────────────────────────────────────────────────────────
const LoloMap = ({ youAt = { x: 50, y: 70 }, pins = LOLO_PINS, selected, onSelect, showRoute = false }) => {
  const t = LOLO_T;
  return (
    <div style={{position:'absolute', inset:0, background:'#FFF1D0', overflow:'hidden'}}>
      {/* Plaza de la Paz (parque) */}
      <div style={{position:'absolute', top:'8%', left:'4%', width:'30%', height:'24%', background:'#D8EBC3', borderRadius:'42% 58% 50% 50%'}}/>
      <div style={{position:'absolute', top:'14%', left:'10%', width:8, height:8, borderRadius:4, background:'#7BAF55'}}/>
      <div style={{position:'absolute', top:'22%', left:'20%', width:10, height:10, borderRadius:5, background:'#6CA248'}}/>
      <div style={{position:'absolute', top:'26%', left:'14%', width:7, height:7, borderRadius:4, background:'#7BAF55'}}/>
      {/* Río Magdalena al sur-este */}
      <div style={{position:'absolute', bottom:'-4%', right:'-8%', width:'48%', height:'26%', background:'#CFE3F7', borderRadius:'50% 0 30% 40%', transform:'rotate(-9deg)'}}/>
      {/* Calles horizontales (53, 54, 72, 76, 84) */}
      {[12, 28, 46, 64, 82].map(y => (
        <div key={'h'+y} style={{position:'absolute', left:0, right:0, top:`${y}%`, height:9, background:'#fff'}}/>
      ))}
      {/* Carreras verticales (43, 46, 51, 53, 64) */}
      {[14, 34, 54, 74, 92].map(x => (
        <div key={'v'+x} style={{position:'absolute', top:0, bottom:0, left:`${x}%`, width:8, background:'#fff'}}/>
      ))}
      {/* Bloques residenciales */}
      {[
        [38, 36, 13, 9],[55, 38, 16, 8],[78, 14, 12, 11],[16, 50, 16, 12],[38, 52, 14, 10],[58, 50, 14, 12],[78, 50, 12, 12],
        [16, 70, 14, 10],[40, 70, 12, 10],[58, 72, 14, 8],[78, 70, 10, 10],
      ].map(([x,y,w,h], i) => (
        <div key={i} style={{position:'absolute', left:`${x}%`, top:`${y}%`, width:`${w}%`, height:`${h}%`, background:'#FCE3AC', borderRadius:5}}/>
      ))}
      {/* Catedral Metropolitana — bloque destacado */}
      <div style={{position:'absolute', top:'34%', left:'42%', width:14, height:18, transform:'translate(-50%,-50%)', display:'flex', flexDirection:'column', alignItems:'center', pointerEvents:'none'}}>
        <div style={{width:0, height:0, borderLeft:'7px solid transparent', borderRight:'7px solid transparent', borderBottom:`12px solid ${t.primaryDeep}`}}/>
        <div style={{width:14, height:8, background:t.primaryDeep, borderRadius:'0 0 2px 2px'}}/>
      </div>
      <div style={{position:'absolute', top:'30%', left:'42%', transform:'translateX(-50%)', fontSize:8, fontWeight:900, color:t.primaryDeep, letterSpacing:0.3, textTransform:'uppercase', whiteSpace:'nowrap'}}>Catedral</div>
      {/* tú */}
      <div style={{position:'absolute', top:`${youAt.y}%`, left:`${youAt.x}%`, transform:'translate(-50%,-50%)', zIndex:1}}>
        <div style={{width:50, height:50, borderRadius:25, background:`${t.primary}33`, animation:'rpPulse 2.2s ease-out infinite'}}/>
        <div style={{position:'absolute', top:15, left:15, width:20, height:20, borderRadius:10, background:t.primary, border:'3px solid #fff', boxShadow:'0 2px 6px rgba(0,0,0,0.25)'}}/>
      </div>
      {/* ruta */}
      {showRoute && (
        <svg style={{position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none'}}>
          <path d={`M ${youAt.x}% ${youAt.y}% Q ${(youAt.x+pins[0].lng)/2}% ${(youAt.y+pins[0].lat)/2 - 10}%, ${pins[0].lng}% ${pins[0].lat}%`}
                stroke={t.primary} strokeWidth="3" strokeDasharray="6 6" fill="none" strokeLinecap="round"/>
        </svg>
      )}
      {/* pins */}
      {pins.map(p => {
        const sel = p.id === selected;
        const size = sel ? 56 : 44;
        const color = p.critical ? t.danger : t.primary;
        return (
          <div key={p.id} onClick={() => onSelect && onSelect(p.id)} style={{
            position:'absolute', top:`${p.lat}%`, left:`${p.lng}%`,
            transform:'translate(-50%,-100%)', cursor:'pointer', zIndex: sel?5:2,
          }}>
            {p.critical && (
              <div style={{
                position:'absolute', bottom:-2, left:'50%', transform:'translateX(-50%)',
                width:size+18, height:size+18, borderRadius:'50%',
                background:color, opacity:0.25, animation:'rpPulse 1.8s ease-out infinite',
              }}/>
            )}
            <div style={{
              width:size, height:size, borderRadius:'50% 50% 50% 10%',
              transform:'rotate(45deg)', background:color, border:'3px solid #fff',
              boxShadow:`0 6px 14px ${color}77, 0 2px 4px rgba(0,0,0,0.2)`,
              display:'flex', alignItems:'center', justifyContent:'center',
            }}>
              <div style={{
                width:size-14, height:size-14, borderRadius:'50%',
                background:`url(${p.photo}) center/cover`,
                transform:'rotate(-45deg)',
              }}/>
            </div>
            {p.raisedHands > 0 && (
              <div style={{
                position:'absolute', top:-6, right:-6,
                width:22, height:22, borderRadius:11, background:t.accent,
                border:'2px solid #fff', display:'flex', alignItems:'center', justifyContent:'center',
              }}>
                <LoloIco name="hand" size={12} color={t.text} sw={2.2}/>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// Header
// ────────────────────────────────────────────────────────────
const LoloHeader = ({ title, sub, right, onBack, dark = false }) => {
  const t = LOLO_T;
  const fg = dark ? t.textOnDark : t.text;
  const sfg = dark ? 'rgba(255,244,224,0.7)' : t.textSoft;
  return (
    <div style={{display:'flex', alignItems:'center', gap:12, padding:'10px 14px'}}>
      {onBack ? (
        <button onClick={onBack} style={{
          width:40, height:40, borderRadius:20, border:'none', cursor:'pointer',
          background: dark ? 'rgba(255,255,255,0.12)' : t.surface, color: fg,
          boxShadow: dark ? 'none' : t.shadowSm,
          display:'flex', alignItems:'center', justifyContent:'center',
        }}><RPIcon name="arrowLeft" size={18} color={fg}/></button>
      ) : (
        <LoloMark size={40}/>
      )}
      <div style={{flex:1, minWidth:0}}>
        <div style={{fontFamily:t.fontHead, fontSize:18, fontWeight:900, color:fg, letterSpacing:-0.5, lineHeight:1.1}}>{title}</div>
        {sub && <div style={{fontSize:11.5, color:sfg, marginTop:2, display:'flex', alignItems:'center', gap:4}}>{sub}</div>}
      </div>
      {right}
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 1 · Mapa (entrada al app)
// ────────────────────────────────────────────────────────────
const LoloScreenMap = () => {
  const t = LOLO_T;
  const [selected, setSelected] = React.useState('p1');
  const sel = LOLO_PINS.find(p => p.id === selected);
  return (
    <div style={{position:'absolute', inset:0, background:t.bg, color:t.text, fontFamily:t.fontBody}}>
      <LoloMap selected={selected} onSelect={setSelected}/>

      {/* Header flotante */}
      <div style={{position:'absolute', top:0, left:0, right:0, padding:'8px 10px 14px',
        background:`linear-gradient(180deg, ${t.bg} 30%, ${t.bg}00 100%)`, zIndex:3}}>
        <LoloHeader
          title="lolo"
          sub={<><RPIcon name="location" size={11}/> Barranquilla · El Prado · 4 activos cerca</>}
          right={
            <button style={{width:40, height:40, borderRadius:20, border:'none', background:t.surface, boxShadow:t.shadowSm, cursor:'pointer', position:'relative', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name="bell" size={17} color={t.text}/>
              <div style={{position:'absolute', top:8, right:8, width:9, height:9, borderRadius:5, background:t.danger, border:'2px solid #fff'}}/>
            </button>
          }
        />
      </div>

      {/* Chip leyenda */}
      <div style={{position:'absolute', top:74, left:14, right:14, display:'flex', gap:8, zIndex:3, flexWrap:'wrap'}}>
        <div style={{padding:'7px 12px', borderRadius:99, background:t.surface, boxShadow:t.shadowSm, display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:800}}>
          <span style={{width:8, height:8, borderRadius:4, background:t.danger}}/> 1 crítico
        </div>
        <div style={{padding:'7px 12px', borderRadius:99, background:t.surface, boxShadow:t.shadowSm, display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:800}}>
          <span style={{width:8, height:8, borderRadius:4, background:t.primary}}/> 3 reportados
        </div>
        <div style={{padding:'7px 12px', borderRadius:99, background:t.surface, boxShadow:t.shadowSm, display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:800}}>
          <LoloIco name="hand" size={13} color={t.text} sw={2.4}/> 1 en rescate
        </div>
      </div>

      {/* Tarjeta del pin seleccionado */}
      <div style={{position:'absolute', left:14, right:14, bottom:120, background:t.surface, borderRadius:t.radius, padding:14, boxShadow:t.shadow, zIndex:4}}>
        <div style={{display:'flex', alignItems:'center', gap:12}}>
          <div style={{width:60, height:60, borderRadius:16, background:`url(${sel.photo}) center/cover`, flexShrink:0, boxShadow:`0 0 0 3px ${sel.critical?t.danger:t.primary}33`}}/>
          <div style={{flex:1, minWidth:0}}>
            <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:2}}>
              <span style={{fontFamily:t.fontHead, fontSize:17, fontWeight:900}}>{sel.name}</span>
              {sel.critical && <span style={{padding:'3px 8px', borderRadius:99, background:t.danger, color:'#fff', fontSize:10, fontWeight:900, letterSpacing:0.5}}>CRÍTICO</span>}
            </div>
            <div style={{fontSize:12, color:t.textSoft, display:'flex', alignItems:'center', gap:4}}>
              <RPIcon name="location" size={11}/> {sel.addr}
            </div>
            <div style={{fontSize:11.5, color:t.textSoft, marginTop:3}}>a {sel.dist} · hace {sel.ago} · <b style={{color:t.text}}>{sel.reporter}</b></div>
          </div>
        </div>
        <button style={{
          marginTop:12, width:'100%', height:48, borderRadius:24, border:'none', cursor:'pointer',
          background:t.surfaceDeep, color:'#fff',
          fontFamily:t.fontHead, fontSize:15, fontWeight:900,
          display:'flex', alignItems:'center', justifyContent:'center', gap:8,
        }}>
          Ver detalle <RPIcon name="arrow" size={17} color="#fff"/>
        </button>
      </div>

      {/* Botón + grande para abrir cámara */}
      <div style={{position:'absolute', bottom:30, left:0, right:0, display:'flex', flexDirection:'column', alignItems:'center', gap:8, zIndex:5}}>
        <button style={{
          width:76, height:76, borderRadius:38, border:'4px solid #fff',
          background: t.primary, color:'#fff', cursor:'pointer',
          boxShadow: `0 14px 28px ${t.primary}99`,
          display:'flex', alignItems:'center', justifyContent:'center',
          animation: 'rpWiggle 3.5s ease-in-out infinite',
        }}>
          <RPIcon name="plus" size={36} color="#fff" strokeWidth={3.2}/>
        </button>
        <div style={{fontSize:11, color:t.textSoft, fontWeight:800, letterSpacing:0.5, textTransform:'uppercase'}}>
          Reportar un can
        </div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 2 · Cámara con geolocalización en vivo
// ────────────────────────────────────────────────────────────
const LoloScreenCamera = () => {
  const t = LOLO_T;
  return (
    <div style={{position:'absolute', inset:0, background:'#000', color:'#fff', fontFamily:t.fontBody}}>
      <div style={{
        position:'absolute', inset:0,
        background:`url(https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=900&q=80) center/cover`,
      }}/>
      <div style={{position:'absolute', top:0, left:0, right:0, height:200, background:'linear-gradient(180deg, rgba(0,0,0,0.65), rgba(0,0,0,0))'}}/>
      <div style={{position:'absolute', top:0, left:0, right:0, padding:'10px 14px', display:'flex', alignItems:'center', gap:10, zIndex:3}}>
        <button style={{width:40, height:40, borderRadius:20, border:'none', background:'rgba(0,0,0,0.4)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
          <RPIcon name="close" size={18} color="#fff"/>
        </button>
        <div style={{flex:1}}/>
        <button style={{width:40, height:40, borderRadius:20, border:'none', background:'rgba(0,0,0,0.4)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
          <RPIcon name="bolt" size={18} color="#fff"/>
        </button>
      </div>

      {/* GPS pill viva — Catedral Metropolitana */}
      <div style={{
        position:'absolute', top:64, left:'50%', transform:'translateX(-50%)',
        padding:'8px 14px 8px 10px', borderRadius:99,
        background:'rgba(0,0,0,0.55)', color:'#fff', backdropFilter:'blur(8px)',
        display:'flex', alignItems:'center', gap:8, zIndex:3,
        fontSize:13, fontWeight:800,
      }}>
        <div style={{width:18, height:18, borderRadius:9, background:t.success, display:'flex', alignItems:'center', justifyContent:'center'}}>
          <div style={{width:7, height:7, borderRadius:4, background:'#fff', animation:'rpBlink 1.2s infinite'}}/>
        </div>
        <RPIcon name="location" size={14} color="#fff"/>
        <span>Cra 46 #53-15 · Catedral Metropolitana</span>
      </div>

      <div style={{
        position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
        width:240, height:240, pointerEvents:'none', zIndex:2,
      }}>
        {[[0,0],[1,0],[0,1],[1,1]].map(([rx,ry], i) => (
          <div key={i} style={{
            position:'absolute',
            top: ry?'auto':0, bottom: ry?0:'auto', left: rx?'auto':0, right: rx?0:'auto',
            width:34, height:34,
            borderTop: ry===0?'3px solid #fff':'none', borderBottom: ry===1?'3px solid #fff':'none',
            borderLeft: rx===0?'3px solid #fff':'none', borderRight: rx===1?'3px solid #fff':'none',
            borderRadius: rx===0&&ry===0?'10px 0 0 0' : rx===1&&ry===0?'0 10px 0 0' : rx===0&&ry===1?'0 0 0 10px' : '0 0 10px 0',
            opacity:0.85,
          }}/>
        ))}
      </div>

      <div style={{position:'absolute', bottom:0, left:0, right:0, padding:'18px 14px 24px',
        background:'linear-gradient(0deg, rgba(0,0,0,0.7), rgba(0,0,0,0))', zIndex:3}}>
        <div style={{textAlign:'center', fontSize:13, opacity:0.9, marginBottom:14, lineHeight:1.4}}>
          La ubicación se registra<br/><b>automáticamente</b> con la foto
        </div>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-around'}}>
          <button style={{width:48, height:48, borderRadius:14, border:'none', background:'rgba(255,255,255,0.18)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
            <LoloIco name="gallery" size={20} color="#fff"/>
          </button>
          <button style={{
            width:84, height:84, borderRadius:42, border:'5px solid #fff', cursor:'pointer',
            background:'transparent', padding:4,
          }}>
            <div style={{width:'100%', height:'100%', borderRadius:'50%', background:'#fff'}}/>
          </button>
          <button style={{width:48, height:48, borderRadius:14, border:'none', background:'rgba(255,255,255,0.18)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
            <LoloIco name="flip" size={20} color="#fff"/>
          </button>
        </div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 3 · Reportar avistamiento
// ────────────────────────────────────────────────────────────
const LoloScreenReport = () => {
  const t = LOLO_T;
  const [urgency, setUrgency] = React.useState('critico');
  const [species, setSpecies] = React.useState('perro');
  const URG = [
    { k:'critico',     dot:t.danger,    label:'Crítico',  sub:'Herido / peligro' },
    { k:'urgente',     dot:t.accent,    label:'Urgente',  sub:'Solo / hambriento' },
    { k:'observacion', dot:t.success,   label:'Observar', sub:'Parece bien' },
  ];
  return (
    <div style={{position:'absolute', inset:0, background:t.bg, color:t.text, fontFamily:t.fontBody, overflow:'auto'}}>
      <LoloHeader
        onBack={() => {}}
        title="Reportar avistamiento"
        sub={<span>Paso 2 de 3</span>}
      />
      <div style={{padding:'0 14px 110px'}}>
        {/* Foto */}
        <div style={{height:240, borderRadius:t.radius, background:`url(https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=800&q=80) center/cover`, position:'relative', marginBottom:14, boxShadow:t.shadowSm}}>
          <div style={{position:'absolute', inset:0, borderRadius:t.radius, boxShadow:`inset 0 0 0 3px ${t.primary}`, pointerEvents:'none'}}/>
          <div style={{position:'absolute', bottom:10, left:10, padding:'6px 12px', background:'rgba(0,0,0,0.55)', borderRadius:99, color:'#fff', fontSize:12, fontWeight:800, display:'flex', alignItems:'center', gap:6, backdropFilter:'blur(6px)'}}>
            <RPIcon name="checkCircle" size={14} color={t.success}/> Foto lista
          </div>
          <button style={{position:'absolute', top:10, right:10, width:36, height:36, borderRadius:18, background:'rgba(0,0,0,0.55)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
            <RPIcon name="camera" size={16} color="#fff"/>
          </button>
        </div>

        {/* Urgencia */}
        <div style={{marginBottom:14}}>
          <div style={{fontFamily:t.fontHead, fontSize:12, fontWeight:900, color:t.textSoft, textTransform:'uppercase', letterSpacing:0.6, marginBottom:8}}>¿Qué tan urgente?</div>
          <div style={{display:'flex', gap:8}}>
            {URG.map(o => {
              const on = urgency === o.k;
              return (
                <button key={o.k} onClick={() => setUrgency(o.k)} style={{
                  flex:1, padding:'12px 8px', borderRadius:t.radiusSm,
                  background: on ? o.dot : t.surface,
                  color: on ? '#fff' : t.text,
                  border: on ? 'none' : `2px solid ${t.border}`,
                  cursor:'pointer', fontFamily:t.fontHead,
                  display:'flex', flexDirection:'column', alignItems:'center', gap:3,
                  boxShadow: on ? `0 6px 16px ${o.dot}55` : 'none',
                }}>
                  <span style={{width:10, height:10, borderRadius:5, background: on?'#fff':o.dot}}/>
                  <span style={{fontSize:13, fontWeight:900, marginTop:2}}>{o.label}</span>
                  <span style={{fontSize:10, fontWeight:700, opacity: on ? 0.9 : 0.6}}>{o.sub}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Especie */}
        <div style={{marginBottom:14}}>
          <div style={{fontFamily:t.fontHead, fontSize:12, fontWeight:900, color:t.textSoft, textTransform:'uppercase', letterSpacing:0.6, marginBottom:8}}>Especie</div>
          <div style={{display:'flex', gap:8}}>
            {[
              { k:'perro', label:'Perro', icon:'paw' },
              { k:'gato',  label:'Gato',  icon:'paw' },
              { k:'otro',  label:'Otro',  icon:'eye' },
            ].map(s => {
              const on = species === s.k;
              return (
                <button key={s.k} onClick={() => setSpecies(s.k)} style={{
                  flex:1, padding:'12px', borderRadius:t.radiusSm,
                  background: on ? t.primary : t.surface,
                  color: on ? '#fff' : t.text,
                  border: on ? 'none' : `2px solid ${t.border}`,
                  cursor:'pointer', fontFamily:t.fontHead, fontSize:13.5, fontWeight:800,
                  display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                  boxShadow: on ? `0 6px 16px ${t.primary}55` : 'none',
                }}>
                  <RPIcon name={s.icon} size={15} color={on?'#fff':t.text}/>
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ubicación auto-detectada */}
        <div style={{padding:'12px 14px', background:t.surface, borderRadius:t.radiusSm, display:'flex', alignItems:'center', gap:10, marginBottom:14, boxShadow:t.shadowSm}}>
          <div style={{width:40, height:40, borderRadius:20, background:t.primarySoft, display:'flex', alignItems:'center', justifyContent:'center'}}>
            <RPIcon name="location" size={18} color={t.primaryDeep}/>
          </div>
          <div style={{flex:1, minWidth:0}}>
            <div style={{fontSize:10.5, color:t.textSoft, fontWeight:900, textTransform:'uppercase', letterSpacing:0.6}}>Ubicación detectada</div>
            <div style={{fontSize:13.5, fontWeight:800, color:t.text}}>Cra 46 #53-15 · Catedral Metropolitana</div>
            <div style={{fontSize:11.5, color:t.textSoft}}>Barranquilla, Atlántico</div>
          </div>
          <RPIcon name="check" size={20} color={t.success}/>
        </div>

        {/* Descripción */}
        <div style={{padding:'12px 14px', background:t.surface, borderRadius:t.radiusSm, marginBottom:14, boxShadow:t.shadowSm}}>
          <div style={{fontSize:10.5, color:t.textSoft, fontWeight:900, textTransform:'uppercase', letterSpacing:0.6, marginBottom:6}}>Descripción</div>
          <div style={{fontSize:14, color:t.text, lineHeight:1.4}}>
            Perrito mestizo color caramelo, cojea de la pata trasera…
            <span style={{display:'inline-block', width:2, height:14, background:t.primary, verticalAlign:'middle', marginLeft:2, animation:'rpBlink 0.8s infinite'}}/>
          </div>
          <div style={{marginTop:10, display:'flex', gap:6, flexWrap:'wrap'}}>
            {[
              { tag:'Herido', on:true },
              { tag:'Asustado', on:false },
              { tag:'Flaco', on:false },
              { tag:'Con collar', on:false },
              { tag:'Perdido', on:false },
            ].map(({tag, on}) => (
              <button key={tag} style={{
                padding:'5px 10px', borderRadius:99,
                background: on ? t.danger : t.surfaceAlt,
                color: on ? '#fff' : t.text,
                border:'none', cursor:'pointer',
                fontFamily:t.fontHead, fontSize:11, fontWeight:800,
              }}>{tag}</button>
            ))}
          </div>
        </div>

        {/* Tip */}
        <div style={{padding:12, borderRadius:t.radiusSm, background:`${t.accent}33`, display:'flex', gap:10, alignItems:'flex-start'}}>
          <div style={{width:28, height:28, borderRadius:14, background:t.accent, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>
            <RPIcon name="bolt" size={15} color={t.text}/>
          </div>
          <div style={{fontSize:12.5, color:t.text, lineHeight:1.4}}>
            <b>Tip de Lolo:</b> los reportes con foto y zona precisa se rescatan <b>3× más rápido</b>.
          </div>
        </div>
      </div>

      {/* CTA fijo */}
      <div style={{position:'absolute', bottom:0, left:0, right:0, padding:14, background:`${t.surface}f0`, backdropFilter:'blur(10px)', borderTop:`1px solid ${t.border}`}}>
        <button style={{
          width:'100%', height:54, borderRadius:27, border:'none', cursor:'pointer',
          background: t.danger, color:'#fff',
          fontFamily:t.fontHead, fontSize:15.5, fontWeight:900,
          boxShadow: `0 10px 22px ${t.danger}77`,
          display:'flex', alignItems:'center', justifyContent:'center', gap:8,
        }}>
          <RPIcon name="send" size={17} color="#fff"/>
          Encender la señal · publicar
        </button>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 4 · Detalle con CTA "Yo lo rescato"
// ────────────────────────────────────────────────────────────
const LoloScreenDetail = () => {
  const t = LOLO_T;
  const c = LOLO_PINS[0];
  return (
    <div style={{position:'absolute', inset:0, background:t.bg, color:t.text, fontFamily:t.fontBody, overflow:'auto'}}>
      <div style={{position:'relative', height:300, background:`url(${c.photo}) center/cover`}}>
        <div style={{position:'absolute', inset:0, background:`linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0) 40%, ${t.bg} 100%)`}}/>
        <div style={{position:'absolute', top:0, left:0, right:0, padding:'10px 14px', display:'flex', alignItems:'center', gap:10}}>
          <button style={{width:40, height:40, borderRadius:20, border:'none', background:'rgba(0,0,0,0.4)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
            <RPIcon name="arrowLeft" size={18} color="#fff"/>
          </button>
          <div style={{flex:1}}/>
          <button style={{width:40, height:40, borderRadius:20, border:'none', background:'rgba(0,0,0,0.4)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(6px)'}}>
            <RPIcon name="share" size={17} color="#fff"/>
          </button>
        </div>
        <div style={{position:'absolute', top:14, left:'50%', transform:'translateX(-50%)', padding:'5px 12px', borderRadius:99, background:t.danger, color:'#fff', display:'flex', alignItems:'center', gap:6}}>
          <div style={{width:6, height:6, borderRadius:3, background:'#fff', animation:'rpBlink 1.2s infinite'}}/>
          <span style={{fontFamily:t.fontHead, fontSize:11, fontWeight:900, letterSpacing:0.8}}>EN VIVO · 32 viendo</span>
        </div>
      </div>

      <div style={{padding:'0 16px 110px', marginTop:-50, position:'relative'}}>
        <div style={{background:t.surface, borderRadius:t.radius, padding:16, boxShadow:t.shadow}}>
          <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:6}}>
            <h1 style={{margin:0, fontFamily:t.fontHead, fontSize:26, fontWeight:900, letterSpacing:-0.5}}>{c.name}</h1>
            <span style={{padding:'3px 9px', borderRadius:99, background:t.danger, color:'#fff', fontSize:10, fontWeight:900, letterSpacing:0.5}}>CRÍTICO</span>
          </div>
          <div style={{fontSize:13, color:t.textSoft, display:'flex', alignItems:'center', gap:6, marginBottom:10}}>
            <RPIcon name="location" size={13}/> {c.addr} · a {c.dist} · hace {c.ago}
          </div>
          <p style={{margin:'0 0 12px', fontSize:14.5, lineHeight:1.5}}>
            Perrito mestizo color caramelo, cojea de la pata trasera. Está junto al parque de la Catedral, asustado pero se deja acercar.
          </p>
          <div style={{display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:t.surfaceAlt, borderRadius:t.radiusSm}}>
            <RPAvatar src="https://i.pravatar.cc/80?img=47" size={36} theme={t}/>
            <div style={{flex:1}}>
              <div style={{fontSize:10.5, color:t.textSoft, fontWeight:900, letterSpacing:0.4, textTransform:'uppercase'}}>Reportado por</div>
              <div style={{fontSize:14, fontWeight:800}}>{c.reporter}</div>
            </div>
          </div>
        </div>

        <div style={{marginTop:14, background:t.surface, borderRadius:t.radius, padding:14, boxShadow:t.shadow}}>
          <div style={{fontFamily:t.fontHead, fontSize:14, fontWeight:900, marginBottom:10, display:'flex', alignItems:'center', gap:6}}>
            <RPIcon name="location" size={16} color={t.primary}/> Ubicación exacta
          </div>
          <div style={{height:120, borderRadius:t.radiusSm, position:'relative', overflow:'hidden'}}>
            <LoloMap pins={[{...c, lat:42, lng:50, critical:true}]} youAt={{x:50, y:78}} showRoute={true}/>
          </div>
        </div>

        <div style={{marginTop:14, background:t.surface, borderRadius:t.radius, padding:14, boxShadow:t.shadow, display:'flex', alignItems:'center', gap:12}}>
          <div style={{display:'flex'}}>
            {[47, 12, 25, 33].map((id, i) => (
              <div key={id} style={{marginLeft: i===0?0:-10}}>
                <RPAvatar src={`https://i.pravatar.cc/60?img=${id}`} size={32} border={t.surface} theme={t}/>
              </div>
            ))}
          </div>
          <div style={{flex:1, fontSize:13, lineHeight:1.4}}>
            <b>32 personas</b> de El Prado<br/>
            están viendo este caso
          </div>
        </div>
      </div>

      <div style={{position:'absolute', bottom:0, left:0, right:0, padding:14, background:`${t.surface}f0`, backdropFilter:'blur(10px)', borderTop:`1px solid ${t.border}`}}>
        <button style={{
          width:'100%', height:58, borderRadius:29, border:'none', cursor:'pointer',
          background: t.primary, color:'#fff',
          fontFamily:t.fontHead, fontSize:16.5, fontWeight:900,
          boxShadow: `0 10px 24px ${t.primary}88`,
          display:'flex', alignItems:'center', justifyContent:'center', gap:10,
        }}>
          <LoloIco name="hand" size={22} color="#fff" sw={2.4}/>
          Yo lo rescato
        </button>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 5 · Rescate activo: IA chatbot + planner
// ────────────────────────────────────────────────────────────
const LoloChatBubble = ({ from, children, photo, time }) => {
  const t = LOLO_T;
  const mine = from === 'me';
  return (
    <div style={{display:'flex', justifyContent: mine?'flex-end':'flex-start', marginBottom:10}}>
      {!mine && (
        <div style={{flexShrink:0, marginRight:8}}>
          <LoloMark size={30}/>
        </div>
      )}
      <div style={{
        maxWidth:'78%',
        padding: photo?6:'10px 13px',
        borderRadius: mine ? '18px 18px 4px 18px' : '4px 18px 18px 18px',
        background: mine ? t.primary : t.surface,
        color: mine ? '#fff' : t.text,
        boxShadow: mine ? 'none' : t.shadowSm,
        fontSize:13.5, lineHeight:1.45,
      }}>
        {photo && <div style={{width:'100%', height:120, borderRadius:12, background:`url(${photo}) center/cover`, marginBottom: children?6:0}}/>}
        {children}
        {time && <div style={{fontSize:10, opacity:0.55, marginTop:4, textAlign: mine?'right':'left'}}>{time}</div>}
      </div>
    </div>
  );
};

const LoloPlannerStep = ({ idx, title, sub, status }) => {
  const t = LOLO_T;
  const cfg = {
    done:    { bg: t.success,     fg: '#fff',  icon: 'check' },
    active:  { bg: t.primary,     fg: '#fff',  icon: null },
    next:    { bg: t.surfaceAlt,  fg: t.text,  icon: null },
    pending: { bg: t.borderSoft,  fg: t.textSoft, icon: null },
  }[status];
  return (
    <div style={{display:'flex', gap:10, alignItems:'flex-start', marginBottom:12}}>
      <div style={{
        width:30, height:30, borderRadius:15, background:cfg.bg, color:cfg.fg,
        flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center',
        fontFamily:t.fontHead, fontWeight:900, fontSize:13,
        boxShadow: status==='active' ? `0 0 0 4px ${t.primary}33` : 'none',
      }}>
        {cfg.icon ? <RPIcon name={cfg.icon} size={15} color={cfg.fg} strokeWidth={3}/> : idx}
      </div>
      <div style={{flex:1, paddingTop:3}}>
        <div style={{fontSize:13.5, fontWeight:status==='pending'?600:900, color: status==='pending' ? t.textSoft : t.text, lineHeight:1.2}}>{title}</div>
        {sub && <div style={{fontSize:11.5, color:t.textSoft, marginTop:3, lineHeight:1.3}}>{sub}</div>}
      </div>
    </div>
  );
};

const LoloScreenRescue = () => {
  const t = LOLO_T;
  const [tab, setTab] = React.useState('chat');
  return (
    <div style={{position:'absolute', inset:0, background:t.bg, color:t.text, fontFamily:t.fontBody, display:'flex', flexDirection:'column'}}>
      <div style={{background:t.surfaceDeep, color:'#fff', paddingBottom:6}}>
        <LoloHeader
          dark
          onBack={() => {}}
          title="Rescate de Caramelo"
          sub={<span style={{display:'flex', alignItems:'center', gap:5}}>
            <span style={{width:6, height:6, borderRadius:3, background:t.success, animation:'rpBlink 1.2s infinite'}}/>
            Lolo te acompaña · paso 2 de 5
          </span>}
        />
        <div style={{display:'flex', gap:6, padding:'4px 14px 12px'}}>
          {[
            { k:'chat',    label:'Chat con Lolo', icon:'chat' },
            { k:'planner', label:'Plan de cuidado', icon:'list' },
          ].map(b => (
            <button key={b.k} onClick={() => setTab(b.k)} style={{
              flex:1, padding:'9px 12px', borderRadius:99, border:'none', cursor:'pointer',
              background: tab===b.k ? t.primary : 'rgba(255,255,255,0.10)',
              color: '#fff', fontFamily:t.fontHead, fontSize:13, fontWeight:800,
              display:'flex', alignItems:'center', justifyContent:'center', gap:6,
            }}>
              {b.icon === 'list' ? <LoloIco name="list" size={15} color="#fff"/> : <RPIcon name="chat" size={15} color="#fff"/>}
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'chat' ? (
        <div style={{flex:1, overflow:'auto', padding:'14px 14px 8px', background:t.bg}}>
          <div style={{textAlign:'center', fontSize:11, color:t.textSoft, marginBottom:12, fontWeight:700, letterSpacing:0.5, textTransform:'uppercase'}}>Hoy · 14:32</div>

          <LoloChatBubble from="bot">
            <b>¡Acabas de realizar un rescate!</b><br/>
            Soy Lolo, voy a acompañarte paso a paso.
          </LoloChatBubble>

          <LoloChatBubble from="bot">
            Según tu ubicación en <b>El Prado</b>, tienes <b>3 veterinarios aliados a menos de 1&nbsp;km</b> que pueden apoyarte con los chequeos médicos:
          </LoloChatBubble>

          <div style={{margin:'4px 0 12px 38px', display:'flex', flexDirection:'column', gap:8}}>
            {[
              { n:'Animal Care BAQ',  d:'420 m',  tag:'30% off aliados', open:true  },
              { n:'ClinicaPet Norte', d:'780 m',  tag:'Emergencias 24h', open:true  },
              { n:'Dr. Patitas Atlántico', d:'1.1 km', tag:'Recomendado', open:false },
            ].map((v, i) => (
              <div key={i} style={{padding:'10px 12px', background:t.surface, borderRadius:14, boxShadow:t.shadowSm, display:'flex', alignItems:'center', gap:10}}>
                <div style={{width:34, height:34, borderRadius:17, background:t.primarySoft, display:'flex', alignItems:'center', justifyContent:'center'}}>
                  <RPIcon name="vet" size={17} color={t.primaryDeep}/>
                </div>
                <div style={{flex:1, minWidth:0}}>
                  <div style={{fontSize:13.5, fontWeight:900}}>{v.n}</div>
                  <div style={{fontSize:11.5, color:t.textSoft}}>{v.d} · {v.tag}</div>
                </div>
                <div style={{fontSize:10.5, fontWeight:900, color:v.open?t.success:t.textSoft, textTransform:'uppercase', display:'flex', alignItems:'center', gap:4}}>
                  <span style={{width:6, height:6, borderRadius:3, background:v.open?t.success:t.textSoft}}/>
                  {v.open?'Abierto':'Cerrado'}
                </div>
              </div>
            ))}
          </div>

          <LoloChatBubble from="bot">
            Te recomiendo que <b>mañana mismo lo lleves a bañar</b> e <b>inmediatamente después</b> a uno de estos centros para exámenes médicos.
          </LoloChatBubble>

          <LoloChatBubble from="bot">
            También estoy contactando a <b>4 personas de tu sector</b> que podrían apoyarte con hogar temporal mientras se recupera.
          </LoloChatBubble>

          <LoloChatBubble from="me" time="14:34">
            Listo, lo llevo a Animal Care BAQ hoy mismo.
          </LoloChatBubble>

          <LoloChatBubble from="bot" time="14:34">
            ¡Perfecto! Te agendé visita a las <b>17:30</b>. Te avisaré mañana para pedirte una foto de cómo sigue.
          </LoloChatBubble>

          <div style={{position:'sticky', bottom:0, marginTop:8, background:t.bg, paddingTop:6, display:'flex', gap:8, alignItems:'center'}}>
            <button style={{width:40, height:40, borderRadius:20, border:'none', background:t.surface, boxShadow:t.shadowSm, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>
              <RPIcon name="camera" size={18} color={t.text}/>
            </button>
            <div style={{flex:1, height:44, borderRadius:22, background:t.surface, boxShadow:t.shadowSm, padding:'0 16px', display:'flex', alignItems:'center', fontSize:13, color:t.textSoft}}>
              Escribe a Lolo…
            </div>
            <button style={{width:44, height:44, borderRadius:22, border:'none', background:t.primary, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>
              <RPIcon name="send" size={18} color="#fff"/>
            </button>
          </div>
        </div>
      ) : (
        <div style={{flex:1, overflow:'auto', padding:'14px 14px 24px'}}>
          <div style={{padding:'14px 14px', borderRadius:t.radius, background:`linear-gradient(135deg, ${t.primary}, ${t.primaryDeep})`, color:'#fff', marginBottom:14}}>
            <div style={{fontSize:11, fontWeight:800, opacity:0.85, letterSpacing:0.5, textTransform:'uppercase'}}>Caramelo · día 1</div>
            <div style={{fontFamily:t.fontHead, fontSize:20, fontWeight:900, marginTop:2, lineHeight:1.15}}>2 de 5 pasos completados</div>
            <div style={{marginTop:10, height:7, borderRadius:4, background:'rgba(255,255,255,0.25)', overflow:'hidden'}}>
              <div style={{height:'100%', width:'40%', background:t.accent, borderRadius:4}}/>
            </div>
          </div>

          <div style={{background:t.surface, borderRadius:t.radius, padding:'14px 14px 4px', boxShadow:t.shadow}}>
            <LoloPlannerStep idx={1} status="done"     title="Rescatar al can"            sub="Confirmado hoy · 14:30"/>
            <LoloPlannerStep idx={2} status="active"   title="Baño y limpieza inicial"    sub="Antes de 24 horas · puede hacerse en casa"/>
            <LoloPlannerStep idx={3} status="next"     title="Chequeo médico"             sub="Animal Care BAQ · hoy 17:30 (agendado)"/>
            <LoloPlannerStep idx={4} status="pending"  title="Hogar temporal o estancia"  sub="Lolo está contactando 4 personas en El Prado"/>
            <LoloPlannerStep idx={5} status="pending"  title="Compartir evolución"        sub="Lolo te pedirá fotos cada 2-3 días"/>
          </div>

          <div style={{marginTop:12, padding:12, borderRadius:t.radiusSm, background:t.surfaceAlt, display:'flex', gap:10, alignItems:'flex-start'}}>
            <LoloMark size={30}/>
            <div style={{fontSize:12.5, lineHeight:1.45}}>
              Lolo va ajustando este plan según tu zona, las respuestas de la comunidad y la evolución del can.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// PANTALLA 6 · Seguimiento de evolución + cierre del ciclo
// ────────────────────────────────────────────────────────────
const LoloScreenEvolution = () => {
  const t = LOLO_T;
  return (
    <div style={{position:'absolute', inset:0, background:t.bg, color:t.text, fontFamily:t.fontBody, overflow:'auto'}}>
      <LoloHeader
        onBack={() => {}}
        title="Caramelo"
        sub={<><span style={{color:t.success, fontWeight:900}}>● Día 12</span> · ciclo casi completo</>}
        right={<button style={{width:40, height:40, borderRadius:20, border:'none', background:t.surface, boxShadow:t.shadowSm, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <RPIcon name="share" size={17} color={t.text}/>
        </button>}
      />

      <div style={{padding:'4px 14px 28px'}}>
        <div style={{padding:14, borderRadius:t.radius, background:t.surface, boxShadow:t.shadow, display:'flex', gap:10, alignItems:'flex-start', marginBottom:14}}>
          <LoloMark size={36}/>
          <div style={{flex:1}}>
            <div style={{fontSize:11, fontWeight:900, color:t.primaryDeep, letterSpacing:0.4, textTransform:'uppercase', marginBottom:3}}>Lolo · hace 2 min</div>
            <div style={{fontSize:14, lineHeight:1.4}}>
              ¡Hola! Pasaron 3 días desde la última foto. <b>¿Puedes enviarme una de cómo sigue Caramelo?</b>
            </div>
            <button style={{
              marginTop:10, padding:'10px 14px', borderRadius:99, border:'none', cursor:'pointer',
              background:t.primary, color:'#fff', fontFamily:t.fontHead, fontSize:13, fontWeight:900,
              display:'inline-flex', alignItems:'center', gap:6,
            }}>
              <RPIcon name="camera" size={15} color="#fff"/>
              Subir foto de evolución
            </button>
          </div>
        </div>

        <div style={{fontFamily:t.fontHead, fontSize:13, fontWeight:900, color:t.textSoft, letterSpacing:0.5, textTransform:'uppercase', margin:'8px 4px'}}>
          Cómo va Caramelo
        </div>
        <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:10}}>
          {[
            { day:'Día 1',  tag:'Rescate', img:'https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=400&q=80', big:true },
            { day:'Día 2',  tag:'Vet',     img:'https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=400&q=80' },
            { day:'Día 5',  tag:'Hogar',   img:'https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=400&q=80' },
            { day:'Día 9',  tag:'Mejora',  img:'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&q=80', wide:true },
          ].map((f, i) => (
            <div key={i} style={{
              gridColumn: f.big ? 'span 2' : f.wide ? 'span 2' : 'span 1',
              height: f.big ? 180 : 130,
              borderRadius: t.radiusSm, overflow:'hidden', position:'relative',
              background:`url(${f.img}) center/cover`, boxShadow:t.shadowSm,
            }}>
              <div style={{position:'absolute', inset:0, background:'linear-gradient(0deg, rgba(0,0,0,0.55), rgba(0,0,0,0) 50%)'}}/>
              <div style={{position:'absolute', top:8, left:8, padding:'3px 8px', borderRadius:99, background:'rgba(255,255,255,0.95)', fontSize:10, fontWeight:900, color:t.text, letterSpacing:0.4}}>
                {f.day}
              </div>
              <div style={{position:'absolute', bottom:8, left:8, color:'#fff', fontFamily:t.fontHead, fontSize:14, fontWeight:900}}>
                {f.tag}
              </div>
            </div>
          ))}
        </div>

        <div style={{marginTop:14, padding:14, borderRadius:t.radius, background:t.surface, boxShadow:t.shadow}}>
          <div style={{fontFamily:t.fontHead, fontSize:13, fontWeight:900, marginBottom:10, display:'flex', alignItems:'center', gap:6}}>
            <RPIcon name="heart" size={15} color={t.danger}/> La comunidad celebra
          </div>
          <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:8}}>
            <div style={{display:'flex'}}>
              {[47, 12, 25, 33, 5].map((id, i) => (
                <div key={id} style={{marginLeft: i===0?0:-10}}>
                  <RPAvatar src={`https://i.pravatar.cc/60?img=${id}`} size={30} border={t.surface} theme={t}/>
                </div>
              ))}
            </div>
            <div style={{fontSize:13}}>
              <b>María, Carlos</b> y <b>118 más</b>
            </div>
          </div>
          <div style={{padding:'8px 10px', background:t.surfaceAlt, borderRadius:10, fontSize:12.5, lineHeight:1.4, marginBottom:6}}>
            <b>Carlos R.</b> · "Qué felicidad ver cómo está hoy"
          </div>
          <div style={{padding:'8px 10px', background:t.surfaceAlt, borderRadius:10, fontSize:12.5, lineHeight:1.4}}>
            <b>Sofía M.</b> · "Si necesitan hogar definitivo, escríbanme!"
          </div>
        </div>

        <div style={{marginTop:14, padding:'18px 16px', borderRadius:t.radius, background:`linear-gradient(135deg, ${t.success}, #1F8A5B)`, color:'#fff'}}>
          <div style={{display:'flex', alignItems:'center', gap:10}}>
            <div style={{width:42, height:42, borderRadius:21, background:'rgba(255,255,255,0.22)', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <LoloIco name="flag" size={20} color="#fff" sw={2.4}/>
            </div>
            <div style={{flex:1}}>
              <div style={{fontFamily:t.fontHead, fontSize:17, fontWeight:900, lineHeight:1.15}}>Cerrar el ciclo</div>
              <div style={{fontSize:12.5, opacity:0.92, marginTop:2}}>Comparte el final feliz con la comunidad</div>
            </div>
          </div>
          <button style={{
            marginTop:12, width:'100%', height:44, borderRadius:22, border:'none', cursor:'pointer',
            background:'#fff', color:t.success,
            fontFamily:t.fontHead, fontSize:14, fontWeight:900,
          }}>
            Publicar historia de Caramelo
          </button>
        </div>
      </div>
    </div>
  );
};

Object.assign(window, {
  LOLO_T, LOLO_PINS, LoloIco, LoloMark, LoloMap, LoloHeader, LoloChatBubble, LoloPlannerStep,
  LoloScreenMap, LoloScreenCamera, LoloScreenReport, LoloScreenDetail, LoloScreenRescue, LoloScreenEvolution,
});
