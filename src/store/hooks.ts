import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';

import type { AppDispatch, RootState } from '@/store';

/**
 * Hooks tipados — usar siempre estos en vez de `useDispatch` / `useSelector`
 * crudos. Así no hay que escribir `RootState` en cada selector.
 *
 *   const userData = useAppSelector((s) => s.auth.userData);
 *   const dispatch = useAppDispatch();
 */
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
