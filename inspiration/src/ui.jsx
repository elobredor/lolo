// Iconos SVG de rescaPET (stroke, estilo redondeado juguetón)
const RPIcon = ({ name, size = 20, color = 'currentColor', strokeWidth = 2 }) => {
  const c = color, sw = strokeWidth;
  const paths = {
    map: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></>,
    bell: <><path d="M6 9a6 6 0 0112 0v4l2 3H4l2-3V9z"/><path d="M10 19a2 2 0 004 0"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></>,
    heart: <><path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/></>,
    share: <><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/></>,
    comment: <><path d="M4 5h16v12H8l-4 4V5z"/></>,
    paw: <><circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><circle cx="5" cy="14" r="1.5"/><circle cx="19" cy="14" r="1.5"/><path d="M8 18c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></>,
    filter: <><path d="M4 5h16M7 12h10M10 19h4"/></>,
    location: <><path d="M12 21s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    arrowLeft: <><path d="M19 12H5M11 6l-6 6 6 6"/></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
    run: <><circle cx="13" cy="4" r="2"/><path d="M7 10l4-3 3 3 3 2-2 4M10 15l-3 6M14 14l3 6"/></>,
    check: <><path d="M4 12l5 5L20 6"/></>,
    checkCircle: <><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-5"/></>,
    home: <><path d="M4 11L12 4l8 7v9h-5v-6H9v6H4v-9z"/></>,
    med: <><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M8 8V5h8v3M12 12v4M10 14h4"/></>,
    close: <><path d="M6 6l12 12M18 6L6 18"/></>,
    bolt: <><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></>,
    shield: <><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z"/></>,
    chat: <><path d="M4 5h16v10H8l-4 4V5z"/><path d="M8 9h8M8 12h5"/></>,
    star: <><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3z"/></>,
    vet: <><path d="M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7l8-4z"/><path d="M12 8v6M9 11h6"/></>,
    send: <><path d="M4 12l16-8-5 18-3-7-8-3z"/></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></>,
    pin: <><path d="M12 2a6 6 0 016 6c0 4-6 13-6 13S6 12 6 8a6 6 0 016-6z"/><circle cx="12" cy="8" r="2"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    gift: <><rect x="4" y="9" width="16" height="11" rx="1"/><path d="M2 9h20M12 9v11M9 9c-3 0-4-4-1-4s3 4 3 4zM15 9c3 0 4-4 1-4s-3 4-3 4z"/></>,
    dots: <><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></>,
    layers: <><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5M3 18l9 5 9-5"/></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
      {paths[name] || null}
    </svg>
  );
};

// Logo rescaPET - variaciones
const RPLogo = ({ variant = 'primary', theme, size = 36 }) => {
  const t = theme;
  // variant 'primary' = huella con corazón dentro + texto
  // variant 'mark' = solo el símbolo
  // variant 'chat' = bocadillo con oreja
  if (variant === 'mark') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <rect x="2" y="2" width="36" height="36" rx="12" fill={t.primary}/>
        <circle cx="13" cy="15" r="3" fill={t.accent}/>
        <circle cx="20" cy="12" r="3" fill={t.accent}/>
        <circle cx="27" cy="15" r="3" fill={t.accent}/>
        <circle cx="10" cy="22" r="2.2" fill={t.accent}/>
        <circle cx="30" cy="22" r="2.2" fill={t.accent}/>
        <path d="M13 27c0-3.5 3-5 7-5s7 1.5 7 5-3 4-7 4-7-.5-7-4z" fill={t.accent}/>
      </svg>
    );
  }
  if (variant === 'chat') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <path d="M5 10 Q5 5 10 5 L30 5 Q35 5 35 10 L35 24 Q35 29 30 29 L22 29 L16 35 L16 29 L10 29 Q5 29 5 24 Z" fill={t.accent}/>
        <circle cx="14" cy="5" r="4" fill={t.accent}/>
        <circle cx="26" cy="5" r="4" fill={t.accent}/>
        <path d="M14 16c0-2.5 2.5-4 6-4s6 1.5 6 4-2.5 3-6 3-6-.5-6-3z" fill={t.primary}/>
        <circle cx="15" cy="13" r="1.5" fill={t.primary}/>
        <circle cx="25" cy="13" r="1.5" fill={t.primary}/>
      </svg>
    );
  }
  // Primary: mark + wordmark
  return (
    <div style={{display:'flex', alignItems:'center', gap:8}}>
      <RPLogo variant="mark" theme={t} size={size}/>
      <span style={{
        fontFamily: t.fontHead, fontWeight: 900, fontSize: size * 0.58,
        color: t.text, letterSpacing: -0.5,
      }}>
        resca<span style={{color: t.primary}}>PET</span>
      </span>
    </div>
  );
};

// Badge de urgencia
const RPUrgencyBadge = ({ level, theme, compact = false }) => {
  const t = theme;
  const map = {
    critico: { bg: t.critico, fg: '#fff', label: '🔴 CRÍTICO', dot: t.critico },
    urgente: { bg: t.urgente, fg: '#1A1A2E', label: '🟡 Urgente', dot: t.urgente },
    observacion: { bg: t.observacion, fg: '#fff', label: '🟢 Observación', dot: t.observacion },
  };
  const c = map[level];
  if (compact) {
    return <span style={{
      display:'inline-flex', alignItems:'center', gap:6,
      fontSize:11, fontWeight:800, color: c.bg, textTransform:'uppercase', letterSpacing:0.5,
    }}><span style={{width:8, height:8, borderRadius:4, background:c.dot, boxShadow:`0 0 0 3px ${c.bg}33`}}/>{level.toUpperCase()}</span>;
  }
  return <span style={{
    display:'inline-flex', alignItems:'center', gap:5,
    padding:'4px 10px', borderRadius:99,
    background:c.bg, color:c.fg,
    fontFamily: t.fontHead, fontSize:11, fontWeight:900, letterSpacing:0.5,
  }}>{c.label}</span>;
};

// Botón pill
const RPButton = ({ children, theme, variant = 'primary', size = 'md', icon, onClick, full, style = {} }) => {
  const t = theme;
  const sizes = {
    sm: { p: '8px 14px', fs: 13, h: 34 },
    md: { p: '12px 20px', fs: 15, h: 44 },
    lg: { p: '16px 24px', fs: 17, h: 54 },
  };
  const variants = {
    primary: { bg: t.primary, fg: '#fff', shadow: `0 4px 12px ${t.primary}44` },
    accent: { bg: t.accent, fg: '#1A1A2E', shadow: `0 4px 12px ${t.accent}66` },
    ghost: { bg: 'transparent', fg: t.text, shadow: 'none', border: `1.5px solid ${t.border}` },
    danger: { bg: t.critico, fg: '#fff', shadow: `0 4px 12px ${t.critico}55` },
    soft: { bg: t.primarySoft, fg: t.primary, shadow: 'none' },
  };
  const s = sizes[size], v = variants[variant];
  return (
    <button onClick={onClick} style={{
      padding: s.p, height: s.h,
      fontSize: s.fs, fontWeight: 800, fontFamily: t.fontHead,
      background: v.bg, color: v.fg, border: v.border || 'none',
      borderRadius: 99, boxShadow: v.shadow,
      display:'inline-flex', alignItems:'center', justifyContent:'center', gap:8,
      cursor:'pointer', width: full ? '100%' : 'auto', flexShrink:0,
      transition:'transform .1s', ...style,
    }}
    onMouseDown={e=>e.currentTarget.style.transform='scale(0.96)'}
    onMouseUp={e=>e.currentTarget.style.transform='scale(1)'}
    onMouseLeave={e=>e.currentTarget.style.transform='scale(1)'}>
      {icon && <RPIcon name={icon} size={s.fs + 3}/>}
      {children}
    </button>
  );
};

// Avatar con posible borde de color
const RPAvatar = ({ src, size = 36, border, theme }) => (
  <div style={{
    width:size, height:size, borderRadius:'50%',
    background:`url(${src}) center/cover`,
    boxShadow: border ? `0 0 0 2.5px ${theme.surface}, 0 0 0 4.5px ${border}` : 'none',
    flexShrink:0,
  }}/>
);

// Estado del caso como chip
const RPStatusChip = ({ status, theme }) => {
  const t = theme;
  const map = {
    avistado: { bg: t.surfaceAlt, fg: t.text, icon: 'eye', label: 'Avistado' },
    en_camino: { bg: t.accent, fg: '#1A1A2E', icon: 'run', label: 'Alguien va' },
    en_rescate: { bg: t.urgente, fg: '#1A1A2E', icon: 'bolt', label: 'En rescate' },
    rescatado: { bg: t.observacion, fg: '#fff', icon: 'checkCircle', label: 'Rescatado' },
    hogar_temporal: { bg: t.primarySoft, fg: t.primary, icon: 'home', label: 'Hogar temporal' },
    adoptado: { bg: t.primary, fg: '#fff', icon: 'heart', label: 'Adoptado' },
  };
  const c = map[status] || map.avistado;
  return <span style={{
    display:'inline-flex', alignItems:'center', gap:5,
    padding:'5px 10px 5px 8px', borderRadius:99,
    background:c.bg, color:c.fg,
    fontFamily: t.fontHead, fontSize:12, fontWeight:800,
  }}>
    <RPIcon name={c.icon} size={13}/>
    {c.label}
  </span>;
};

Object.assign(window, { RPIcon, RPLogo, RPUrgencyBadge, RPButton, RPAvatar, RPStatusChip });
