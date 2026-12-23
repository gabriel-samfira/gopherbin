import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PastesPage from '../../src/routes/p/+page.svelte';
import { apiClient } from '$lib/api/client';
import { getPaste } from '$lib/api/pastes';
import { createTeam } from '$lib/api/teams';
import { auth } from '$lib/stores/auth';
import type { Paste } from '$lib/types/paste';
import { makeUser } from '../harness/client';
import { makePage, page } from '../shims/app-stores';

async function openEditor(token: string, fields: Record<string, unknown> = {}) {
	const paste = await apiClient.post<Paste>(
		'/paste',
		{ name: 'editable', language: 'text', data: btoa('x'), public: false, ...fields },
		token
	);
	auth.login({ token });
	page.set(makePage('/p'));
	render(PastesPage);
	await userEvent.click(await screen.findByTitle('Edit paste'));
	return { paste, dialog: within(screen.getByRole('dialog')) };
}

async function save(dialog: ReturnType<typeof within>) {
	await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
	await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('editing a paste against the real server', () => {
	it('changes the language without touching an expiration that has seconds', async () => {
		const { token } = await makeUser();
		const expires = new Date(Date.now() + 86_400_000);
		expires.setSeconds(42, 0);
		const { paste, dialog } = await openEditor(token, { expires: expires.toISOString() });

		expect(dialog.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
		await userEvent.selectOptions(dialog.getByLabelText('Language'), 'golang');
		await save(dialog);

		const stored = await getPaste(paste.paste_id, token);
		expect(stored.language).toBe('golang');
		expect(new Date(stored.expires!).getTime()).toBe(expires.getTime());
	});

	it('sets the expiration and visibility, then clears the expiration', async () => {
		const { token } = await makeUser();
		const { paste, dialog } = await openEditor(token);

		await fireEvent.input(dialog.getByLabelText('Expires'), { target: { value: '2099-01-02T03:04' } });
		await userEvent.click(dialog.getByRole('switch'));
		await save(dialog);

		let stored = await getPaste(paste.paste_id, token);
		expect(new Date(stored.expires!).getTime()).toBe(new Date('2099-01-02T03:04').getTime());
		expect(stored.public).toBe(true);

		await userEvent.click(await screen.findByTitle('Edit paste'));
		const reopened = within(screen.getByRole('dialog'));
		await userEvent.click(reopened.getByRole('button', { name: 'Clear' }));
		await save(reopened);

		stored = await getPaste(paste.paste_id, token);
		expect(stored.expires).toBeUndefined();
	});

	it('shows server errors and keeps the dialog open', async () => {
		const { token } = await makeUser();
		const { dialog } = await openEditor(token);

		await fireEvent.input(dialog.getByLabelText('Expires'), { target: { value: '2001-01-01T00:00' } });
		await userEvent.click(dialog.getByRole('button', { name: 'Save' }));

		await dialog.findByText(/must be in the future/i);
	});

	it('keeps unlisted languages and hides visibility for team pastes', async () => {
		const { token } = await makeUser();
		const team = `edit-team-${Date.now().toString(36)}`;
		await createTeam(team, token);
		const { dialog } = await openEditor(token, { team, language: 'cobol' });

		expect(dialog.getByLabelText('Language')).toHaveProperty('value', 'cobol');
		expect(dialog.queryByRole('switch')).toBeNull();
	});
});
