import { describe, expect, it } from 'vitest';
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
