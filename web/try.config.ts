import base from './playwright.config';
export default { ...base, testDir: 'try', fullyParallel: true, workers: 2, reporter: 'list' };
