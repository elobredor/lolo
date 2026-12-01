import { createSlice, createSelector, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '@/store';
import type { RescueCase } from '@/types/case';
import { mergeRescueCase } from '@/utils/mergeRescueCase';

interface CasesState {
	items:     RescueCase[];
	nearbyIds: string[];
	loading:   boolean;
	error:     string | null;
	lastFetch: number | null;   // timestamp ms
}

const initialState: CasesState = {
	items:     [],
	nearbyIds: [],
	loading:   false,
	error:     null,
	lastFetch: null,
};

const casesSlice = createSlice({
	name: 'cases',
	initialState,
	reducers: {
		fetchStart: (state) => {
			state.loading = true;
			state.error   = null;
		},
		fetchSuccess: (state, action: PayloadAction<RescueCase[]>) => {
			state.loading = false;
            state.nearbyIds = action.payload.map(c => c.id);
            for (const incoming of action.payload) {
              const idx = state.items.findIndex(c => c.id === incoming.id);
              if (idx < 0) state.items.push(incoming);
              else state.items[idx] = mergeRescueCase(incoming, state.items[idx]);
            }
			state.lastFetch = Date.now();
		},
		fetchError: (state, action: PayloadAction<string>) => {
			state.loading = false;
			state.error   = action.payload;
		},
		/**
		 * Upserts a single case into the list.
		 * - If a case with the same id already exists, it is replaced.
		 * - Otherwise the case is appended.
		 * Used by the detail screen to keep the store in sync after a
		 * per-case GET without invalidating the full list.
		 */
		upsertCase: (state, action: PayloadAction<RescueCase>) => {
			const idx = state.items.findIndex((c) => c.id === action.payload.id);
			if (idx !== -1) {
				state.items[idx] = mergeRescueCase(action.payload, state.items[idx]);
			} else {
				state.items.push(action.payload);
			}
		},
	},
});

export const { fetchStart, fetchSuccess, fetchError, upsertCase } = casesSlice.actions;
export default casesSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

const selectItems = (state: RootState) => state.cases.items;

/**
 * Returns the case matching `id` from the Redux store, or `undefined`.
 * Memoised with createSelector so it only recomputes when `items` changes.
 */
export const selectCaseById = (id: string | undefined) =>
	createSelector(selectItems, (items) =>
		id ? items.find((c) => c.id === id) : undefined,
	);
