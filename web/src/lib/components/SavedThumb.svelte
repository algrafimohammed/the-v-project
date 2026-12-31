<script lang="ts">
	import type { SavedItem, SavedPreview } from '#lib/saved.svelte.ts';
	import type { EtyState } from '#lib/etymology.ts';

	/**
	 * A small picture of a saved item for the grid on the Saved screen: a diagram or canvas as its circles
	 * (with their names), notes, shapes and trees; a word or meaning as one circle; a note as a card; an
	 * etymology as its first few forms, newest at the bottom. Decoration only: the card's title says what it is.
	 */
	let { item }: { item: SavedItem } = $props();

	const COLORS = ['var(--a)', 'var(--b)', 'var(--l-it)', 'var(--l-fa)', 'var(--both)'];
	type Pic = SavedPreview;

	/** Older saves have no picture: their stored places stand in, with names from the title. */
	function fromLayout(): Pic {
		const lay = item.layout as { circles?: { x: number; y: number; s: number; kind?: string }[]; extras?: { kind: string; x: number; y: number; w: number; h: number; text?: string }[] } | undefined;
		const names = item.title.split(' · ');
		return {
			c: (lay?.circles ?? []).map((c, i) => ({ x: c.x, y: c.y, r: Math.round(170 * (c.s ?? 1)), k: c.kind ?? 'w', t: names[i] ?? '' })),
			e: (lay?.extras ?? []).map((e) => ({ k: e.kind, x: e.x, y: e.y, w: e.w, h: e.h, t: e.text }))
		};
	}

	const pic = $derived.by((): Pic | null => {
		if (item.type === 'diagram' || item.type === 'canvas') return item.preview ?? fromLayout();
		return null;
	});

	/** The box around everything, with a margin, as the picture's view. */
	const box = $derived.by(() => {
		if (!pic) return '0 0 100 70';
		const xs: number[] = [];
		const ys: number[] = [];
		for (const c of pic.c) xs.push(c.x - c.r, c.x + c.r), ys.push(c.y - c.r, c.y + c.r);
		for (const e of pic.e) {
			const [x0, y0] = e.k === 'ety' || e.k === 'card' || e.k === 'sent' || e.k === 'line' ? [e.x, e.y] : [e.x - e.w / 2, e.y - e.h / 2];
			xs.push(x0, x0 + e.w), ys.push(y0, y0 + e.h);
		}
		if (!xs.length) return '0 0 100 70';
		const x0 = Math.min(...xs);
		const y0 = Math.min(...ys);
		const w = Math.max(...xs) - x0;
		const h = Math.max(...ys) - y0;
		const pad = Math.max(w, h) * 0.06;
		return `${x0 - pad} ${y0 - pad} ${w + pad * 2} ${h + pad * 2}`;
	});
	const scale = $derived(Number(box.split(' ')[2]) / 300);

	/** An etymology's first forms along its first branch, oldest first. */
	const chain = $derived.by(() => {
		const st = item.ety as EtyState | undefined;
		const tree = st?.trees?.[st.n ?? 0] ?? st?.trees?.[0];
		const out = [item.title];
		let steps = tree?.e ?? [];
		for (let n = 0; n < 3 && steps.length; n++) {
			const f = steps[0].n[0];
			if (!f) break;
			out.push(f.t || '…');
			steps = f.e ?? [];
		}
		return out.reverse();
	});
	const short = (t: string, n = 22) => ([...t].length > n ? [...t].slice(0, n - 1).join('') + '…' : t);
</script>

<div class="thumb" aria-hidden="true">
	{#if pic}
		<svg viewBox={box} preserveAspectRatio="xMidYMid meet">
			{#each pic.c as c, i (i)}
				{@const col = c.k === 'c' ? 'var(--both)' : c.k === 'a' ? 'var(--l-it)' : COLORS[i % COLORS.length]}
				<circle cx={c.x} cy={c.y} r={c.r} fill="color-mix(in srgb, {col} 14%, transparent)" stroke={col} stroke-width={3 * scale} />
			{/each}
			{#each pic.e as e, i (i)}
				{#if e.k === 'line'}
					<line x1={e.x} y1={e.y} x2={e.x + e.w} y2={e.y + e.h} stroke="var(--text)" stroke-width={3 * scale} />
				{:else if e.k === 'circle'}
					<ellipse cx={e.x} cy={e.y} rx={e.w / 2} ry={e.h / 2} fill="none" stroke="var(--muted)" stroke-width={3 * scale} />
				{:else if e.k === 'ety' || e.k === 'card' || e.k === 'sent'}
					<rect x={e.x} y={e.y} width={e.w} height={e.h} rx={12 * scale} fill="var(--surface-2)" stroke={e.k !== 'ety' ? 'var(--border)' : 'var(--ety-root, var(--border))'} stroke-width={3 * scale} />
					{#if e.t}<text x={e.x + e.w / 2} y={e.y + e.h / 2} font-size={20 * scale} text-anchor="middle" dominant-baseline="middle" fill="var(--text)">{short(e.t)}</text>{/if}
				{:else}
					<rect
						x={e.x - e.w / 2}
						y={e.y - e.h / 2}
						width={e.w}
						height={e.h}
						rx={8 * scale}
						fill={e.k === 'note' ? 'var(--note-bg, var(--surface-2))' : 'none'}
						stroke={e.k === 'note' ? 'var(--note-border, var(--border))' : 'var(--muted)'}
						stroke-width={3 * scale}
					/>
					{#if e.t}<text x={e.x} y={e.y} font-size={18 * scale} text-anchor="middle" dominant-baseline="middle" fill="var(--text)">{short(e.t)}</text>{/if}
				{/if}
			{/each}
			{#each pic.c as c, i (i)}
				{#if c.t}<text x={c.x} y={c.y} font-size={Math.max(16 * scale, c.r * 0.22)} font-weight="700" text-anchor="middle" dominant-baseline="middle" fill="var(--text)">{short(c.t, 16)}</text>{/if}
			{/each}
		</svg>
	{:else if item.type === 'etymology'}
		<svg viewBox="0 0 200 {chain.length * 44 + 8}">
			{#each chain as t, i (i)}
				<rect x="30" y={6 + i * 44} width="140" height="30" rx="7" fill={i === 0 ? 'var(--ety-root-bg, var(--surface-2))' : 'var(--surface)'} stroke={i === chain.length - 1 ? 'var(--accent)' : i === 0 ? 'var(--ety-root, var(--border))' : 'var(--border)'} stroke-width="2" />
				<text x="100" y={21 + i * 44} font-size="14" font-weight="650" text-anchor="middle" dominant-baseline="middle" fill="var(--text)">{short(t, 16)}</text>
				{#if i < chain.length - 1}<path d="M100 {37 + i * 44}v10" stroke="var(--muted)" stroke-width="2" />{/if}
			{/each}
		</svg>
	{:else if item.kind === 'note'}
		<div class="note"><p dir="auto">{item.text ?? item.title}</p></div>
	{:else}
		<svg viewBox="0 0 200 140">
			<circle cx="100" cy="70" r="62" fill="color-mix(in srgb, {item.kind === 'meaning' ? 'var(--both)' : item.kind === 'across' ? 'var(--l-it)' : 'var(--a)'} 14%, transparent)" stroke={item.kind === 'meaning' ? 'var(--both)' : item.kind === 'across' ? 'var(--l-it)' : 'var(--a)'} stroke-width="3" />
			<text x="100" y="72" font-size={item.kind === 'meaning' ? 15 : 26} font-weight="700" text-anchor="middle" dominant-baseline="middle" fill="var(--text)">{short(item.title, item.kind === 'meaning' ? 16 : 10)}</text>
		</svg>
	{/if}
</div>

<style>
	.thumb {
		display: grid;
		place-items: center;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		border-radius: var(--radius);
		background: var(--plane-bg, var(--surface-2));
	}
	.thumb svg {
		width: 100%;
		height: 100%;
	}
	.note {
		width: 70%;
		height: 70%;
		padding: 0.5rem 0.7rem;
		overflow: hidden;
		border: 1px solid var(--note-border, var(--border));
		border-radius: var(--radius);
		background: var(--note-bg, var(--surface));
		font-size: 0.85rem;
		line-height: 1.4;
	}
	.note p {
		margin: 0;
		white-space: pre-wrap;
	}
</style>
