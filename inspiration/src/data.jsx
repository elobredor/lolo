// Datos mock compartidos para rescaPET
// Fotos de Unsplash (perros/gatos), nombres locales
const RP_DATA = {
  // Casos activos en el mapa
  cases: [
    {
      id: 'c1',
      name: 'Peludito',
      species: 'perro',
      urgency: 'critico', // critico | urgente | observacion
      status: 'en_camino', // avistado | en_camino | en_rescate | rescatado | hogar_temporal | adoptado
      photo: 'https://images.unsplash.com/photo-1583511655802-41f35cfecdf6?w=600&q=80',
      location: 'Cra 13 · Chapinero',
      distance: '320 m',
      ago: 'hace 7 min',
      reporter: 'María J.',
      reporterAvatar: 'https://i.pravatar.cc/80?img=47',
      description: 'Perrito mestizo, cojea de la pata trasera. Está junto al parque, parece asustado. Tiene una herida en el lomo.',
      viewers: 47,
      comingCount: 2,
      coming: [
        { name: 'Carlos R.', avatar: 'https://i.pravatar.cc/80?img=12', eta: '4 min', mode: 'caminando' },
        { name: 'Sofía M.', avatar: 'https://i.pravatar.cc/80?img=25', eta: '12 min', mode: 'carro' },
      ],
      timeline: [
        { t: 'hace 7 min', who: 'María J.', action: 'reportó el caso', icon: 'report' },
        { t: 'hace 5 min', who: 'Andrés P.', action: 'confirmó avistamiento', icon: 'eye' },
        { t: 'hace 3 min', who: 'Carlos R.', action: 'va en camino · 4 min', icon: 'run' },
        { t: 'hace 1 min', who: 'Sofía M.', action: 'va en camino · 12 min', icon: 'run' },
      ],
      lat: 45, lng: 55, // % en el mapa
    },
    {
      id: 'c2',
      name: 'Sin nombre',
      species: 'gato',
      urgency: 'urgente',
      status: 'avistado',
      photo: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&q=80',
      location: 'Cll 85 · Zona Rosa',
      distance: '1.2 km',
      ago: 'hace 22 min',
      reporter: 'Luis F.',
      reporterAvatar: 'https://i.pravatar.cc/80?img=33',
      description: 'Gatito naranja, muy flaco. Se ve hambriento, está en la terraza de un café.',
      viewers: 18,
      comingCount: 0,
      coming: [],
      timeline: [
        { t: 'hace 22 min', who: 'Luis F.', action: 'reportó el caso', icon: 'report' },
      ],
      lat: 30, lng: 35,
    },
    {
      id: 'c3',
      name: 'Canela',
      species: 'perro',
      urgency: 'observacion',
      status: 'hogar_temporal',
      photo: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=600&q=80',
      location: 'Kennedy · Hogar de Paz',
      distance: '5.6 km',
      ago: 'hace 2 días',
      reporter: 'Fundación Patitas',
      reporterAvatar: 'https://i.pravatar.cc/80?img=68',
      description: 'Ya en hogar temporal. Recuperándose de sarna. Busca familia.',
      viewers: 203,
      comingCount: 0,
      coming: [],
      timeline: [
        { t: 'hace 2 días', who: 'Ana M.', action: 'reportó el caso', icon: 'report' },
        { t: 'hace 2 días', who: 'Diego R.', action: 'rescató', icon: 'check' },
        { t: 'hace 1 día', who: 'Hogar de Paz', action: 'hogar temporal', icon: 'home' },
      ],
      lat: 70, lng: 70,
    },
    {
      id: 'c4',
      name: 'Negrito',
      species: 'perro',
      urgency: 'critico',
      status: 'rescatado',
      photo: 'https://images.unsplash.com/photo-1477884213360-7e9d7dcc1e48?w=600&q=80',
      location: 'Suba · Av. Boyacá',
      distance: '3.1 km',
      ago: 'hace 4 h',
      reporter: 'Paula T.',
      reporterAvatar: 'https://i.pravatar.cc/80?img=5',
      description: 'Atropellado. Ya fue llevado a veterinaria aliada.',
      viewers: 89,
      comingCount: 0,
      coming: [],
      timeline: [
        { t: 'hace 4 h', who: 'Paula T.', action: 'reportó el caso', icon: 'report' },
        { t: 'hace 3 h', who: 'Rescue Team', action: 'rescató', icon: 'check' },
        { t: 'hace 2 h', who: 'Vet Amigos', action: 'en tratamiento', icon: 'med' },
      ],
      lat: 20, lng: 75,
    },
  ],

  // Feed social
  feed: [
    {
      id: 'f1',
      type: 'rescate',
      user: 'Diego R.',
      avatar: 'https://i.pravatar.cc/80?img=14',
      ago: 'hace 30 min',
      photo: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800&q=80',
      text: '¡Rescatamos a Lola! Estaba escondida debajo de un carro en la 7ma. Ahora va camino al vet. 🎉',
      likes: 234, comments: 42, shares: 18,
    },
    {
      id: 'f2',
      type: 'reporte',
      user: 'María J.',
      avatar: 'https://i.pravatar.cc/80?img=47',
      ago: 'hace 7 min',
      photo: 'https://images.unsplash.com/photo-1583511655802-41f35cfecdf6?w=800&q=80',
      text: 'Peludito · Cra 13 · CRÍTICO. Tiene una herida en el lomo. 47 personas ven esto.',
      likes: 58, comments: 12, shares: 34,
      urgency: 'critico',
    },
    {
      id: 'f3',
      type: 'antes_despues',
      user: 'Fundación Patitas',
      avatar: 'https://i.pravatar.cc/80?img=68',
      ago: 'hace 3 h',
      photo: 'https://images.unsplash.com/photo-1558788353-f76d92427f16?w=800&q=80',
      text: 'Antes y después: Canela llegó con sarna severa. Hoy busca familia. ¿Te animas? 💛',
      likes: 1200, comments: 189, shares: 412,
    },
  ],

  // Rescatista actual
  me: {
    name: 'Valentina Ríos',
    avatar: 'https://i.pravatar.cc/80?img=49',
    level: 'Rescatista Oro',
    points: 1840,
    rescates: 12,
    reportes: 34,
    compartidos: 156,
    badges: [
      { id: 'b1', icon: '🏅', name: 'Primer rescate', got: true },
      { id: 'b2', icon: '🔥', name: 'Racha x10', got: true },
      { id: 'b3', icon: '🚨', name: 'Respuesta rápida', got: true },
      { id: 'b4', icon: '💛', name: 'Padrino', got: false },
      { id: 'b5', icon: '🏠', name: 'Hogar temporal', got: false },
      { id: 'b6', icon: '👑', name: 'Rescatista Platino', got: false },
    ],
  },

  // Veterinarios aliados y hogares
  allies: [
    { type: 'vet', name: 'Vet Amigos', distance: '800 m', open: true, disc: '30% descuento aliados' },
    { type: 'vet', name: 'ClinicaPet 24h', distance: '2.1 km', open: true, disc: 'Emergencias gratis' },
    { type: 'hogar', name: 'Casa de Ana', distance: '1.3 km', open: true, disc: '2 cupos · perros chicos' },
    { type: 'hogar', name: 'Hogar de Paz', distance: '5.6 km', open: true, disc: '5 cupos' },
  ],

  // Labels de estado
  statusLabel: {
    avistado: 'Avistado',
    en_camino: 'Alguien va',
    en_rescate: 'En rescate',
    rescatado: 'Rescatado',
    hogar_temporal: 'Hogar temporal',
    adoptado: 'Adoptado',
  },
  urgencyLabel: {
    critico: 'CRÍTICO',
    urgente: 'Urgente',
    observacion: 'Observación',
  },
};

window.RP_DATA = RP_DATA;
