import { createContext, useContext, type ReactNode } from 'react';

import { tokens, type Theme } from '@/theme/tokens';

const ThemeCtx = createContext<Theme>(tokens);

export function useTheme(): Theme {
	return useContext(ThemeCtx);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	return <ThemeCtx.Provider value={tokens}>{children}</ThemeCtx.Provider>;
}
