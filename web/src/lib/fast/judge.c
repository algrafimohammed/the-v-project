/*
 * Firefox's translation models, run to ask one question: how likely is a given sentence as the translation of
 * another? (Its own engine only translates.) The weights are used as they are in the model's file, at 8 bits;
 * what they multiply is kept at 16 bits. The layers are Marian's: a transformer encoder, and a decoder whose
 * memory is an SSRU, so a word of the translation costs the same wherever it stands.
 *
 * typed/judge.ts lays the files in memory and says where each matrix is. The grammar reader (typed/reader.ts)
 * has its own copy of this, for the two functions at the end. Built by scripts/judge-wasm.mjs.
 */
#include <wasm_simd128.h>

#define WORDS 192 /* the longest sentence, in pieces */
#define WIDE 384
#define INNER 1536
#define LAYERS 8
#define HEADS 8

typedef struct {
	const signed char *w; /* a row for each number that comes out */
	float q;
	const float *b;
	int in, out;
} Matrix;
typedef struct {
	const float *scale, *bias;
} Norm;
/* For each layer: q k v o, inner 1 and 2; of the decoder also the memory's two. Norms: memory, attention, inner. */
static Matrix enc[LAYERS][8], dec[LAYERS][8], all;
static Norm ne[LAYERS][3], nd[LAYERS][3];
static int dim, encoders, decoders;

static float at[WORDS][WIDE]; /* what a place in the sentence adds */
static float h[WORDS][WIDE];
static float Q[WORDS][WIDE], K[WORDS][WIDE], V[WORDS][WIDE];
static float KD[LAYERS][WORDS][WIDE], VD[LAYERS][WORDS][WIDE];
static float memory[WORDS + 1][LAYERS][WIDE]; /* before each word of the order being read */
static float x[WIDE], y[WIDE], z[WIDE], inner[INNER];
static float *chance;
static short qx[INNER];
static int source;

#define API __attribute__((visibility("default")))

API void shape(int d, int e, int c, float *room) { dim = d, encoders = e, decoders = c, chance = room; }
API void matrix(int side, int layer, int k, const signed char *w, float q, const float *b, int in, int out) {
	Matrix m = {w, 1 / q, b, in, out};
	if (side == 2) all = m;
	else (side ? dec : enc)[layer][k] = m;
}
API void norm(int side, int layer, int k, const float *s, const float *b) {
	Norm n = {s, b};
	(side ? nd : ne)[layer][k] = n;
}
API float *places(void) { return at[0]; }

static inline float sum(v128_t v) {
	return wasm_f32x4_extract_lane(v, 0) + wasm_f32x4_extract_lane(v, 1) + wasm_f32x4_extract_lane(v, 2) + wasm_f32x4_extract_lane(v, 3);
}
/* m times v, plus its bias. */
static void times(const Matrix *m, const float *v, float *out) {
	int n = m->in, i, j;
	v128_t top = wasm_f32x4_splat(1e-9f);
	for (i = 0; i < n; i += 4) top = wasm_f32x4_max(top, wasm_f32x4_abs(wasm_v128_load(v + i)));
	float a = wasm_f32x4_extract_lane(top, 0), t;
	for (j = 1; j < 4; j++) {
		t = j == 1 ? wasm_f32x4_extract_lane(top, 1) : j == 2 ? wasm_f32x4_extract_lane(top, 2) : wasm_f32x4_extract_lane(top, 3);
		if (t > a) a = t;
	}
	/* As large as the sum of a row can still be told in 32 bits. */
	float room = 16700000.f / (float)n, s = (room < 32000.f ? room : 32000.f) / a;
	v128_t vs = wasm_f32x4_splat(s);
	for (i = 0; i < n; i += 8)
		wasm_v128_store(qx + i, wasm_i16x8_narrow_i32x4(wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(v + i), vs))), wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(v + i + 4), vs)))));
	v128_t back = wasm_f32x4_splat(m->q / s);
	for (j = 0; j < m->out; j += 4) {
		const signed char *w = m->w + j * n;
		v128_t r0 = wasm_i32x4_const_splat(0), r1 = r0, r2 = r0, r3 = r0;
		for (i = 0; i < n; i += 8) {
			v128_t q = wasm_v128_load(qx + i);
			r0 = wasm_i32x4_add(r0, wasm_i32x4_dot_i16x8(q, wasm_i16x8_load8x8(w + i)));
			r1 = wasm_i32x4_add(r1, wasm_i32x4_dot_i16x8(q, wasm_i16x8_load8x8(w + n + i)));
			r2 = wasm_i32x4_add(r2, wasm_i32x4_dot_i16x8(q, wasm_i16x8_load8x8(w + 2 * n + i)));
			r3 = wasm_i32x4_add(r3, wasm_i32x4_dot_i16x8(q, wasm_i16x8_load8x8(w + 3 * n + i)));
		}
		v128_t a0 = wasm_i32x4_add(wasm_i32x4_shuffle(r0, r1, 0, 4, 1, 5), wasm_i32x4_shuffle(r0, r1, 2, 6, 3, 7));
		v128_t a1 = wasm_i32x4_add(wasm_i32x4_shuffle(r2, r3, 0, 4, 1, 5), wasm_i32x4_shuffle(r2, r3, 2, 6, 3, 7));
		v128_t r = wasm_i32x4_add(wasm_i64x2_shuffle(a0, a1, 0, 2), wasm_i64x2_shuffle(a0, a1, 1, 3));
		r = wasm_f32x4_mul(wasm_f32x4_convert_i32x4(r), back);
		if (m->b) r = wasm_f32x4_add(r, wasm_v128_load(m->b + j));
		wasm_v128_store(out + j, r);
	}
}
/* e to the power of each. */
static inline v128_t power(v128_t v) {
	v = wasm_f32x4_max(wasm_f32x4_min(v, wasm_f32x4_splat(88.f)), wasm_f32x4_splat(-87.f));
	v128_t n = wasm_f32x4_nearest(wasm_f32x4_mul(v, wasm_f32x4_splat(1.44269504088896341f)));
	v128_t r = wasm_f32x4_sub(wasm_f32x4_sub(v, wasm_f32x4_mul(n, wasm_f32x4_splat(0.693359375f))), wasm_f32x4_mul(n, wasm_f32x4_splat(-2.12194440e-4f)));
	v128_t p = wasm_f32x4_splat(1.9875691500e-4f);
	p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.3981999507e-3f));
	p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(8.3334519073e-3f));
	p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(4.1665795894e-2f));
	p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.6666665459e-1f));
	p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(5.0000001201e-1f));
	p = wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(wasm_f32x4_mul(p, r), r), r), wasm_f32x4_splat(1.f));
	return wasm_f32x4_mul(p, wasm_i32x4_shl(wasm_i32x4_add(wasm_i32x4_trunc_sat_f32x4(n), wasm_i32x4_splat(127)), 23));
}
/* v = the norm of v + add. */
static void settle(const Norm *m, float *v, const float *add) {
	int i;
	v128_t s = wasm_f32x4_const_splat(0), q = s;
	for (i = 0; i < dim; i += 4) {
		v128_t a = wasm_f32x4_add(wasm_v128_load(v + i), wasm_v128_load(add + i));
		wasm_v128_store(v + i, a);
		s = wasm_f32x4_add(s, a);
	}
	v128_t mean = wasm_f32x4_splat(sum(s) / (float)dim);
	for (i = 0; i < dim; i += 4) {
		v128_t a = wasm_f32x4_sub(wasm_v128_load(v + i), mean);
		q = wasm_f32x4_add(q, wasm_f32x4_mul(a, a));
	}
	v128_t k = wasm_f32x4_splat(1 / __builtin_sqrtf(sum(q) / (float)dim + 1e-9f));
	for (i = 0; i < dim; i += 4) wasm_v128_store(v + i, wasm_f32x4_add(wasm_f32x4_mul(wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(v + i), mean), k), wasm_v128_load(m->scale + i)), wasm_v128_load(m->bias + i)));
}
static void above0(float *v, int n) {
	for (int i = 0; i < n; i += 4) wasm_v128_store(v + i, wasm_f32x4_max(wasm_v128_load(v + i), wasm_f32x4_const_splat(0)));
}
/* What q asks of the n words whose keys and values these are. */
static void attend(const float *q, float (*k)[WIDE], float (*v)[WIDE], int n, float *out) {
	int w = dim / HEADS, i, j, c;
	float a[(WORDS + 3) & ~3], root = 1 / __builtin_sqrtf((float)w);
	for (c = 0; c < HEADS; c++) {
		const float *qc = q + c * w;
		float top = -1e30f, all_ = 0;
		for (j = 0; j < n; j++) {
			v128_t s = wasm_f32x4_const_splat(0);
			for (i = 0; i < w; i += 4) s = wasm_f32x4_add(s, wasm_f32x4_mul(wasm_v128_load(qc + i), wasm_v128_load(k[j] + c * w + i)));
			a[j] = sum(s) * root;
			if (a[j] > top) top = a[j];
		}
		for (; j & 3; j++) a[j] = -1e30f;
		for (i = 0; i < j; i += 4) wasm_v128_store(a + i, power(wasm_f32x4_sub(wasm_v128_load(a + i), wasm_f32x4_splat(top))));
		for (j = 0; j < n; j++) all_ += a[j];
		float *o = out + c * w;
		for (i = 0; i < w; i += 4) wasm_v128_store(o + i, wasm_f32x4_const_splat(0));
		for (j = 0; j < n; j++) {
			v128_t t = wasm_f32x4_splat(a[j] / all_);
			for (i = 0; i < w; i += 4) wasm_v128_store(o + i, wasm_f32x4_add(wasm_v128_load(o + i), wasm_f32x4_mul(t, wasm_v128_load(v[j] + c * w + i))));
		}
	}
}
static void deepen(const Matrix *m, const Norm *n, float *v) {
	times(m + 4, v, inner);
	above0(inner, m[4].out);
	times(m + 5, inner, y);
	settle(n + 2, v, y);
}
/* The place of a piece, with what it means: none for the empty one before the first. */
static void enter(int piece, int place, float *out) {
	const signed char *w = all.w + piece * dim;
	float root = __builtin_sqrtf((float)dim) * all.q;
	for (int i = 0; i < dim; i++) out[i] = (piece < 0 ? 0 : (float)w[i] * root) + at[place][i];
}

/* Reads the sentence that was translated. */
API void read(const int *ids, int n) {
	int i, j, l;
	source = n;
	for (j = 0; j < n; j++) enter(ids[j], j, h[j]);
	for (l = 0; l < encoders; l++) {
		for (j = 0; j < n; j++) times(&enc[l][0], h[j], Q[j]), times(&enc[l][1], h[j], K[j]), times(&enc[l][2], h[j], V[j]);
		for (j = 0; j < n; j++) {
			attend(Q[j], K, V, n, z);
			times(&enc[l][3], z, y);
			settle(&ne[l][1], h[j], y);
			deepen(enc[l], ne[l], h[j]);
		}
	}
	for (l = 0; l < decoders; l++) {
		for (j = 0; j < n; j++) times(&dec[l][1], h[j], KD[l][j]), times(&dec[l][2], h[j], VD[l][j]);
		for (i = 0; i < dim; i++) memory[0][l][i] = 0;
	}
}
/*
 * One more piece of an order (-1 before its first), after the `place` pieces that were read before it.
 * Gives what the translator makes of the order so far; says() then tells how likely each piece is next.
 */
API float *next(int piece, int place) {
	int i, l;
	enter(piece, place, x);
	for (l = 0; l < decoders; l++) {
		const Matrix *m = dec[l];
		const float *was = memory[place][l];
		float *now = memory[place + 1][l];
		times(m + 6, x, y);
		times(m + 7, x, z);
		for (i = 0; i < dim; i += 4) {
			v128_t one = wasm_f32x4_splat(1.f), f = wasm_f32x4_div(one, wasm_f32x4_add(one, power(wasm_f32x4_neg(wasm_v128_load(z + i)))));
			v128_t c = wasm_f32x4_add(wasm_f32x4_mul(f, wasm_v128_load(was + i)), wasm_f32x4_mul(wasm_f32x4_sub(one, f), wasm_v128_load(y + i)));
			wasm_v128_store(now + i, c);
			wasm_v128_store(z + i, wasm_f32x4_max(c, wasm_f32x4_const_splat(0)));
		}
		settle(&nd[l][0], x, z);
		times(m, x, Q[0]);
		attend(Q[0], KD[l], VD[l], source, z);
		times(m + 3, z, y);
		settle(&nd[l][1], x, y);
		deepen(m, nd[l], x);
	}
	return x;
}
/* Leaves in `chance` how likely each piece is next, in logarithms, short of what this gives back. */
API float says(void) {
	times(&all, x, chance);
	int i, n = all.out;
	v128_t t = wasm_f32x4_splat(-1e30f), s = wasm_f32x4_const_splat(0);
	for (i = 0; i < n; i += 4) t = wasm_f32x4_max(t, wasm_v128_load(chance + i));
	float top = wasm_f32x4_extract_lane(t, 0), b = wasm_f32x4_extract_lane(t, 1), c = wasm_f32x4_extract_lane(t, 2), d = wasm_f32x4_extract_lane(t, 3);
	if (b > top) top = b;
	if (c > top) top = c;
	if (d > top) top = d;
	t = wasm_f32x4_splat(top);
	for (i = 0; i < n; i += 4) s = wasm_f32x4_add(s, power(wasm_f32x4_sub(wasm_v128_load(chance + i), t)));
	float all_ = sum(s);
	/* ln, from the exponent and a series. */
	union { float f; int i; } u = {all_};
	int e = ((u.i >> 23) & 255) - 127;
	u.i = (u.i & 0x7fffff) | 0x3f800000;
	float r = (u.f - 1) / (u.f + 1), r2 = r * r;
	return top + (float)e * 0.69314718056f + 2 * r * (1 + r2 * (1 / 3.f + r2 * (1 / 5.f + r2 * (1 / 7.f + r2 * (1 / 9.f + r2 / 11.f)))));
}

/* ---- For the grammar reader (reader.ts), whose weights are plain numbers ---- */

/* out += w times v; w has a row of `in` for each number of out. */
API void add(const float *w, int rows, int in, const float *v, float *out) {
	int i, j, whole = in & ~3;
	for (j = 0; j + 4 <= rows; j += 4) {
		const float *a = w + j * in, *b = a + in, *c = b + in, *d = c + in;
		v128_t r0 = wasm_f32x4_const_splat(0), r1 = r0, r2 = r0, r3 = r0;
		for (i = 0; i < whole; i += 4) {
			v128_t x_ = wasm_v128_load(v + i);
			r0 = wasm_f32x4_add(r0, wasm_f32x4_mul(x_, wasm_v128_load(a + i)));
			r1 = wasm_f32x4_add(r1, wasm_f32x4_mul(x_, wasm_v128_load(b + i)));
			r2 = wasm_f32x4_add(r2, wasm_f32x4_mul(x_, wasm_v128_load(c + i)));
			r3 = wasm_f32x4_add(r3, wasm_f32x4_mul(x_, wasm_v128_load(d + i)));
		}
		float s[4] = {sum(r0), sum(r1), sum(r2), sum(r3)};
		for (; i < in; i++) s[0] += a[i] * v[i], s[1] += b[i] * v[i], s[2] += c[i] * v[i], s[3] += d[i] * v[i];
		for (i = 0; i < 4; i++) out[j + i] += s[i];
	}
	for (; j < rows; j++) {
		float s = 0;
		for (i = 0; i < in; i++) s += w[j * in + i] * v[i];
		out[j] += s;
	}
}
#define CELLS 512
static inline v128_t half(v128_t v) { /* 1 / (1 + e^-v) */
	v128_t one = wasm_f32x4_splat(1.f);
	return wasm_f32x4_div(one, wasm_f32x4_add(one, power(wasm_f32x4_neg(v))));
}
static inline v128_t tanh_(v128_t v) { return wasm_f32x4_sub(wasm_f32x4_mul(wasm_f32x4_splat(2.f), half(wasm_f32x4_add(v, v))), wasm_f32x4_splat(1.f)); }
/* One layer of an LSTM of `cells` (a multiple of 4) over `n` words, from the last to the first when `back`. */
API void pass(const float *wi, const float *wh, const float *b, int cells, int in, const float *v, int n, int back, float *out) {
	static float c[CELLS], g[4 * CELLS], none[CELLS];
	const float *was = none;
	int i, s;
	for (i = 0; i < cells; i++) c[i] = 0;
	for (s = 0; s < n; s++) {
		int t = back ? n - 1 - s : s;
		float *now = out + t * cells;
		for (i = 0; i < 4 * cells; i++) g[i] = b[i];
		add(wi, 4 * cells, in, v + t * in, g);
		add(wh, 4 * cells, cells, was, g);
		for (i = 0; i < cells; i += 4) {
			v128_t k = wasm_f32x4_add(wasm_f32x4_mul(half(wasm_v128_load(g + cells + i)), wasm_v128_load(c + i)), wasm_f32x4_mul(half(wasm_v128_load(g + i)), tanh_(wasm_v128_load(g + 2 * cells + i))));
			wasm_v128_store(c + i, k);
			wasm_v128_store(now + i, wasm_f32x4_mul(half(wasm_v128_load(g + 3 * cells + i)), tanh_(k)));
		}
		was = now;
	}
}
