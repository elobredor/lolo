// App shell — navegación entre pantallas + bottom nav + device frame

const RPBottomNav = ({ theme, tab, onChange }) => {
  const t = theme;
  const items = [
    { k: 'map', icon: 'map', label: 'Mapa' },
    { k: 'feed', icon: 'layers', label: 'Historias' },
    { k: 'report', icon: 'plus', label: '', big: true },
    { k: 'chat', icon: 'chat', label: 'Chat' },
    { k: 'profile', icon: 'user', label: 'Perfil' },
  ];
  return (
    <div style={{
      position:'absolute', left:0, right:0, bottom:0, zIndex:20,
      display:'flex', alignItems:'center', justifyContent:'space-around',
      padding:'8px 8px 12px', background:`${t.surface}ee`, backdropFilter:'blur(10px)',
      borderTop:`1px solid ${t.border}`,
    }}>
      {items.map(i => {
        const active = tab === i.k;
        if (i.big) return (
          <button key={i.k} onClick={() => onChange(i.k)} style={{
            width:56, height:56, borderRadius:28, border:'none', cursor:'pointer',
            background: t.critico, color:'#fff',
            boxShadow: `0 8px 20px ${t.critico}66`, marginTop:-20,
            display:'flex', alignItems:'center', justifyContent:'center',
          }}>
            <RPIcon name="plus" size={26} color="#fff" strokeWidth={3}/>
          </button>
        );
        return (
          <button key={i.k} onClick={() => onChange(i.k)} style={{
            flex:1, padding:'6px 4px', border:'none', background:'transparent', cursor:'pointer',
            display:'flex', flexDirection:'column', alignItems:'center', gap:3,
            color: active ? t.primary : t.textSoft,
          }}>
            <RPIcon name={i.icon} size={22} color={active ? t.primary : t.textSoft} strokeWidth={active ? 2.4 : 2}/>
            <span style={{fontSize:10, fontWeight:active?900:700, fontFamily:t.fontHead}}>{i.label}</span>
          </button>
        );
      })}
    </div>
  );
};

// Chat mini screen (para completar tab)
const RPScreenChat = ({ theme }) => {
  const t = theme;
  const chats = [
    { n: 'Rescate Peludito', last: 'Carlos: Estoy a 2 cuadras', ago: '1m', unread: 3, pic: RP_DATA.cases[0].photo, active: true },
    { n: 'Vet Amigos', last: 'Ya tenemos cupo para...', ago: '23m', unread: 0, pic: 'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=200' },
    { n: 'Fundación Patitas', last: 'Canela busca familia 💛', ago: '2h', unread: 1, pic: RP_DATA.cases[2].photo },
    { n: 'Rescate Negrito ✓', last: 'Misión cumplida equipo!', ago: 'ayer', unread: 0, pic: RP_DATA.cases[3].photo },
  ];
  return (
    <div style={{width:'100%', height:'100%', background:t.bg, overflow:'auto', fontFamily:t.fontBody, color:t.text}}>
      <div style={{padding:'14px 16px', display:'flex', alignItems:'center', gap:10}}>
        <div style={{flex:1, fontFamily:t.fontHead, fontSize:22, fontWeight:900, letterSpacing:-0.5}}>Chats</div>
        <button style={{width:40, height:40, borderRadius:20, background:t.surface, border:'none', boxShadow:t.shadow, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <RPIcon name="search" size={18} color={t.text}/>
        </button>
      </div>
      <div style={{padding:'0 16px 100px'}}>
        {chats.map((c, i) => (
          <div key={i} style={{display:'flex', gap:12, padding:'12px', background:c.active?t.surfaceAlt:t.surface, borderRadius:t.radiusSm, marginBottom:8, boxShadow:t.shadow, alignItems:'center', cursor:'pointer'}}>
            <div style={{position:'relative'}}>
              <div style={{width:52, height:52, borderRadius:26, background:`url(${c.pic}) center/cover`, flexShrink:0}}/>
              {c.active && <div style={{position:'absolute', bottom:-2, right:-2, padding:'2px 6px', borderRadius:8, background:t.critico, color:'#fff', fontSize:9, fontWeight:900, border:`2px solid ${t.surfaceAlt}`}}>LIVE</div>}
            </div>
            <div style={{flex:1, minWidth:0}}>
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:3}}>
                <span style={{fontSize:14, fontWeight:800, color:t.text}}>{c.n}</span>
                <span style={{fontSize:11, color:c.unread?t.primary:t.textSoft, fontWeight:c.unread?900:600}}>{c.ago}</span>
              </div>
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:8}}>
                <span style={{fontSize:13, color:t.textSoft, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1}}>{c.last}</span>
                {c.unread>0 && <div style={{minWidth:20, height:20, padding:'0 6px', borderRadius:10, background:t.primary, color:'#fff', fontSize:11, fontWeight:900, display:'flex', alignItems:'center', justifyContent:'center'}}>{c.unread}</div>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const RPApp = ({ theme }) => {
  const t = theme;
  const [tab, setTab] = React.useState('map');
  const [detailId, setDetailId] = React.useState(null);
  const [reporting, setReporting] = React.useState(false);

  return (
    <div style={{
      width:'100%', height:'100%', position:'relative', background:t.bg,
      fontFamily: t.fontBody, color: t.text,
    }}>
      {detailId ? (
        <RPScreenDetail theme={t} caseId={detailId} onBack={() => setDetailId(null)}/>
      ) : reporting ? (
        <RPScreenReport theme={t} onBack={() => setReporting(false)} onSubmit={() => setReporting(false)}/>
      ) : (
        <>
          {tab === 'map' && <RPScreenMap theme={t} onNav={k => k==='report'?setReporting(true):null} onOpenCase={id => setDetailId(id)}/>}
          {tab === 'feed' && <RPScreenFeed theme={t}/>}
          {tab === 'chat' && <RPScreenChat theme={t}/>}
          {tab === 'profile' && <RPScreenProfile theme={t}/>}
        </>
      )}
      {!detailId && !reporting && (
        <RPBottomNav theme={t} tab={tab} onChange={k => {
          if (k === 'report') setReporting(true);
          else setTab(k);
        }}/>
      )}
    </div>
  );
};

window.RPApp = RPApp;
window.RPBottomNav = RPBottomNav;
window.RPScreenChat = RPScreenChat;
