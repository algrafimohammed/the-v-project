import { expect, type Locator } from '@playwright/test';

/** Opens a setting's circle where it stands: there it has all of its explanation and its pin. From the keyboard, which also goes to those out of view. */
export async function openSetting(dialog: Locator, key: string): Promise<Locator> {
	const circle = dialog.locator(`.disc[data-key=${key}]`);
	const whole = circle.locator('.whole');
	await expect(whole).toBeAttached();
	await dialog.page().waitForTimeout(150);
	if ((await whole.getAttribute('aria-expanded')) !== 'true') {
		await whole.focus();
		await whole.press('Enter');
	}
	await expect(whole).toHaveAttribute('aria-expanded', 'true');
	await dialog.page().waitForTimeout(320);
	return circle;
}
