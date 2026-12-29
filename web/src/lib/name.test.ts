import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { CHANNEL, FILES_AT, WORDS_AT, POOL } from './db/protocol';
import { NAME_AR, NAME_LATIN, STORED_NAME } from './name';

const root = new URL('../../..', import.meta.url);
function git(...args: string[]): string[] {
	const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
	// 1 is git grep's way to say that it found nothing.
	if (r.error || (r.status !== 0 && r.status !== 1)) throw r.error ?? new Error(r.stderr);
	return r.stdout.split('\n').filter(Boolean);
}

// The Latin name's own part, so that it's found with or without the article, a hyphen or a space, and the
// Arabic one with or without vowel marks and lengthening strokes between its letters.
const latin = NAME_LATIN.split('-').pop()!;
const marks = [...Array.from({ length: 0x653 - 0x64b }, (_, i) => String.fromCodePoint(0x64b + i)), '\u0640', '\u0670'];
const arabic = [...NAME_AR].join(`(${marks.join('|')})*`);

describe('the app’s name', () => {
	it('is not spelled out in any file: use NAME_AR or NAME_LATIN from name.ts instead', () => {
		expect(git('grep', '-lIiE', '-e', latin)).toEqual([]);
		// The dictionaries' own rows may hold the Arabic word, which is an ordinary one.
		expect(git('grep', '-lIE', '-e', arabic, '--', ':(top)', ':(top,exclude,glob)data/**/*.jsonl')).toEqual([]);
	}, 60_000);

	it('is not in any file or folder name', () => {
		const names = new RegExp(`${latin}|${arabic}`, 'i');
		expect(git('ls-files').filter((f) => names.test(f))).toEqual([]);
	});

	it('leaves what browsers already hold under its old name', () => {
		expect(createHash('sha256').update(STORED_NAME).digest('hex').slice(0, 16)).toBe('a2ba40a92192b208');
		expect([POOL, FILES_AT[0], WORDS_AT, CHANNEL.replace(/\d+$/, '')]).toEqual([STORED_NAME, `.${STORED_NAME}`, `${STORED_NAME}-words`, `${STORED_NAME}-db-`]);
	});
});
