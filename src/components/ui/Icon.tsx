import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
	| 'paw'
	| 'location'
	| 'camera'
	| 'plus'
	| 'close'
	| 'arrowLeft'
	| 'check'
	| 'checkCircle'
	| 'bell'
	| 'heart'
	| 'send'
	| 'chat'
	| 'eye'
	| 'share'
	| 'bolt'
	| 'flag'
	| 'hand'
	| 'run'
	| 'clock'
	| 'star'
	| 'dots'
	| 'home'
	| 'med'
	| 'vet'
	| 'layers'
	| 'filter'
	| 'search'
	| 'mic'
	| 'gift'
	| 'map'
	| 'comment'
	| 'shield'
	| 'pin'
	| 'arrow'
	| 'flip'
	| 'gallery'
	| 'user'
	| 'sparkle'
	| 'list'
	| 'rays'
	| 'mapPin'
	| 'phone';

interface IconProps {
	name: IconName;
	size?: number;
	color?: string;
	sw?: number;
}

const PATHS: Record<IconName, ReactNode> = {
	paw: (
		<>
			<Circle cx="7" cy="9" r="1.8" />
			<Circle cx="12" cy="6.5" r="1.8" />
			<Circle cx="17" cy="9" r="1.8" />
			<Circle cx="5" cy="14" r="1.5" />
			<Circle cx="19" cy="14" r="1.5" />
			<Path d="M8 18c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z" />
		</>
	),
	location: (
		<>
			<Path d="M12 21s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z" />
			<Circle cx="12" cy="9" r="2.5" />
		</>
	),
	camera: (
		<>
			<Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
			<Circle cx="12" cy="13.5" r="3.5" />
		</>
	),
	plus: (
		<Path d="M12 5v14M5 12h14" />
	),
	close: (
		<Path d="M6 6l12 12M18 6L6 18" />
	),
	arrowLeft: (
		<Path d="M19 12H5M11 6l-6 6 6 6" />
	),
	check: (
		<Path d="M4 12l5 5L20 6" />
	),
	checkCircle: (
		<>
			<Circle cx="12" cy="12" r="9" />
			<Path d="M8 12l3 3 5-5" />
		</>
	),
	bell: (
		<>
			<Path d="M6 9a6 6 0 0112 0v4l2 3H4l2-3V9z" />
			<Path d="M10 19a2 2 0 004 0" />
		</>
	),
	heart: (
		<Path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" />
	),
	send: (
		<Path d="M4 12l16-8-5 18-3-7-8-3z" />
	),
	chat: (
		<>
			<Path d="M4 5h16v10H8l-4 4V5z" />
			<Path d="M8 9h8M8 12h5" />
		</>
	),
	eye: (
		<>
			<Path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
			<Circle cx="12" cy="12" r="3" />
		</>
	),
	share: (
		<>
			<Circle cx="6" cy="12" r="2.5" />
			<Circle cx="18" cy="6" r="2.5" />
			<Circle cx="18" cy="18" r="2.5" />
			<Path d="M8.2 11l7.6-4M8.2 13l7.6 4" />
		</>
	),
	bolt: (
		<Path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
	),
	flag: (
		<Path d="M12 2a6 6 0 016 6c0 4-6 13-6 13S6 12 6 8a6 6 0 016-6z" />
	),
	hand: (
		<>
			<Path d="M9 11V5.5a1.25 1.25 0 012.5 0V11" />
			<Path d="M11.5 11V4a1.25 1.25 0 012.5 0v7" />
			<Path d="M14 11V5a1.25 1.25 0 012.5 0v8c0 3.8-2.4 6-6 6s-6-2.2-6-6v-2a1.25 1.25 0 012.5 0v1" />
		</>
	),
	run: (
		<>
			<Circle cx="13" cy="4" r="2" />
			<Path d="M7 10l4-3 3 3 3 2-2 4M10 15l-3 6M14 14l3 6" />
		</>
	),
	clock: (
		<>
			<Circle cx="12" cy="12" r="9" />
			<Path d="M12 7v5l3 2" />
		</>
	),
	star: (
		<Path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3z" />
	),
	dots: (
		<>
			<Circle cx="5" cy="12" r="1.5" />
			<Circle cx="12" cy="12" r="1.5" />
			<Circle cx="19" cy="12" r="1.5" />
		</>
	),
	home: (
		<Path d="M4 11L12 4l8 7v9h-5v-6H9v6H4v-9z" />
	),
	med: (
		<>
			<Rect x="4" y="8" width="16" height="12" rx="2" />
			<Path d="M8 8V5h8v3M12 12v4M10 14h4" />
		</>
	),
	vet: (
		<>
			<Path d="M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7l8-4z" />
			<Path d="M12 8v6M9 11h6" />
		</>
	),
	layers: (
		<>
			<Path d="M12 3l9 5-9 5-9-5 9-5z" />
			<Path d="M3 13l9 5 9-5M3 18l9 5 9-5" />
		</>
	),
	filter: (
		<Path d="M4 5h16M7 12h10M10 19h4" />
	),
	search: (
		<>
			<Circle cx="11" cy="11" r="7" />
			<Path d="M20 20l-4-4" />
		</>
	),
	mic: (
		<>
			<Rect x="9" y="3" width="6" height="12" rx="3" />
			<Path d="M5 11a7 7 0 0014 0M12 18v3" />
		</>
	),
	gift: (
		<>
			<Rect x="4" y="9" width="16" height="11" rx="1" />
			<Path d="M2 9h20M12 9v11M9 9c-3 0-4-4-1-4s3 4 3 4zM15 9c3 0 4-4 1-4s-3 4-3 4z" />
		</>
	),
	map: (
		<>
			<Path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
			<Path d="M9 4v14M15 6v14" />
		</>
	),
	comment: (
		<Path d="M4 5h16v12H8l-4 4V5z" />
	),
	shield: (
		<Path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z" />
	),
	pin: (
		<>
			<Path d="M12 2a6 6 0 016 6c0 4-6 13-6 13S6 12 6 8a6 6 0 016-6z" />
			<Circle cx="12" cy="8" r="2" />
		</>
	),
	arrow: (
		<Path d="M5 12h14M13 6l6 6-6 6" />
	),
	flip: (
		<Path d="M20 7H4M4 7l4-4M4 7l4 4M4 17h16M16 17l4 4M16 17l4-4" />
	),
	gallery: (
		<>
			<Rect x="3" y="3" width="18" height="18" rx="2" />
			<Circle cx="8.5" cy="8.5" r="1.5" />
			<Path d="M21 15l-5-5L5 21" />
		</>
	),
	user: (
		<>
			<Circle cx="12" cy="8" r="4" />
			<Path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
		</>
	),
	/**
	 * sparkle — used in rescue/planner hero card
	 * 4-point star burst
	 */
	sparkle: (
		<Path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" />
	),
	/**
	 * list — used for the Planner tab pill
	 * Simple 3-line list with left rule
	 */
	list: (
		<>
			<Rect x="3" y="4" width="18" height="16" rx="2.5" />
			<Path d="M8 9h8M8 13h8M8 17h5" />
		</>
	),
	/**
	 * rays — concentric arcs, used in evolution / signal metaphor
	 */
	mapPin: (
		<>
			<Path d="M12 21s-7-7-7-12a7 7 0 1114 0c0 5-7 12-7 12z" />
			<Circle cx="12" cy="9" r="2.5" />
		</>
	),
	phone: (
		<Path d="M6 3h4l2 5-2.5 1.5a11 11 0 005 5L16 12l5 2v4a2 2 0 01-2 2A17 17 0 013 5a2 2 0 012-2z" />
	),
	rays: (
		<>
			<Circle cx="12" cy="12" r="2.5" />
			<Path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4" />
			<Path d="M19.1 4.9a11 11 0 010 14.2M4.9 19.1a11 11 0 010-14.2" />
		</>
	),
};

export function Icon({ name, size = 20, color = '#2A1E14', sw = 2 }: IconProps) {
	return (
		<Svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke={color}
			strokeWidth={sw}
			strokeLinecap="round"
			strokeLinejoin="round"
			style={{ flexShrink: 0 }}
		>
			{PATHS[name] ?? null}
		</Svg>
	);
}
