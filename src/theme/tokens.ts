export const tokens = {
	color: {
		bg:           '#FFF4E0',
		surface:      '#FFFFFF',
		surfaceAlt:   '#FFE9C2',
		surfaceDeep:  '#3C2A19',
		text:         '#2A1E14',
		textSoft:     '#7A6650',
		textOnDark:   '#FFF4E0',
		primary:      '#E08A2E',
		primaryDeep:  '#B5651D',
		primarySoft:  '#FFE2BC',
		accent:       '#F4B400',
		danger:       '#E84545',
		success:      '#2BB673',
		pastelPink:   '#FFD9D9',
		pastelMint:   '#CFEFDE',
		pastelSky:    '#D6E9F7',
		border:       '#F0DEB8',
		borderSoft:   '#FAEDD2',
	},
	radius: {
		sm:   14,
		md:   18,
		lg:   24,
		pill: 999,
	},
	spacing: {
		xs:  4,
		sm:  8,
		md:  14,
		lg:  20,
		xl:  28,
	},
	shadow: {
		sm: {
			shadowColor:   '#B5651D',
			shadowOpacity: 0.08,
			shadowRadius:  14,
			shadowOffset:  { width: 0, height: 4 },
			elevation:     3,
		},
		md: {
			shadowColor:   '#B5651D',
			shadowOpacity: 0.12,
			shadowRadius:  30,
			shadowOffset:  { width: 0, height: 10 },
			elevation:     8,
		},
	},
	font: {
		head: 'Nunito_900Black',
		body: 'Nunito_700Bold',
		soft: 'Nunito_600SemiBold',
	},
} as const;

export type Theme = typeof tokens;
