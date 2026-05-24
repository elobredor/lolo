// Pantalla DETALLE DE CASO — estado en vivo: timeline + viewers + voy por él
const RPScreenDetail = ({ theme, caseId, onBack }) => {
  const t = theme;
  const c = RP_DATA.cases.find(x => x.id === caseId) || RP_DATA.cases[0];
  const color = c.urgency === 'critico' ? t.critico : c.urgency === 'urgente' ? t.urgente : t.observacion;
  const [comingNow, setComingNow] = React.useState(false);

  const iconFor = { report:'pin', eye:'eye', run:'run', check:'checkCircle', home:'home', med:'med' };

  return (
    <div style={{width:'100%', height:'100%', background:t.bg, overflow:'auto', fontFamily:t.fontBody, color:t.text}}>
      {/* Hero imagen */}
      <div style={{position:'relative', height:280, background:`url(${c.photo}) center/cover`}}>
        <div style={{position:'absolute', inset:0, background:`linear-gradient(180deg, ${t.bg}00 40%, ${t.bg} 100%)`}}/>
        <div style={{position:'absolute', top:12, left:12, right:12, display:'flex', justifyContent:'space-between'}}>
          <button onClick={onBack} style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
            <RPIcon name="arrowLeft" size={18} color={t.text}/>
          </button>
          <div style={{display:'flex', gap:8}}>
            <button style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name="share" size={17} color={t.text}/>
            </button>
            <button style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name="heart" size={17} color={t.critico}/>
            </button>
          </div>
        </div>
        {/* Badge EN VIVO */}
        <div style={{position:'absolute', top:14, left:'50%', transform:'translateX(-50%)', background:t.critico, padding:'5px 12px', borderRadius:99, display:'flex', alignItems:'center', gap:6, boxShadow:'0 4px 12px rgba(0,0,0,0.2)'}}>
          <div style={{width:6, height:6, borderRadius:3, background:'#fff', animation:'rpBlink 1.2s infinite'}}/>
          <span style={{fontFamily:t.fontHead, fontSize:11, fontWeight:900, color:'#fff', letterSpacing:0.8}}>EN VIVO · {c.viewers} viendo</span>
        </div>
      </div>

      <div style={{padding:'0 16px', marginTop:-40, position:'relative', zIndex:2}}>
        {/* Tarjeta principal */}
        <div style={{background:t.surface, borderRadius:t.radius, padding:16, boxShadow:t.shadow}}>
          <div style={{display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', marginBottom:8}}>
            <h1 style={{margin:0, fontFamily:t.fontHead, fontSize:26, fontWeight:900, color:t.text, letterSpacing:-0.5}}>{c.name}</h1>
            <RPUrgencyBadge level={c.urgency} theme={t}/>
            <RPStatusChip status={c.status} theme={t}/>
          </div>
          <div style={{fontSize:13, color:t.textSoft, display:'flex', alignItems:'center', gap:6, marginBottom:10}}>
            <RPIcon name="location" size={13}/> {c.location} · a {c.distance} de ti · {c.ago}
          </div>
          <p style={{margin:'0 0 14px', fontSize:15, lineHeight:1.5, color:t.text}}>{c.description}</p>

          {/* Reportado por */}
          <div style={{display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:t.surfaceAlt, borderRadius:t.radiusSm}}>
            <RPAvatar src={c.reporterAvatar} size={36} theme={t}/>
            <div style={{flex:1}}>
              <div style={{fontSize:11, color:t.textSoft, fontWeight:700}}>REPORTADO POR</div>
              <div style={{fontSize:14, fontWeight:800, color:t.text}}>{c.reporter}</div>
            </div>
            <button style={{padding:'6px 14px', borderRadius:99, background:t.primarySoft, color:t.primary, fontFamily:t.fontHead, fontSize:12, fontWeight:800, border:'none', cursor:'pointer'}}>Seguir</button>
          </div>
        </div>

        {/* Gente en camino */}
        {c.coming.length > 0 && (
          <div style={{marginTop:14, background:t.accent, borderRadius:t.radius, padding:16}}>
            <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:10}}>
              <RPIcon name="run" size={20} color="#1A1A2E"/>
              <span style={{fontFamily:t.fontHead, fontSize:15, fontWeight:900, color:'#1A1A2E'}}>
                {c.comingCount} {c.comingCount === 1 ? 'rescatista va' : 'rescatistas van'} en camino
              </span>
            </div>
            {c.coming.map((p, i) => (
              <div key={i} style={{display:'flex', alignItems:'center', gap:10, padding:'8px 0', borderTop: i===0 ? 'none' : '1px solid rgba(0,0,0,0.08)'}}>
                <RPAvatar src={p.avatar} size={36} theme={t}/>
                <div style={{flex:1}}>
                  <div style={{fontSize:14, fontWeight:800, color:'#1A1A2E'}}>{p.name}</div>
                  <div style={{fontSize:12, color:'#5C5C70'}}>{p.mode} · llega en <b>{p.eta}</b></div>
                </div>
                <button style={{width:36, height:36, borderRadius:18, background:'#1A1A2E', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
                  <RPIcon name="chat" size={16} color="#fff"/>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Timeline en vivo */}
        <div style={{marginTop:14, background:t.surface, borderRadius:t.radius, padding:16, boxShadow:t.shadow}}>
          <div style={{fontFamily:t.fontHead, fontSize:15, fontWeight:900, color:t.text, marginBottom:12, display:'flex', alignItems:'center', gap:8}}>
            <RPIcon name="clock" size={18} color={t.primary}/> Línea de tiempo
          </div>
          <div style={{position:'relative'}}>
            <div style={{position:'absolute', left:16, top:8, bottom:8, width:2, background:t.border}}/>
            {c.timeline.map((e, i) => (
              <div key={i} style={{display:'flex', gap:12, alignItems:'flex-start', marginBottom: i === c.timeline.length-1 ? 0 : 14, position:'relative'}}>
                <div style={{width:34, height:34, borderRadius:17, background: i === c.timeline.length-1 ? t.accent : t.primarySoft, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, zIndex:1, border:`3px solid ${t.surface}`}}>
                  <RPIcon name={iconFor[e.icon] || 'pin'} size={15} color={i === c.timeline.length-1 ? '#1A1A2E' : t.primary}/>
                </div>
                <div style={{flex:1, paddingTop:4}}>
                  <div style={{fontSize:14, color:t.text}}>
                    <b>{e.who}</b> {e.action}
                  </div>
                  <div style={{fontSize:12, color:t.textSoft, marginTop:2}}>{e.t}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ubicación mini mapa */}
        <div style={{marginTop:14, background:t.surface, borderRadius:t.radius, padding:16, boxShadow:t.shadow}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
            <div style={{fontFamily:t.fontHead, fontSize:15, fontWeight:900, color:t.text}}>Ubicación</div>
            <span style={{fontSize:12, color:t.primary, fontWeight:800}}>Abrir en mapa →</span>
          </div>
          <div style={{height:120, borderRadius:t.radiusSm, background:t.surfaceAlt, position:'relative', overflow:'hidden'}}>
            <div style={{position:'absolute', inset:0, background:t.vibe === 'dark' ? '#1A2544' : t.vibe === 'playful' ? '#FFF2B8' : '#EEF2F9'}}/>
            <div style={{position:'absolute', top:30, left:20, right:20, height:6, background:t.vibe === 'dark' ? '#0B1328' : '#fff'}}/>
            <div style={{position:'absolute', top:80, left:0, right:0, height:6, background:t.vibe === 'dark' ? '#0B1328' : '#fff'}}/>
            <div style={{position:'absolute', top:0, bottom:0, left:'40%', width:5, background:t.vibe === 'dark' ? '#0B1328' : '#fff'}}/>
            <div style={{position:'absolute', top:'40%', left:'42%', width:32, height:32, borderRadius:'50% 50% 50% 8%', transform:'translate(-50%,-100%) rotate(45deg)', background:color, border:'3px solid #fff'}}/>
          </div>
        </div>

        {/* Donación */}
        {(c.status === 'rescatado' || c.status === 'en_rescate') && (
          <div style={{marginTop:14, padding:16, borderRadius:t.radius, background:`linear-gradient(135deg, ${t.primary}, ${t.primary}dd)`, color:'#fff'}}>
            <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:6}}>
              <RPIcon name="gift" size={20} color="#fff"/>
              <span style={{fontFamily:t.fontHead, fontSize:16, fontWeight:900}}>Ayuda con sus gastos vet</span>
            </div>
            <div style={{fontSize:13, opacity:0.9, marginBottom:10}}>Meta: $450.000 · Van $180.000 de 23 personas</div>
            <div style={{height:8, borderRadius:4, background:'rgba(255,255,255,0.25)', overflow:'hidden'}}>
              <div style={{height:'100%', width:'40%', background:t.accent, borderRadius:4}}/>
            </div>
            <button style={{marginTop:12, width:'100%', padding:'12px', borderRadius:99, background:'#fff', color:t.primary, border:'none', fontFamily:t.fontHead, fontSize:14, fontWeight:900, cursor:'pointer'}}>
              Donar · desde $5.000
            </button>
          </div>
        )}

        <div style={{height:100}}/>
      </div>

      {/* Barra fija inferior con CTA grande */}
      {c.status !== 'rescatado' && c.status !== 'hogar_temporal' && c.status !== 'adoptado' && (
        <div style={{position:'sticky', bottom:0, left:0, right:0, padding:12, background:`${t.surface}f0`, backdropFilter:'blur(10px)', borderTop:`1px solid ${t.border}`, display:'flex', gap:8}}>
          <button onClick={() => setComingNow(v => !v)} style={{
            flex:1, height:54, borderRadius:27, border:'none', cursor:'pointer',
            background: comingNow ? t.observacion : t.accent,
            color: comingNow ? '#fff' : '#1A1A2E',
            fontFamily:t.fontHead, fontSize:16, fontWeight:900,
            boxShadow: `0 6px 20px ${comingNow ? t.observacion : t.accent}88`,
            display:'flex', alignItems:'center', justifyContent:'center', gap:8,
            transition:'all .2s',
          }}>
            <RPIcon name={comingNow ? 'checkCircle' : 'run'} size={20}/>
            {comingNow ? '¡Vas en camino!' : 'Voy por él'}
          </button>
          <button style={{width:54, height:54, borderRadius:27, background:t.primary, color:'#fff', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>
            <RPIcon name="chat" size={22} color="#fff"/>
          </button>
        </div>
      )}
    </div>
  );
};

window.RPScreenDetail = RPScreenDetail;
