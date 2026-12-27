import { afterEach, describe, expect, it, vi } from 'vitest';
import { sortItems, type SavedItem } from './saved.svelte';

const item = (title: string, kind: SavedItem['kind'], at: string): SavedItem => ({ id: title, type: 'element', kind, title, screen: 'compare', query: '', at });

describe('saved elements', () => {
	const items = [item('عين', 'word', '2026-12-19T10:00:00Z'), item('organ of sight', 'meaning', '2026-12-19T12:00:00Z'), item('eye', 'word', '2026-12-19T11:00:00Z')];
	it('sorts newest first by default', () => {
		expect(sortItems(items, 'newest').map((x) => x.title)).toEqual(['organ of sight', 'eye', 'عين']);
	});
	it('sorts by name and by kind, newest first within a kind', () => {
		expect(sortItems(items, 'name').map((x) => x.title)[0]).toBe('eye');
		expect(sortItems(items, 'kind').map((x) => x.title)).toEqual(['eye', 'عين', 'organ of sight']);
	});
});

describe('the same item saved in two tabs at the same moment', () => {
	const kept: Record<string, string> = {};
	const note = (text: string, more: Partial<SavedItem> = {}): SavedItem => ({ id: 's1', type: 'element', kind: 'note', title: text, text, screen: 'canvas', query: '', at: '2026-12-26T10:00:00.000Z', ...more });
	const list = () => JSON.parse(kept['saved-items']) as SavedItem[];
	/** This tab, with the item as it was, saves it; then another tab's list lands on top. */
	async function crossing(other: (mine: SavedItem) => SavedItem) {
		let heard: (e: object) => void = () => {};
		vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), length: 0, key: () => null });
		vi.stubGlobal('window', { addEventListener: (_: string, f: (e: object) => void) => (heard = f) });
		kept['saved-items'] = JSON.stringify([note('Before')]);
		vi.resetModules();
		const { saved } = await import('./saved.svelte');
		saved.update('s1', { text: 'Mine', title: 'Mine' });
		kept['saved-items'] = JSON.stringify([other(list()[0])]);
		heard({ key: 'saved-items' });
		return saved;
	}
	const before = '2026-12-26T10:00:00.000Z';
	const later = (at: string, ms: number) => new Date(Date.parse(at) + ms).toISOString();
	afterEach(() => vi.unstubAllGlobals());

	it('keeps both, the one saved last in its place', async () => {
		let saved = await crossing((mine) => note('Theirs', { at: later(mine.at, 5), after: [before] }));
		expect(list().map((x) => [x.id === 's1', x.text, x.title]).sort()).toEqual([[false, 'Mine', 'Mine (2)'], [true, 'Theirs', 'Theirs']]);
		expect(saved.twice).toBe('Theirs');
		saved = await crossing((mine) => note('Theirs', { at: later(mine.at, -5), after: [before] }));
		expect(saved.get('s1')!.text).toBe('Mine');
		expect(list().map((x) => x.title).sort()).toEqual(['Mine', 'Theirs (2)']);
		// In the very same millisecond.
		await crossing((mine) => note('Theirs', { at: mine.at, after: [before] }));
		expect(list().map((x) => x.text).sort()).toEqual(['Mine', 'Theirs']);
	});
	it('keeps the later one alone when it was made knowing of this one', async () => {
		await crossing((mine) => note('Theirs', { at: later(mine.at, 5), after: [before, mine.at] }));
		expect(list().map((x) => x.text)).toEqual(['Theirs']);
	});
	it('keeps an earlier version beside the new one when asked to', async () => {
		const saved = await crossing((mine) => mine);
		saved.update('s1', { text: 'New', title: 'New' }, true);
		expect(list().map((x) => [x.id === 's1', x.title])).toEqual([[true, 'New'], [false, 'Mine (2)']]);
	});
});
