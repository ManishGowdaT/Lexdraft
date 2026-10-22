import config from './playwright.intake-ui.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({ ...config, testMatch: 'universal-staff-validation.spec.ts' });
