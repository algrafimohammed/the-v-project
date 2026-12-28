import type { Locator } from '@playwright/test';

/** On the settings canvas an option is there to use once its bubble is open: a press on the bubble goes to it. */
export async function openBubble(dialog: Locator, name: 'Words' | 'Etymologies' | 'Preferences' | 'Look') {
	const closed = dialog.getByRole('button', { name: new RegExp(`^${name}, `) });
	await dialog.locator('.bubble').first().waitFor();
	if (await closed.count()) await closed.click();
	await dialog.getByRole('group', { name, exact: true }).getByRole('checkbox').first().waitFor();
}
