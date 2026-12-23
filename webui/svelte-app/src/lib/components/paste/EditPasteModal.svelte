<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import PrivacyToggle from '$lib/components/ui/PrivacyToggle.svelte';
	import { toast } from '$lib/stores/toast';
	import { updatePaste } from '$lib/api/pastes';
	import { toDateTimeLocal } from '$lib/utils/date';
	import { formatApiError } from '$lib/utils/errors';
	import { languages } from '$lib/utils/syntax';
	import type { Paste, PasteUpdate } from '$lib/types/paste';

	export let paste: Paste;
	export let token: string;
	export let onClose: () => void;
	export let onSaved: () => void;

	const initialExpires = paste.expires ? toDateTimeLocal(paste.expires) : '';
	// Pastes created through the API may use a language the UI does not list.
	const languageOptions = languages.includes(paste.language)
		? languages
		: [paste.language, ...languages];

	let language = paste.language;
	let expires = initialExpires;
	let isPublic = paste.public;
	let saving = false;
	let error = '';

	// Only changed fields are sent: the date input drops seconds, so sending
	// an untouched expiration back would shift it.
	$: changes = {
		...(language !== paste.language && { language }),
		...(isPublic !== paste.public && { public: isPublic }),
		...(expires !== initialExpires &&
			(expires ? { expires: new Date(expires).toISOString() } : { clear_expiration: true }))
	} as PasteUpdate;

	async function save() {
		saving = true;
		error = '';
		try {
			await updatePaste(paste.paste_id, changes, token);
			toast.show('Paste updated', 'success');
			onSaved();
		} catch (err) {
			error = formatApiError(err);
		} finally {
			saving = false;
		}
	}

	const fieldClass =
		'px-3 h-10 border rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600 text-sm';
</script>

<Modal show {onClose}>
	<form class="space-y-4" on:submit|preventDefault={save}>
		<h2 class="text-xl font-bold text-gray-900 dark:text-gray-100">
			Edit: <span class="text-blue-600 dark:text-blue-500">{paste.name}</span>
		</h2>

		{#if error}
			<div class="p-3 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 rounded-md">
				{error}
			</div>
		{/if}

		<label class="block space-y-1">
			<span class="text-sm text-gray-700 dark:text-gray-300">Language</span>
			<select bind:value={language} class="w-full {fieldClass}">
				{#each languageOptions as option}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</label>

		<div class="space-y-1">
			<label for="edit-expires" class="text-sm text-gray-700 dark:text-gray-300">Expires</label>
			<div class="flex gap-2">
				<input
					id="edit-expires"
					type="datetime-local"
					bind:value={expires}
					class="flex-1 {fieldClass}"
				/>
				<Button variant="secondary" disabled={!expires} on:click={() => (expires = '')}>Clear</Button>
			</div>
		</div>

		<!-- Team pastes are always private. -->
		{#if !paste.team}
			<PrivacyToggle bind:isPublic />
		{/if}

		<div class="flex justify-end gap-2">
			<Button variant="secondary" on:click={onClose}>Cancel</Button>
			<Button type="submit" disabled={saving || Object.keys(changes).length === 0}>
				{saving ? 'Saving...' : 'Save'}
			</Button>
		</div>
	</form>
</Modal>
