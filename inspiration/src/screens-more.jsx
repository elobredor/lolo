// Pantalla REPORTAR + FEED + PERFIL
const RPScreenReport = ({ theme, onBack, onSubmit }) => {
  const t = theme;
  const [urgency, setUrgency] = React.useState('urgente');
  const [species, setSpecies] = React.useState('perro');
  return (
    <div style={{width:'100%', height:'100%', background:t.bg, overflow:'auto', fontFamily:t.fontBody, color:t.text}}>
      <div style={{padding:'14px 16px', display:'flex', alignItems:'center', gap:10}}>
        <button onClick={onBack} style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <RPIcon name="close" size={18} color={t.text}/>
        </button>
        <div style={{flex:1}}>
          <div style={{fontFamily:t.fontHead, fontSize:20, fontWeight:900, color:t.text}}>Reportar avistamiento</div>
          <div style={{fontSize:12, color:t.textSoft}}>Paso 2 de 3</div>
        </div>
      </div>

      <div style={{padding:'0 16px 120px'}}>
        {/* Foto grande */}
        <div style={{height:260, borderRadius:t.radius, background:`url(https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=800&q=80) center/cover`, position:'relative', marginBottom:14}}>
          <div style={{position:'absolute', inset:0, borderRadius:t.radius, boxShadow:`inset 0 0 0 3px ${t.accent}`, pointerEvents:'none'}}/>
          <div style={{position:'absolute', bottom:10, left:10, padding:'6px 12px', background:'rgba(0,0,0,0.55)', borderRadius:99, color:'#fff', fontSize:12, fontWeight:800, display:'flex', alignItems:'center', gap:6}}>
            <RPIcon name="checkCircle" size={14} color={t.accent}/> Foto lista
          </div>
          <button style={{position:'absolute', top:10, right:10, width:36, height:36, borderRadius:18, background:'rgba(0,0,0,0.55)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
            <RPIcon name="camera" size={16} color="#fff"/>
          </button>
        </div>

        {/* Urgencia */}
        <div style={{marginBottom:14}}>
          <div style={{fontFamily:t.fontHead, fontSize:13, fontWeight:800, color:t.textSoft, textTransform:'uppercase', letterSpacing:0.5, marginBottom:8}}>¿Qué tan urgente?</div>
          <div style={{display:'flex', gap:8}}>
            {[
              {k:'critico', label:'🔴 Crítico', sub:'Herido / peligro', c:t.critico},
              {k:'urgente', label:'🟡 Urgente', sub:'Solo / hambriento', c:t.urgente},
              {k:'observacion', label:'🟢 Observar', sub:'Parece bien', c:t.observacion},
            ].map(o => {
              const on = urgency === o.k;
              return (
                <button key={o.k} onClick={() => setUrgency(o.k)} style={{
                  flex:1, padding:'12px 8px', borderRadius:t.radiusSm,
                  background: on ? o.c : t.surface,
                  color: on ? '#fff' : t.text,
                  border: on ? 'none' : `2px solid ${t.border}`,
                  cursor:'pointer', fontFamily:t.fontHead,
                  display:'flex', flexDirection:'column', alignItems:'center', gap:2,
                  boxShadow: on ? `0 6px 16px ${o.c}66` : 'none',
                }}>
                  <span style={{fontSize:14, fontWeight:900}}>{o.label}</span>
                  <span style={{fontSize:10, fontWeight:600, opacity: on ? 0.9 : 0.6}}>{o.sub}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Especie */}
        <div style={{marginBottom:14}}>
          <div style={{fontFamily:t.fontHead, fontSize:13, fontWeight:800, color:t.textSoft, textTransform:'uppercase', letterSpacing:0.5, marginBottom:8}}>Especie</div>
          <div style={{display:'flex', gap:8}}>
            {['perro','gato','otro'].map(s => (
              <button key={s} onClick={() => setSpecies(s)} style={{
                flex:1, padding:'12px', borderRadius:t.radiusSm,
                background: species === s ? t.primary : t.surface,
                color: species === s ? '#fff' : t.text,
                border: species === s ? 'none' : `2px solid ${t.border}`,
                cursor:'pointer', fontFamily:t.fontHead, fontSize:14, fontWeight:800,
                textTransform:'capitalize',
              }}>{s}</button>
            ))}
          </div>
        </div>

        {/* Ubicación */}
        <div style={{padding:'12px 14px', background:t.surface, borderRadius:t.radiusSm, display:'flex', alignItems:'center', gap:10, marginBottom:14, boxShadow:t.shadow}}>
          <div style={{width:40, height:40, borderRadius:20, background:t.primarySoft, display:'flex', alignItems:'center', justifyContent:'center'}}>
            <RPIcon name="location" size={18} color={t.primary}/>
          </div>
          <div style={{flex:1}}>
            <div style={{fontSize:11, color:t.textSoft, fontWeight:700, textTransform:'uppercase', letterSpacing:0.5}}>Ubicación detectada</div>
            <div style={{fontSize:14, fontWeight:800, color:t.text}}>Cra 13 · Chapinero</div>
          </div>
          <RPIcon name="check" size={20} color={t.observacion}/>
        </div>

        {/* Nota */}
        <div style={{padding:'12px 14px', background:t.surface, borderRadius:t.radiusSm, marginBottom:14, boxShadow:t.shadow}}>
          <div style={{fontSize:11, color:t.textSoft, fontWeight:700, textTransform:'uppercase', letterSpacing:0.5, marginBottom:4}}>Descripción</div>
          <div style={{fontSize:14, color:t.text, lineHeight:1.4}}>
            Perrito mestizo, cojea de la pata trasera...
            <span style={{display:'inline-block', width:2, height:14, background:t.primary, verticalAlign:'middle', marginLeft:2, animation:'rpBlink 0.8s infinite'}}/>
          </div>
          <div style={{marginTop:10, display:'flex', gap:6}}>
            {['Herido','Asustado','Flaco','Con collar','Parece perdido'].map(tag => (
              <button key={tag} style={{padding:'5px 10px', borderRadius:99, background: tag==='Herido'?t.critico:t.surfaceAlt, color: tag==='Herido'?'#fff':t.text, border:'none', cursor:'pointer', fontFamily:t.fontHead, fontSize:11, fontWeight:800}}>{tag}</button>
            ))}
          </div>
        </div>

        {/* Tip */}
        <div style={{padding:12, borderRadius:t.radiusSm, background:`${t.accent}33`, display:'flex', gap:10, alignItems:'flex-start'}}>
          <RPIcon name="bolt" size={18} color={t.accentDeep}/>
          <div style={{fontSize:12, color:t.text, lineHeight:1.4}}>
            <b>Tip:</b> mientras más precisa tu foto y descripción, más gente se moviliza. Los casos con foto se rescatan 3x más rápido.
          </div>
        </div>
      </div>

      <div style={{position:'sticky', bottom:0, padding:12, background:`${t.surface}f0`, backdropFilter:'blur(10px)', borderTop:`1px solid ${t.border}`}}>
        <RPButton theme={t} variant="danger" icon="send" size="lg" full onClick={onSubmit}>
          Publicar reporte
        </RPButton>
      </div>
    </div>
  );
};

const RPScreenFeed = ({ theme }) => {
  const t = theme;
  return (
    <div style={{width:'100%', height:'100%', background:t.bg, overflow:'auto', fontFamily:t.fontBody, color:t.text}}>
      {/* Header */}
      <div style={{padding:'14px 16px', display:'flex', alignItems:'center', gap:10, position:'sticky', top:0, background:t.bg, zIndex:2}}>
        <div style={{flex:1, fontFamily:t.fontHead, fontSize:22, fontWeight:900, letterSpacing:-0.5}}>
          Historias
        </div>
        <button style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <RPIcon name="search" size={18} color={t.text}/>
        </button>
      </div>

      {/* Tabs */}
      <div style={{display:'flex', gap:8, padding:'4px 16px 14px', overflowX:'auto'}}>
        {['Todo','Rescates','Cerca de ti','Antes/después','Fundaciones'].map((tab, i) => (
          <button key={tab} style={{
            padding:'8px 16px', borderRadius:99,
            background: i===0 ? t.primary : t.surface,
            color: i===0 ? '#fff' : t.text,
            border: i===0 ? 'none' : `1.5px solid ${t.border}`,
            fontFamily:t.fontHead, fontSize:13, fontWeight:800, cursor:'pointer', flexShrink:0,
          }}>{tab}</button>
        ))}
      </div>

      {/* Historias tipo story */}
      <div style={{display:'flex', gap:12, padding:'0 16px 16px', overflowX:'auto'}}>
        {[
          {n:'Tú', a:RP_DATA.me.avatar, add:true},
          ...RP_DATA.feed.map(f => ({n:f.user.split(' ')[0], a:f.avatar})),
          {n:'Fund.', a:'https://i.pravatar.cc/80?img=68'},
        ].map((s, i) => (
          <div key={i} style={{display:'flex', flexDirection:'column', alignItems:'center', gap:4, flexShrink:0}}>
            <div style={{position:'relative', padding:2, borderRadius:'50%', background: s.add?t.border:`conic-gradient(${t.accent}, ${t.primary}, ${t.critico}, ${t.accent})`}}>
              <div style={{padding:2, borderRadius:'50%', background:t.bg}}>
                <div style={{width:56, height:56, borderRadius:'50%', background:`url(${s.a}) center/cover`}}/>
              </div>
              {s.add && <div style={{position:'absolute', bottom:0, right:0, width:22, height:22, borderRadius:11, background:t.primary, border:`2.5px solid ${t.bg}`, display:'flex', alignItems:'center', justifyContent:'center'}}>
                <RPIcon name="plus" size={12} color="#fff" strokeWidth={3}/>
              </div>}
            </div>
            <span style={{fontSize:11, color:t.textSoft, fontWeight:700}}>{s.n}</span>
          </div>
        ))}
      </div>

      {/* Posts */}
      <div style={{padding:'0 16px 100px'}}>
        {RP_DATA.feed.map(f => (
          <div key={f.id} style={{background:t.surface, borderRadius:t.radius, marginBottom:14, overflow:'hidden', boxShadow:t.shadow}}>
            <div style={{display:'flex', alignItems:'center', gap:10, padding:'12px 14px'}}>
              <RPAvatar src={f.avatar} size={38} border={f.type==='rescate'?t.observacion:f.type==='reporte'?t.critico:t.accent} theme={t}/>
              <div style={{flex:1}}>
                <div style={{display:'flex', alignItems:'center', gap:6}}>
                  <span style={{fontSize:14, fontWeight:800, color:t.text}}>{f.user}</span>
                  {f.type==='rescate' && <span style={{padding:'2px 8px', borderRadius:99, background:t.observacion, color:'#fff', fontSize:10, fontWeight:900, letterSpacing:0.5}}>🎉 RESCATE</span>}
                  {f.type==='reporte' && f.urgency==='critico' && <span style={{padding:'2px 8px', borderRadius:99, background:t.critico, color:'#fff', fontSize:10, fontWeight:900, letterSpacing:0.5}}>🚨 CRÍTICO</span>}
                  {f.type==='antes_despues' && <span style={{padding:'2px 8px', borderRadius:99, background:t.accent, color:'#1A1A2E', fontSize:10, fontWeight:900, letterSpacing:0.5}}>✨ HISTORIA</span>}
                </div>
                <div style={{fontSize:11, color:t.textSoft}}>{f.ago}</div>
              </div>
              <RPIcon name="dots" size={18} color={t.textSoft}/>
            </div>
            <div style={{height:260, background:`url(${f.photo}) center/cover`}}/>
            <div style={{padding:'12px 14px'}}>
              <div style={{fontSize:14, color:t.text, lineHeight:1.45, marginBottom:10}}>{f.text}</div>
              <div style={{display:'flex', alignItems:'center', gap:18}}>
                <span style={{display:'flex', alignItems:'center', gap:5, fontSize:13, fontWeight:800, color:t.text}}>
                  <RPIcon name="heart" size={18} color={t.critico}/> {f.likes}
                </span>
                <span style={{display:'flex', alignItems:'center', gap:5, fontSize:13, fontWeight:800, color:t.textSoft}}>
                  <RPIcon name="comment" size={18}/> {f.comments}
                </span>
                <span style={{display:'flex', alignItems:'center', gap:5, fontSize:13, fontWeight:800, color:t.textSoft}}>
                  <RPIcon name="share" size={18}/> {f.shares}
                </span>
                <div style={{flex:1}}/>
                {f.type==='reporte' && <button style={{padding:'6px 14px', borderRadius:99, background:t.accent, color:'#1A1A2E', fontFamily:t.fontHead, fontSize:12, fontWeight:900, border:'none', cursor:'pointer'}}>Voy por él</button>}
                {f.type==='antes_despues' && <button style={{padding:'6px 14px', borderRadius:99, background:t.primary, color:'#fff', fontFamily:t.fontHead, fontSize:12, fontWeight:900, border:'none', cursor:'pointer'}}>Adoptar</button>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const RPScreenProfile = ({ theme }) => {
  const t = theme;
  const me = RP_DATA.me;
  return (
    <div style={{width:'100%', height:'100%', background:t.bg, overflow:'auto', fontFamily:t.fontBody, color:t.text}}>
      {/* Header con gradiente */}
      <div style={{padding:'20px 16px 30px', background:`linear-gradient(160deg, ${t.primary}, ${t.primary}cc)`, borderRadius:`0 0 ${t.radius}px ${t.radius}px`, color:'#fff', position:'relative'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start'}}>
          <div style={{fontFamily:t.fontHead, fontSize:18, fontWeight:900}}>Mi perfil</div>
          <div style={{display:'flex', gap:8}}>
            <button style={{width:36, height:36, borderRadius:18, background:'rgba(255,255,255,0.2)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name="share" size={16} color="#fff"/>
            </button>
            <button style={{width:36, height:36, borderRadius:18, background:'rgba(255,255,255,0.2)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name="dots" size={16} color="#fff"/>
            </button>
          </div>
        </div>
        <div style={{display:'flex', alignItems:'center', gap:14, marginTop:14}}>
          <div style={{padding:3, borderRadius:'50%', background:t.accent}}>
            <div style={{width:70, height:70, borderRadius:'50%', background:`url(${me.avatar}) center/cover`, border:'3px solid #fff'}}/>
          </div>
          <div>
            <div style={{fontFamily:t.fontHead, fontSize:22, fontWeight:900}}>{me.name}</div>
            <div style={{display:'inline-flex', alignItems:'center', gap:4, padding:'3px 10px', borderRadius:99, background:t.accent, color:'#1A1A2E', fontSize:11, fontWeight:900, marginTop:4}}>
              <RPIcon name="star" size={12}/> {me.level}
            </div>
          </div>
        </div>
        {/* Progreso XP */}
        <div style={{marginTop:14}}>
          <div style={{display:'flex', justifyContent:'space-between', fontSize:12, fontWeight:800, marginBottom:5, opacity:0.95}}>
            <span>{me.points} pts</span><span>Platino en 660 pts</span>
          </div>
          <div style={{height:8, borderRadius:4, background:'rgba(255,255,255,0.25)', overflow:'hidden'}}>
            <div style={{height:'100%', width:'73%', background:t.accent, borderRadius:4}}/>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{display:'flex', gap:10, padding:'14px 16px'}}>
        {[
          {n:me.rescates, l:'Rescates', c:t.observacion, icon:'checkCircle'},
          {n:me.reportes, l:'Reportes', c:t.critico, icon:'pin'},
          {n:me.compartidos, l:'Compartidos', c:t.primary, icon:'share'},
        ].map(s => (
          <div key={s.l} style={{flex:1, padding:14, background:t.surface, borderRadius:t.radiusSm, textAlign:'center', boxShadow:t.shadow}}>
            <div style={{width:36, height:36, borderRadius:18, background:`${s.c}22`, margin:'0 auto 6px', display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name={s.icon} size={18} color={s.c}/>
            </div>
            <div style={{fontFamily:t.fontHead, fontSize:22, fontWeight:900, color:t.text, lineHeight:1}}>{s.n}</div>
            <div style={{fontSize:11, color:t.textSoft, fontWeight:700, marginTop:2}}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Insignias */}
      <div style={{padding:'0 16px 14px'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
          <div style={{fontFamily:t.fontHead, fontSize:15, fontWeight:900}}>Insignias</div>
          <span style={{fontSize:12, color:t.primary, fontWeight:800}}>Ver todas →</span>
        </div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:10}}>
          {me.badges.map(b => (
            <div key={b.id} style={{padding:'14px 8px', background:t.surface, borderRadius:t.radiusSm, textAlign:'center', boxShadow:t.shadow, opacity: b.got ? 1 : 0.4}}>
              <div style={{fontSize:32, marginBottom:4, filter: b.got ? 'none' : 'grayscale(1)'}}>{b.icon}</div>
              <div style={{fontSize:11, color:t.text, fontWeight:800, lineHeight:1.2}}>{b.name}</div>
              {!b.got && <div style={{fontSize:9, color:t.textSoft, marginTop:2}}>Por desbloquear</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Aliados cerca */}
      <div style={{padding:'0 16px 100px'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
          <div style={{fontFamily:t.fontHead, fontSize:15, fontWeight:900}}>Aliados cerca de ti</div>
          <span style={{fontSize:12, color:t.primary, fontWeight:800}}>Ver mapa →</span>
        </div>
        {RP_DATA.allies.map((a, i) => (
          <div key={i} style={{display:'flex', alignItems:'center', gap:12, padding:12, background:t.surface, borderRadius:t.radiusSm, marginBottom:8, boxShadow:t.shadow}}>
            <div style={{width:42, height:42, borderRadius:21, background: a.type==='vet'?`${t.observacion}22`:`${t.accent}33`, display:'flex', alignItems:'center', justifyContent:'center'}}>
              <RPIcon name={a.type==='vet'?'vet':'home'} size={19} color={a.type==='vet'?t.observacion:t.accentDeep}/>
            </div>
            <div style={{flex:1}}>
              <div style={{fontSize:14, fontWeight:800, color:t.text}}>{a.name}</div>
              <div style={{fontSize:11, color:t.textSoft}}>{a.distance} · {a.disc}</div>
            </div>
            <div style={{width:8, height:8, borderRadius:4, background:a.open?t.observacion:t.textSoft}}/>
          </div>
        ))}
      </div>
    </div>
  );
};

window.RPScreenReport = RPScreenReport;
window.RPScreenFeed = RPScreenFeed;
window.RPScreenProfile = RPScreenProfile;
