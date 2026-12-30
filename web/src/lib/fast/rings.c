/*
 * The search for places in rings.ts, for WebAssembly: `spots`, `pack`, `solve` and `solveAround`, with the
 * same numbers in the same order, so every meaning lands exactly where rings.ts puts it. Read that file for
 * what each does and why; here is only what makes it quick. src/lib/fast/rings.test.ts compares the two.
 *
 * After a change: npm run rings (needs clang), which writes rings-wasm.ts.
 */
#define EXPORT(name) __attribute__((export_name(#name)))
__attribute__((import_module("js"), import_name("fixed"))) int js_fixed(double r);

typedef double f64;
typedef struct { f64 x, y, r; } Circle;
typedef struct { f64 x, y, w, h, round; } Box;
typedef struct { f64 w, h, round, first, fixed, near, nx, ny, alt, alts; } Item;
typedef struct { f64 w, h; } Size;
typedef struct { f64 x, y, w, h, size; } Place;

enum { ITEMS = 600, SIZES = 2400, CIRCLES = 64, BOXES = 1200, HALF = 72, SIDE = 2 * HALF + 1, SPOTS = SIDE * SIDE, SLOTS = 24 };

static Item items[ITEMS];
static Size sizes[SIZES];
static Circle ins[CIRCLES], outs[CIRCLES];
static Box fixed[BOXES];
static Place placed[ITEMS], best[ITEMS];
static f64 turn[16];
static int n_items, n_ins, n_outs, n_fixed;

EXPORT(items) void *at_items(void) { return items; }
EXPORT(sizes) void *at_sizes(void) { return sizes; }
EXPORT(ins) void *at_ins(void) { return ins; }
EXPORT(outs) void *at_outs(void) { return outs; }
EXPORT(fixed) void *at_fixed(void) { return fixed; }
EXPORT(turn) void *at_turn(void) { return turn; }
EXPORT(best) void *at_best(void) { return best; }

#define abs(x) __builtin_fabs(x)
#define sqrt(x) __builtin_sqrt(x)
static inline f64 max(f64 a, f64 b) { return a > b ? a : b; }
static inline f64 min(f64 a, f64 b) { return a < b ? a : b; }
/* As V8 works out Math.hypot of two numbers, to the last digit. */
static inline f64 hypot(f64 a, f64 b) {
	a = abs(a);
	b = abs(b);
	f64 m = a > b ? a : b;
	if (m == 0) return 0;
	a /= m;
	b /= m;
	return sqrt(a * a + b * b) * m;
}
#define CLOSE 1e-12
static inline int farther(f64 dx, f64 dy, f64 than) {
	if (than < 0) return 1;
	f64 q = dx * dx + dy * dy, t = than * than;
	if (q > t * (1 + CLOSE)) return 1;
	if (q < t * (1 - CLOSE)) return 0;
	return hypot(dx, dy) > than;
}
static inline int nearer(f64 dx, f64 dy, f64 than) {
	if (!(than > 0)) return 0;
	f64 q = dx * dx + dy * dy, t = than * than;
	if (q < t * (1 - CLOSE)) return 1;
	if (q > t * (1 + CLOSE)) return 0;
	return hypot(dx, dy) < than;
}

static int in_region(f64 x, f64 y, f64 w, f64 h, f64 margin, int round) {
	if (round) {
		f64 rho = w / 2;
		for (int k = 0; k < n_ins; k++) {
			f64 dx = x - ins[k].x, dy = y - ins[k].y, lim = ins[k].r - margin, q = dx * dx + dy * dy;
			/* Well inside or well outside: no need for the exact distance. */
			if (lim > rho && q < (lim - rho) * (lim - rho) * 0.999999999) continue;
			if (lim > 0 && q > lim * lim * 1.000000001) return 0;
			f64 d = hypot(dx, dy);
			if (d + rho <= lim) continue;
			if (d > lim) return 0;
			for (int i = 0; i < 8; i++) if (farther(x + rho * turn[i] - ins[k].x, y + rho * turn[8 + i] - ins[k].y, lim)) return 0;
		}
		for (int k = 0; k < n_outs; k++) {
			f64 dx = x - outs[k].x, dy = y - outs[k].y, lim = outs[k].r + margin, q = dx * dx + dy * dy;
			if (lim > 0 && q > (lim + rho) * (lim + rho) * 1.000000001) continue;
			if (lim > 0 && q < lim * lim * 0.999999999) return 0;
			f64 d = hypot(dx, dy);
			if (d - rho >= lim) continue;
			if (d < lim) return 0;
			for (int i = 0; i < 8; i++) if (nearer(x + rho * turn[i] - outs[k].x, y + rho * turn[8 + i] - outs[k].y, lim)) return 0;
		}
		return 1;
	}
	f64 hw = w / 2, hh = h / 2;
	for (int k = 0; k < n_ins; k++) if (farther(abs(x - ins[k].x) + hw, abs(y - ins[k].y) + hh, ins[k].r - margin)) return 0;
	for (int k = 0; k < n_outs; k++) {
		f64 m = outs[k].r + margin;
		for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) if (nearer(x + i * hw - outs[k].x, y + j * hh - outs[k].y, m)) return 0;
	}
	return 1;
}

/* ---- The places of a grid, nearest first. Text is wider than tall by 27/20, so how far one is goes by the whole number 400 i² + 729 j². ---- */

typedef struct { signed char i, j; unsigned char tie; } Cell;
static Cell all[SPOTS];
static int far2[SPOTS];
static int sorted;
static struct { int x0, x1, y0, y1, n; Cell cells[SPOTS]; } grids[SLOTS];
static int next_grid;

static void sort_all(void) {
	static unsigned key[2][SPOTS];
	static Cell cell[SPOTS];
	static int start[4097];
	int n = 0;
	/* From the top and from the left; the sorting keeps that order among places as far. */
	for (int j = -HALF; j <= HALF; j++) for (int i = -HALF; i <= HALF; i++) {
		key[0][n] = 400 * i * i + 729 * j * j;
		all[n++] = (Cell){ (signed char)i, (signed char)j, 0 };
	}
	for (int pass = 0; pass < 2; pass++) {
		int shift = pass * 12;
		Cell *from = pass ? cell : all, *to = pass ? all : cell;
		for (int k = 0; k < 4097; k++) start[k] = 0;
		for (int k = 0; k < n; k++) start[((key[pass][k] >> shift) & 4095) + 1]++;
		for (int k = 0; k < 4096; k++) start[k + 1] += start[k];
		for (int k = 0; k < n; k++) {
			int at = start[(key[pass][k] >> shift) & 4095]++;
			to[at] = from[k];
			key[1 - pass][at] = key[pass][k];
		}
	}
	for (int k = 0; k < n; k++) far2[k] = key[0][k];
	sorted = 1;
}

/* A little wider, to numbers six goes into: circles of about one size share a grid. */
static int below(int a) { return a >= 0 ? a / 6 * 6 : -((-a + 5) / 6 * 6); }
static int above(int a) { return -below(-a); }

static int grid_of(int x0, int x1, int y0, int y1) {
	x0 = below(x0), x1 = above(x1), y0 = below(y0), y1 = above(y1);
	if (x0 < -HALF || x1 > HALF || y0 < -HALF || y1 > HALF) return -1;
	for (int g = 0; g < SLOTS; g++) if (grids[g].n && grids[g].x0 == x0 && grids[g].x1 == x1 && grids[g].y0 == y0 && grids[g].y1 == y1) return g;
	if (!sorted) sort_all();
	int g = next_grid, n = 0, was = -1, pi = 0, pj = 0;
	next_grid = (g + 1) % SLOTS;
	for (int k = 0; k < SPOTS; k++) {
		int i = all[k].i, j = all[k].j;
		if (i < x0 || i > x1 || j < y0 || j > y1) continue;
		/* 1: the mirror image of the one before it, just as far. 2: as far as the one before it, though elsewhere. */
		grids[g].cells[n++] = (Cell){ (signed char)i, (signed char)j, far2[k] != was ? 0 : i * i == pi * pi && j * j == pj * pj ? 1 : 2 };
		was = far2[k], pi = i, pj = j;
	}
	grids[g].x0 = x0, grids[g].x1 = x1, grids[g].y0 = y0, grids[g].y1 = y1, grids[g].n = n;
	return g;
}

/* ---- The spots of a region ---- */

typedef struct {
	int n, exact;
	f64 cx, cy;
	f64 x[SPOTS], y[SPOTS], d[SPOTS];
	/* 1 where a spot may tie with the one before it: which comes first shows in the last digits. */
	unsigned char tie[SPOTS];
} Spots;
static Spots desk[2];

static int after(Spots *s, int a, int b) {
	f64 ax = abs(s->x[a] - s->cx), ay = abs(s->y[a] - s->cy), bx = abs(s->x[b] - s->cx), by = abs(s->y[b] - s->cy);
	if (ax != bx || ay != by) {
		f64 p = hypot(ax / 1.35, ay), q = hypot(bx / 1.35, by);
		if (p != q) return p > q;
	}
	return s->y[a] == s->y[b] ? s->x[a] > s->x[b] : s->y[a] > s->y[b];
}

/* Works out the last of the order and how far each spot is. */
static void finish(Spots *s) {
	if (s->exact) return;
	for (int i = 1; i < s->n; i++) {
		if (!s->tie[i]) continue;
		for (int m = i; m > 0 && after(s, m - 1, m); m--) {
			f64 x = s->x[m], y = s->y[m];
			s->x[m] = s->x[m - 1], s->y[m] = s->y[m - 1];
			s->x[m - 1] = x, s->y[m - 1] = y;
		}
	}
	for (int i = 0; i < s->n; i++) s->tie[i] = 0, s->d[i] = hypot((s->x[i] - s->cx) / 1.35, s->y[i] - s->cy);
	s->exact = 1;
}

static int ceil_(f64 v) { return (int)__builtin_ceil(v); }
static int floor_(f64 v) { return (int)__builtin_floor(v); }

static int spots(Spots *s, f64 cx, f64 cy, f64 step, f64 fw, f64 fh, f64 edge) {
	f64 x0 = -1e300, x1 = 1e300, y0 = -1e300, y1 = 1e300;
	for (int k = 0; k < n_ins; k++) {
		x0 = max(x0, ins[k].x - ins[k].r), x1 = min(x1, ins[k].x + ins[k].r);
		y0 = max(y0, ins[k].y - ins[k].r), y1 = min(y1, ins[k].y + ins[k].r);
	}
	f64 lim = (HALF + 1) * step;
	if (abs(x0 - cx) > lim || abs(x1 - cx) > lim || abs(y0 - cy) > lim || abs(y1 - cy) > lim) return 0;
	int nx0 = ceil_((x0 - cx) / step), nx1 = floor_((x1 - cx) / step), ny0 = ceil_((y0 - cy) / step), ny1 = floor_((y1 - cy) / step);
	s->n = 0, s->exact = 0, s->cx = cx, s->cy = cy;
	if (nx1 < nx0 || ny1 < ny0) return 1;
	int g = grid_of(nx0, nx1, ny0, ny1);
	if (g < 0) return 0;
	f64 hw = fw / 2, hh = fh / 2;
	int lone = n_ins == 1 && !n_outs;
	f64 ox = ins[0].x, oy = ins[0].y, reach = ins[0].r - edge;
	f64 over = reach < 0 ? -1 : reach * reach * (1 + CLOSE), under = reach * reach * (1 - CLOSE);
	int least = cx == 0 && cy == 0 ? 2 : 1, n = 0, mixed = 0;
	Cell *cells = grids[g].cells;
	for (int k = 0; k < grids[g].n; k++) {
		int t = cells[k].tie;
		if (!t) mixed = 0;
		else if (t >= least) mixed = 1;
		if (cells[k].i < nx0 || cells[k].i > nx1 || cells[k].j < ny0 || cells[k].j > ny1) continue;
		f64 x = cx + cells[k].i * step, y = cy + cells[k].j * step;
		if (lone) {
			f64 dx = abs(x - ox) + hw, dy = abs(y - oy) + hh, q = dx * dx + dy * dy;
			if (q > over || (q >= under && farther(dx, dy, reach))) continue;
		} else if (!in_region(x, y, 8, 8, 0, 0)) continue;
		s->x[n] = x, s->y[n] = y;
		s->tie[n++] = mixed;
	}
	s->n = n;
	return 1;
}

/* ---- One try at placing everything ---- */

static f64 BX[BOXES + ITEMS], BY[BOXES + ITEMS], BW[BOXES + ITEMS], BH[BOXES + ITEMS];
static unsigned char BR[BOXES + ITEMS];
static int many, plain;
static void keep(f64 x, f64 y, f64 w, f64 h, int round) {
	BX[many] = x, BY[many] = y, BW[many] = w, BH[many] = h, BR[many++] = round;
	if (round) plain = 0;
}
/* For each spot, the box last seen in its way: it still is for the next item, more often than not. */
static short seen[SPOTS];
/* The first spot that was free for each item placed so far: none as large fits before it. */
static f64 first_w[ITEMS], first_h[ITEMS];
static int first_at[ITEMS];

typedef struct { f64 w, h, pad, edge; int round, simple; } Try;
static inline int hits(const Try *t, f64 x, f64 y, int j) {
	f64 ax = abs(x - BX[j]), ay = abs(y - BY[j]);
	if (t->round) return BR[j] ? nearer(ax, ay, t->w / 2 + BW[j] / 2 + t->pad) : nearer(max(ax - BW[j] / 2, 0), max(ay - BH[j] / 2, 0), t->w / 2 + t->pad);
	if (BR[j]) return nearer(max(ax - t->w / 2, 0), max(ay - t->h / 2, 0), BW[j] / 2 + t->pad);
	return ax * 2 < t->w + BW[j] + t->pad * 2 && ay * 2 < t->h + BH[j] + t->pad * 2;
}
static inline int is_free(const Try *t, Spots *s, int i) {
	f64 x = s->x[i], y = s->y[i];
	int was = seen[i];
	if (was >= 0 && hits(t, x, y, was)) return 0;
	if (!in_region(x, y, t->w, t->h, t->edge, t->round)) return 0;
	if (t->simple) {
		f64 w = t->w + t->pad * 2, h = t->h + t->pad * 2;
		(void)w, (void)h;
	}
	for (int j = 0; j < many; j++) if (hits(t, x, y, j)) return seen[i] = j, 0;
	return 1;
}

static f64 from_near[SPOTS];
static int order[SPOTS], other[SPOTS];
static void by_distance(int n) {
	for (int k = 0; k < n; k++) order[k] = k;
	for (int size = 1; size < n; size *= 2) {
		for (int a = 0; a < n; a += 2 * size) {
			int m = a + size < n ? a + size : n, z = a + 2 * size < n ? a + 2 * size : n, i = a, j = m;
			for (int k = a; k < z; k++) other[k] = i < m && (j >= z || from_near[order[i]] <= from_near[order[j]]) ? order[i++] : order[j++];
		}
		for (int k = 0; k < n; k++) order[k] = other[k];
	}
}

static int pack(Spots *s, f64 cx, f64 scale, f64 pad, int snug, int rim) {
	many = 0, plain = 1;
	for (int k = 0; k < n_fixed; k++) keep(fixed[k].x, fixed[k].y, fixed[k].w, fixed[k].h, fixed[k].round != 0);
	for (int i = 0; i < s->n; i++) seen[i] = -1;
	f64 edge = 6 + min(pad, 70) * 0.35;
	int lone = n_ins == 1 && !n_outs, whole = !n_outs;
	f64 high = 0;
	for (int k = 0; k < n_ins; k++) high = max(high, ins[k].r - ins[k].y);
	high *= 0.001;
	int has_last = 0;
	f64 last_x = 0, last_y = 0;
	if (!snug || rim) finish(s);
	for (int t = 0; t < n_items; t++) {
		const Item *it = &items[t];
		f64 k = it->fixed ? 1 : scale;
		int round = it->round != 0, on_rim = rim && it->first && !it->near;
		if (it->near) {
			finish(s);
			for (int i = 0; i < s->n; i++) from_near[i] = hypot(s->x[i] - it->nx, s->y[i] - it->ny);
			by_distance(s->n);
		}
		int got = -1, size = 0, first = -1;
		f64 w = 0, h = 0;
		for (; size <= (int)it->alts; size++) {
			w = (size ? sizes[(int)it->alt + size - 1].w : it->w) * k;
			h = (size ? sizes[(int)it->alt + size - 1].h : it->h) * k;
			Try try = { w, h, pad, edge, round, plain && !round };
			if (on_rim) {
				f64 score = -1e300;
				for (int i = s->n - 1; i >= 0; i--) {
					if (s->d[i] * 1.0000001 + high < score) break;
					f64 v = s->d[i] - (has_last ? hypot(s->x[i] - last_x, s->y[i] - last_y) * 0.35 : 0) - s->y[i] * 0.001;
					if (v >= score && is_free(&try, s, i)) score = v, got = i;
				}
			} else if (it->near) {
				for (int m = 0; m < s->n; m++) if (is_free(&try, s, order[m])) { got = order[m]; break; }
			} else {
				int from = 0;
				if (whole && !round) for (int q = 0; q < t; q++) if (first_at[q] > from && w >= first_w[q] && h >= first_h[q]) from = first_at[q];
				first = -1;
				if (lone && try.simple) {
					/* Boxes in one circle, which is most of what there is: the same tests, written out. */
					f64 hw = w / 2, hh = h / 2, reach = ins[0].r - edge, ox = ins[0].x, oy = ins[0].y;
					f64 over = reach < 0 ? -1 : reach * reach * (1 + CLOSE), under = reach * reach * (1 - CLOSE);
					f64 ring = 1e300, score = -1e300;
					for (int i = from; i < s->n; i++) {
						if (!snug && s->d[i] > ring) break;
						f64 x = s->x[i], y = s->y[i];
						int was = seen[i];
						if (was >= 0 && abs(x - BX[was]) * 2 < w + BW[was] + pad * 2 && abs(y - BY[was]) * 2 < h + BH[was] + pad * 2) continue;
						f64 ax = abs(x - ox) + hw, ay = abs(y - oy) + hh, q = ax * ax + ay * ay;
						if (q > over || (q >= under && farther(ax, ay, reach))) continue;
						int j = 0;
						while (j < many && !(abs(x - BX[j]) * 2 < w + BW[j] + pad * 2 && abs(y - BY[j]) * 2 < h + BH[j] + pad * 2)) j++;
						if (j < many) { seen[i] = j; continue; }
						if (first < 0) first = i;
						if (snug) { got = i; break; }
						if (ring == 1e300) ring = s->d[i] + 16 + pad * 0.5;
						f64 less = s->d[i] * 0.05 + abs(x - cx) * 0.002, need = score + less - 1e-6, spare = 400;
						if (t > 0) for (j = 0; j < many; j++) {
							f64 dx = max(abs(x - BX[j]) - (w + BW[j]) / 2, 0), dy = max(abs(y - BY[j]) - (h + BH[j]) / 2, 0);
							if (dx * dx + dy * dy > spare * spare * (1 + CLOSE)) continue;
							spare = min(spare, hypot(dx, dy));
							/* Less room than the best spot so far has. */
							if (spare < need) break;
						}
						f64 v = spare - less;
						if (v > score) score = v, got = i;
					}
				} else {
					f64 ring = 1e300, score = -1e300;
					for (int i = from; i < s->n; i++) {
						if (!snug && s->d[i] > ring) break;
						if (!is_free(&try, s, i)) continue;
						if (first < 0) first = i;
						if (snug) { got = i; break; }
						if (ring == 1e300) ring = s->d[i] + 16 + pad * 0.5;
						f64 x = s->x[i], y = s->y[i];
						f64 less = s->d[i] * 0.05 + abs(x - cx) * 0.002, need = score + less - 1e-6, spare = 400;
						if (t > 0) for (int j = 0; j < many; j++) {
							f64 dx = max(abs(x - BX[j]) - (w + BW[j]) / 2, 0), dy = max(abs(y - BY[j]) - (h + BH[j]) / 2, 0);
							if (dx * dx + dy * dy > spare * spare * (1 + CLOSE)) continue;
							spare = min(spare, hypot(dx, dy));
							if (spare < need) break;
						}
						f64 v = spare - less;
						if (v > score) score = v, got = i;
					}
				}
				/* Of spots that are as far, the one that comes first in the end. */
				if (snug && got >= 0) for (int m = got + 1; m < s->n && s->tie[m]; m++) if (after(s, got, m) && is_free(&try, s, m)) got = m;
			}
			if (got >= 0) break;
		}
		if (got < 0) return 0;
		first_at[t] = first < 0 ? 0 : first;
		first_w[t] = round ? 1e300 : w;
		first_h[t] = h;
		f64 x = s->x[got], y = s->y[got];
		if (on_rim) has_last = 1, last_x = x, last_y = y;
		placed[t] = (Place){ x, y, w, h, size };
		keep(x, y, w, h, round);
	}
	return 1;
}
static void take(void) { for (int t = 0; t < n_items; t++) best[t] = placed[t]; }

/* ---- solve and solveAround: 0 where nothing fits, -1 where there is more than there is room for here ---- */

static const f64 SCALES[] = { 1.75, 1.6, 1.45, 1.3, 1.2, 1.1, 1, 0.92, 0.85, 0.78, 0.71, 0.65, 0.59, 0.53, 0.47, 0.41, 0.35, 0.28, 0.22 };

EXPORT(solve) f64 solve(int items_, int ins_, int outs_, int fixed_, f64 cx, f64 cy, f64 step, f64 most, f64 pi) {
	n_items = items_, n_ins = ins_, n_outs = outs_, n_fixed = fixed_;
	Spots *at = &desk[0];
	if (!spots(at, cx, cy, step, 8, 8, 0)) return -1;
	int big = 0;
	f64 room = at->n * (step * step), area = 0;
	for (int t = 0; t < n_items; t++) {
		if (items[t].first && items[t].round) big = 1;
		area += items[t].round ? (pi / 4) * items[t].w * items[t].h : items[t].w * items[t].h;
	}
	for (int k = 0; k < 19; k++) {
		f64 s = SCALES[k];
		if (s > most || (area * s * s > room * 0.86 && s > 0.22)) continue;
		for (int how = 0; how < (big ? 3 : 2); how++) {
			int rim = big && how != 1, snug = big ? how > 0 : how == 1;
			if (!pack(at, cx, s, 7, snug, rim)) continue;
			take();
			f64 lo = 7, hi = 130;
			for (int n = 0; n < 6; n++) {
				f64 mid = (lo + hi) / 2;
				if (pack(at, cx, s, mid, 0, rim) || (snug && pack(at, cx, s, mid, snug, rim))) take(), lo = mid;
				else hi = mid;
			}
			return s;
		}
	}
	return 0;
}

EXPORT(around) f64 around(int items_, int middle, f64 pad, f64 start) {
	static const f64 SIDES[7][2] = { { 0, 0 }, { 0, 0.45 }, { 0, 1 }, { -0.5, 0 }, { -1, 0.3 }, { 0.5, 0.3 }, { 0, -0.3 } };
	n_items = items_, n_ins = 1, n_outs = 0;
	int tries = middle ? 1 : n_items > 14 ? 3 : 7;
	f64 fw = 1e300, fh = 1e300, edge = 6 + min(pad, 70) * 0.35;
	for (int t = 0; t < n_items; t++) {
		fw = min(fw, items[t].round ? items[t].w * 0.6 : items[t].w);
		fh = min(fh, items[t].round ? items[t].w * 0.6 : items[t].h);
	}
	fw = max(8, fw), fh = max(8, fh);
	f64 r = start;
	for (int n = 0; n < 60; n++, r *= 1.035) {
		n_fixed = js_fixed(r);
		ins[0] = (Circle){ 0, 0, r };
		f64 step = max(4, r / 30);
		for (int k = 0; k < tries; k++) {
			f64 cx = SIDES[k][0] * r, cy = SIDES[k][1] * r;
			Spots *at = &desk[0], *even = at;
			if (!spots(at, cx, cy, step, fw, fh, edge)) return -1;
			if (!pack(at, cx, 1, pad, 1, 0)) continue;
			take();
			if (k) {
				even = &desk[1];
				if (!spots(even, 0, 0, step, fw, fh, edge)) return -1;
			}
			static const f64 MORE[4] = { 2.4, 1.7, 1.25, 1 };
			for (int m = 0; m < 4; m++)
				if (pack(even, 0, 1, pad * MORE[m], 0, 0) || (k && pack(at, cx, 1, pad * MORE[m], 0, 0))) {
					take();
					break;
				}
			return r;
		}
	}
	return 0;
}
