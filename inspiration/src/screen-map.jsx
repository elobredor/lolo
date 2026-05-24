// Pantalla MAPA — "Waze para animales callejeros"
// Mapa estilizado con pins animados, estado en vivo, bottom sheet con caso activo

const RPMapPin = ({ case_, theme, selected, onClick }) => {
  const t = theme;
  const c = case_;
  const color = c.urgency === 'critico' ? t.critico : c.urgency === 'urgente' ? t.urgente : t.observacion;
  const size = selected ? 56 : 46;
  return (
    <div onClick={onClick} style={{
      position:'absolute', top:`${c.lat}%`, left:`${c.lng}%`,
      transform:'translate(-50%, -100%)',
      cursor:'pointer', zIndex: selected ? 10 : 2,
    }}>
      {/* Anillo pulsante para críticos */}
      {c.urgency === 'critico' && (
        <div style={{
          position:'absolute', bottom:-4, left:'50%', transform:'translateX(-50%)',
          width: size+20, height: size+20, borderRadius:'50%',
          background: color, opacity: 0.25,
          animation: 'rpPulse 1.8s ease-out infinite',
        }}/>
      )}
      {/* Pin tipo gota con foto */}
      <div style={{
        width:size, height:size, borderRadius:'50% 50% 50% 8%',
        transform:'rotate(45deg)', background: color,
        boxShadow:`0 6px 16px ${color}77, 0 2px 4px rgba(0,0,0,0.2)`,
        display:'flex', alignItems:'center', justifyContent:'center',
        border: `3px solid #fff`,
      }}>
        <div style={{
          width: size-14, height: size-14, borderRadius:'50%',
          background:`url(${c.photo}) center/cover`,
          transform:'rotate(-45deg)',
        }}/>
      </div>
      {/* Contador de viewers */}
      {selected && (
        <div style={{
          position:'absolute', top:-8, right:-8,
          minWidth:22, height:22, padding:'0 6px', borderRadius:11,
          background: t.accent, color:'#1A1A2E',
          fontFamily: t.fontHead, fontSize:11, fontWeight:900,
          display:'flex', alignItems:'center', justifyContent:'center',
          boxShadow:'0 2px 6px rgba(0,0,0,0.2)',
        }}>{c.viewers}</div>
      )}
    </div>
  );
};

const RPMapCanvas = ({ theme, selectedId, onSelect }) => {
  const t = theme;
  const isDark = t.vibe === 'dark';
  // Mapa estilizado: bloques, calles, parque
  const landColor = isDark ? '#1A2544' : t.vibe === 'playful' ? '#FFF7D6' : '#EEF2F9';
  const streetColor = isDark ? '#0B1328' : '#FFFFFF';
  const blockColor = isDark ? '#243156' : t.vibe === 'playful' ? '#FCEAA0' : '#E3EAF5';
  const parkColor = isDark ? '#1D3A4A' : '#C8E6C0';
  const waterColor = isDark ? '#12284A' : '#BFD8F5';
  return (
    <div style={{
      position:'absolute', inset:0, background: landColor, overflow:'hidden',
    }}>
      {/* Parque */}
      <div style={{position:'absolute', top:'12%', left:'8%', width:'28%', height:'22%', background:parkColor, borderRadius:'40% 60% 55% 45%'}}/>
      <div style={{position:'absolute', top:'14%', left:'12%', width:8, height:8, borderRadius:4, background:'#5b9c3e'}}/>
      <div style={{position:'absolute', top:'22%', left:'22%', width:10, height:10, borderRadius:5, background:'#4e8a35'}}/>
      <div style={{position:'absolute', top:'28%', left:'18%', width:7, height:7, borderRadius:4, background:'#5b9c3e'}}/>
      {/* Río */}
      <div style={{position:'absolute', bottom:'-5%', right:'-10%', width:'55%', height:'30%', background:waterColor, borderRadius:'50% 0 30% 40%', transform:'rotate(-10deg)'}}/>
      {/* Calles horizontales */}
      {[15, 30, 50, 70, 85].map(y => (
        <div key={'h'+y} style={{position:'absolute', left:0, right:0, top:`${y}%`, height:10, background:streetColor, opacity:0.9}}/>
      ))}
      {/* Calles verticales */}
      {[12, 32, 52, 72, 90].map(x => (
        <div key={'v'+x} style={{position:'absolute', top:0, bottom:0, left:`${x}%`, width:8, background:streetColor, opacity:0.9}}/>
      ))}
      {/* Bloques (cuadras) */}
      {[
        [40,40,10,8],[55,42,14,7],[74,18,13,10],[16,55,14,12],[36,58,14,10],[58,58,12,10],[78,55,10,12],
        [16,75,12,8],[40,73,16,10],[62,75,14,8],[80,75,8,8],
      ].map(([x,y,w,h], i) => (
        <div key={i} style={{position:'absolute', left:`${x}%`, top:`${y}%`, width:`${w}%`, height:`${h}%`, background:blockColor, borderRadius:4, opacity:0.85}}/>
      ))}
      {/* Indicador "Tu" */}
      <div style={{position:'absolute', top:'62%', left:'48%', transform:'translate(-50%,-50%)'}}>
        <div style={{width:50, height:50, borderRadius:'50%', background:`${t.primary}33`, animation:'rpPulse 2s ease-out infinite'}}/>
        <div style={{position:'absolute', top:15, left:15, width:20, height:20, borderRadius:'50%', background: t.primary, border:'3px solid #fff', boxShadow:'0 2px 8px rgba(0,0,0,0.25)'}}/>
      </div>
      {/* Rutas de rescatistas en camino hacia caso crítico */}
      {selectedId === 'c1' && (
        <svg style={{position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none'}}>
          <path d="M 48% 62% Q 47% 58%, 50% 50%" stroke={t.primary} strokeWidth="3" strokeDasharray="5 5" fill="none" strokeLinecap="round"/>
          <path d="M 48% 62% Q 52% 58%, 55% 55%" stroke={t.primary} strokeWidth="3" strokeDasharray="5 5" fill="none" strokeLinecap="round"/>
        </svg>
      )}
      {/* Pins de casos */}
      {RP_DATA.cases.map(c => (
        <RPMapPin key={c.id} case_={c} theme={t} selected={c.id === selectedId} onClick={() => onSelect(c.id)}/>
      ))}
    </div>
  );
};

const RPMapHeader = ({ theme, onReport }) => {
  const t = theme;
  const isDark = t.vibe === 'dark';
  return (
    <div style={{
      position:'absolute', top:0, left:0, right:0, zIndex:5,
      padding:'12px 16px',
      background: `linear-gradient(180deg, ${t.bg} 60%, ${t.bg}00 100%)`,
    }}>
      <div style={{display:'flex', alignItems:'center', gap:10}}>
        <RPLogo variant="mark" theme={t} size={40}/>
        <div style={{flex:1}}>
          <div style={{fontFamily:t.fontHead, fontSize:18, fontWeight:900, color:t.text, lineHeight:1}}>
            resca<span style={{color:t.primary}}>PET</span>
          </div>
          <div style={{fontSize:11, color:t.textSoft, marginTop:2, display:'flex', alignItems:'center', gap:4}}>
            <RPIcon name="location" size={11}/> Bogotá · Chapinero
          </div>
        </div>
        <button style={{
          width:40, height:40, borderRadius:20, border:'none',
          background: t.surface, boxShadow: t.shadow, position:'relative', cursor:'pointer',
          display:'flex', alignItems:'center', justifyContent:'center',
        }}>
          <RPIcon name="bell" size={18} color={t.text}/>
          <div style={{position:'absolute', top:8, right:8, width:10, height:10, borderRadius:5, background:t.critico, border:`2px solid ${t.surface}`}}/>
        </button>
      </div>
      {/* Search */}
      <div style={{
        marginTop:10, background:t.surface, borderRadius:99, padding:'10px 16px',
        display:'flex', alignItems:'center', gap:10, boxShadow: t.shadow,
      }}>
        <RPIcon name="search" size={16} color={t.textSoft}/>
        <span style={{flex:1, fontSize:14, color:t.textSoft, fontFamily:t.fontBody}}>Buscar por zona, especie...</span>
        <div style={{width:28, height:28, borderRadius:14, background:t.primarySoft, display:'flex', alignItems:'center', justifyContent:'center'}}>
          <RPIcon name="filter" size={14} color={t.primary}/>
        </div>
      </div>
    </div>
  );
};

const RPFloatingStats = ({ theme }) => {
  const t = theme;
  return (
    <div style={{
      position:'absolute', top:128, right:16, zIndex:4,
      background: t.surface, borderRadius: 16, padding: '10px 12px',
      boxShadow: t.shadow,
      fontFamily: t.fontHead,
    }}>
      <div style={{fontSize:10, color:t.textSoft, fontWeight:700, textTransform:'uppercase', letterSpacing:0.5}}>En tu zona</div>
      <div style={{display:'flex', alignItems:'center', gap:8, marginTop:4}}>
        <span style={{width:8, height:8, borderRadius:4, background:t.critico, boxShadow:`0 0 0 3px ${t.critico}22`}}/>
        <span style={{fontSize:13, fontWeight:800, color:t.text}}>1 crítico</span>
      </div>
      <div style={{display:'flex', alignItems:'center', gap:8, marginTop:4}}>
        <span style={{width:8, height:8, borderRadius:4, background:t.urgente}}/>
        <span style={{fontSize:13, fontWeight:800, color:t.text}}>1 urgente</span>
      </div>
      <div style={{display:'flex', alignItems:'center', gap:8, marginTop:4}}>
        <span style={{width:8, height:8, borderRadius:4, background:t.observacion}}/>
        <span style={{fontSize:13, fontWeight:800, color:t.text}}>2 ok</span>
      </div>
    </div>
  );
};

const RPMapActions = ({ theme, onReport }) => {
  const t = theme;
  return (
    <div style={{position:'absolute', right:16, bottom:220, display:'flex', flexDirection:'column', gap:10, zIndex:4}}>
      <button style={{
        width:48, height:48, borderRadius:24, background:t.surface, boxShadow:t.shadow, border:'none', cursor:'pointer',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}><RPIcon name="location" size={20} color={t.primary}/></button>
      <button style={{
        width:48, height:48, borderRadius:24, background:t.surface, boxShadow:t.shadow, border:'none', cursor:'pointer',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}><RPIcon name="layers" size={20} color={t.text}/></button>
      <button onClick={onReport} style={{
        width:60, height:60, borderRadius:30, background:t.critico, border:'none', cursor:'pointer',
        boxShadow:`0 8px 20px ${t.critico}77`,
        display:'flex', alignItems:'center', justifyContent:'center',
        animation: 'rpWiggle 3s ease-in-out infinite',
      }}>
        <RPIcon name="plus" size={28} color="#fff" strokeWidth={3}/>
      </button>
    </div>
  );
};

// Bottom sheet — lista horizontal de casos + detalle rápido del seleccionado
const RPMapSheet = ({ theme, selectedId, onSelect, onOpenDetail }) => {
  const t = theme;
  const sel = RP_DATA.cases.find(c => c.id === selectedId) || RP_DATA.cases[0];
  const color = sel.urgency === 'critico' ? t.critico : sel.urgency === 'urgente' ? t.urgente : t.observacion;
  return (
    <div style={{
      position:'absolute', left:0, right:0, bottom:0, zIndex:6,
      background: t.surface, borderRadius: '24px 24px 0 0',
      boxShadow: '0 -8px 24px rgba(0,0,0,0.12)',
      paddingBottom: 8,
    }}>
      {/* Handle */}
      <div style={{display:'flex', justifyContent:'center', padding:'8px 0 4px'}}>
        <div style={{width:44, height:4, borderRadius:2, background:t.border}}/>
      </div>

      {/* Caso seleccionado, compacto */}
      <div style={{padding:'6px 16px 10px'}}>
        <div style={{display:'flex', alignItems:'flex-start', gap:12}}>
          <div style={{
            width:66, height:66, borderRadius:18, background:`url(${sel.photo}) center/cover`,
            boxShadow:`0 0 0 3px ${color}33`, flexShrink:0,
          }}/>
          <div style={{flex:1, minWidth:0}}>
            <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:2}}>
              <span style={{fontFamily:t.fontHead, fontSize:17, fontWeight:900, color:t.text}}>{sel.name}</span>
              <RPUrgencyBadge level={sel.urgency} theme={t}/>
            </div>
            <div style={{fontSize:12, color:t.textSoft, display:'flex', alignItems:'center', gap:6}}>
              <RPIcon name="location" size={12}/>
              {sel.location} · {sel.distance} · {sel.ago}
            </div>
            {/* En vivo */}
            <div style={{display:'flex', alignItems:'center', gap:10, marginTop:8}}>
              <div style={{display:'flex', alignItems:'center', gap:4}}>
                <div style={{width:6, height:6, borderRadius:3, background:t.critico, animation:'rpBlink 1.2s infinite'}}/>
                <span style={{fontSize:11, fontWeight:800, color:t.critico, fontFamily:t.fontHead}}>EN VIVO</span>
              </div>
              <span style={{fontSize:11, color:t.textSoft}}>·</span>
              <span style={{fontSize:11, color:t.textSoft, display:'flex', alignItems:'center', gap:3}}>
                <RPIcon name="eye" size={12}/> {sel.viewers} viendo
              </span>
              {sel.comingCount > 0 && (
                <>
                  <span style={{fontSize:11, color:t.textSoft}}>·</span>
                  <span style={{fontSize:11, color:t.accentDeep, fontWeight:800, display:'flex', alignItems:'center', gap:3}}>
                    <RPIcon name="run" size={12}/> {sel.comingCount} en camino
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Avatars de quienes van en camino */}
        {sel.coming.length > 0 && (
          <div style={{
            marginTop:10, padding:'8px 12px', borderRadius:14, background:`${t.accent}22`,
            display:'flex', alignItems:'center', gap:10,
          }}>
            <div style={{display:'flex'}}>
              {sel.coming.map((p, i) => (
                <div key={i} style={{marginLeft: i===0?0:-10}}>
                  <RPAvatar src={p.avatar} size={28} border={t.accent} theme={t}/>
                </div>
              ))}
            </div>
            <span style={{fontSize:12, color:t.text, fontWeight:700}}>
              {sel.coming[0].name.split(' ')[0]} llega en {sel.coming[0].eta}
            </span>
          </div>
        )}

        {/* CTAs */}
        <div style={{display:'flex', gap:8, marginTop:10}}>
          {sel.status !== 'rescatado' && sel.status !== 'hogar_temporal' && sel.status !== 'adoptado' && (
            <RPButton theme={t} variant="accent" icon="run" size="md" style={{flex:1}}>
              Voy por él
            </RPButton>
          )}
          <RPButton theme={t} variant={sel.status === 'rescatado' ? 'primary' : 'ghost'} icon="arrow" size="md" onClick={onOpenDetail} style={{flex: sel.status === 'rescatado' ? 1 : 0}}>
            {sel.status === 'rescatado' ? 'Ver historia' : 'Detalles'}
          </RPButton>
          <button style={{
            width:44, height:44, borderRadius:22, background:t.primarySoft, border:'none', cursor:'pointer',
            display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0,
          }}>
            <RPIcon name="share" size={17} color={t.primary}/>
          </button>
        </div>
      </div>

      {/* Miniaturas del resto de casos */}
      <div style={{padding:'4px 16px 10px', borderTop:`1px solid ${t.border}`}}>
        <div style={{fontSize:11, fontWeight:800, color:t.textSoft, textTransform:'uppercase', letterSpacing:0.5, margin:'8px 0'}}>
          Más casos cerca
        </div>
        <div style={{display:'flex', gap:8, overflowX:'auto', paddingBottom:4}}>
          {RP_DATA.cases.filter(c => c.id !== selectedId).map(c => {
            const cc = c.urgency === 'critico' ? t.critico : c.urgency === 'urgente' ? t.urgente : t.observacion;
            return (
              <div key={c.id} onClick={() => onSelect(c.id)} style={{
                minWidth:130, padding:8, borderRadius:14, background:t.surfaceAlt,
                display:'flex', gap:8, cursor:'pointer', flexShrink:0,
              }}>
                <div style={{width:40, height:40, borderRadius:10, background:`url(${c.photo}) center/cover`, flexShrink:0, boxShadow:`0 0 0 2px ${cc}55`}}/>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:12, fontWeight:800, color:t.text, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{c.name}</div>
                  <div style={{fontSize:10, color:cc, fontWeight:800, textTransform:'uppercase', letterSpacing:0.3}}>{c.urgency}</div>
                  <div style={{fontSize:10, color:t.textSoft}}>{c.distance}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const RPScreenMap = ({ theme, onNav, onOpenCase }) => {
  const t = theme;
  const [selected, setSelected] = React.useState('c1');
  return (
    <div style={{
      width:'100%', height:'100%', position:'relative',
      background: t.bg, fontFamily: t.fontBody, color: t.text,
    }}>
      <RPMapCanvas theme={t} selectedId={selected} onSelect={setSelected}/>
      <RPMapHeader theme={t}/>
      <RPFloatingStats theme={t}/>
      <RPMapActions theme={t} onReport={() => onNav('report')}/>
      <RPMapSheet theme={t} selectedId={selected} onSelect={setSelected} onOpenDetail={() => onOpenCase(selected)}/>
    </div>
  );
};

window.RPScreenMap = RPScreenMap;
