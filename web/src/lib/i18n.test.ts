import { describe, expect, it } from 'vitest';
import { deviceLocale } from './i18n';

describe('deviceLocale', () => {
	it("follows the device's own order", () => {
		expect(deviceLocale(['ar-SA', 'en-US'])).toBe('ar');
		expect(deviceLocale(['fr-FR', 'it-IT', 'en'])).toBe('it');
		expect(deviceLocale(['fa-IR'])).toBe('fa');
	});
	it('is English when the site has none of its languages', () => {
		expect(deviceLocale(['fr-FR', 'de'])).toBe('en');
		expect(deviceLocale(['arn'])).toBe('en');
		expect(deviceLocale([])).toBe('en');
	});
});
