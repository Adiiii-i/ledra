<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let saving = $state(false);

	const TYPE_LABELS: Record<string, string> = {
		notice_reply: 'Notice Reply',
		form_3cd: 'Form 3CD',
		gst_return: 'GST Return',
		tds_return: 'TDS Return',
		mis_memo: 'MIS Memo'
	};

	function handleEnhance() {
		saving = true;
		return async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) => {
			saving = false;
			await update({ reset: false });
		};
	}

	function formatDate(val: Date | string | number) {
		return new Date(val).toLocaleDateString('en-IN', {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		});
	}
</script>

<svelte:head>
	<title>{data.client.name} — Client Folder · Ledra</title>
</svelte:head>

<div class="min-h-screen bg-[#0c0c10] px-4 pt-24 pb-16 sm:px-8">
	<div class="mx-auto max-w-6xl space-y-8">
		<div class="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
			<div>
				<a href="/clients" class="text-xs text-zinc-400 hover:text-white">← Back to Clients</a>
				<div class="mt-2 flex flex-wrap items-center gap-2.5">
					<h1 class="text-3xl font-medium tracking-tight text-white">{data.client.name}</h1>
					<span class="rounded border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300">
						{data.client.entityType}
					</span>
				</div>
				<div class="mt-2 flex flex-wrap gap-4 text-xs text-zinc-400">
					<span>FY: <strong class="text-zinc-200">{data.client.financialYear}</strong></span>
					{#if data.client.pan}<span>PAN: <strong class="text-zinc-200">{data.client.pan}</strong></span>{/if}
					{#if data.client.gstin}<span>GSTIN: <strong class="text-zinc-200">{data.client.gstin}</strong></span>{/if}
					{#if data.client.tan}<span>TAN: <strong class="text-zinc-200">{data.client.tan}</strong></span>{/if}
				</div>
			</div>

			<div class="flex flex-wrap gap-2">
				<a href="/draft-gst?clientId={data.client.id}" class="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20">+ GST Return</a>
				<a href="/draft-audit?clientId={data.client.id}" class="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20">+ Form 3CD</a>
				<a href="/draft-reply?clientId={data.client.id}" class="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20">+ Notice Reply</a>
				<a href="/draft-tds?clientId={data.client.id}" class="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20">+ TDS Return</a>
				<a href="/draft-mis?clientId={data.client.id}" class="rounded-lg bg-white px-3 py-2 text-xs font-medium text-black hover:bg-zinc-200">+ MIS Memo</a>
			</div>
		</div>

		<div class="grid gap-8 lg:grid-cols-12">
			<!-- Client Profile Edit -->
			<div class="lg:col-span-5">
				<form
					method="post"
					action="?/updateClient"
					use:enhance={handleEnhance}
					class="rounded-2xl border border-white/10 bg-[#14141a] p-6 space-y-4"
				>
					<div class="flex items-center justify-between">
						<h2 class="text-base font-medium text-white">Client Profile</h2>
						{#if form?.saved}
							<span class="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Saved ✓</span>
						{/if}
					</div>

					{#if form?.message}
						<div class="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
							{form.message}
						</div>
					{/if}

					<label class="block text-xs font-medium text-zinc-300">
						Client Name *
						<input
							type="text"
							name="name"
							required
							value={data.client.name}
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
						/>
					</label>

					<div class="grid grid-cols-2 gap-3">
						<label class="block text-xs font-medium text-zinc-300">
							Entity Type
							<select
								name="entityType"
								value={data.client.entityType}
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
							>
								<option value="Private Limited">Private Limited</option>
								<option value="LLP">LLP</option>
								<option value="Partnership">Partnership</option>
								<option value="Proprietorship">Proprietorship</option>
								<option value="Individual">Individual</option>
							</select>
						</label>
						<label class="block text-xs font-medium text-zinc-300">
							Financial Year
							<input
								type="text"
								name="financialYear"
								value={data.client.financialYear}
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
							/>
						</label>
					</div>

					<div class="grid grid-cols-3 gap-3">
						<label class="block text-xs font-medium text-zinc-300">
							PAN
							<input
								type="text"
								name="pan"
								value={data.client.pan || ''}
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white focus:border-indigo-500 focus:outline-none"
							/>
						</label>
						<label class="block text-xs font-medium text-zinc-300">
							GSTIN
							<input
								type="text"
								name="gstin"
								value={data.client.gstin || ''}
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white focus:border-indigo-500 focus:outline-none"
							/>
						</label>
						<label class="block text-xs font-medium text-zinc-300">
							TAN
							<input
								type="text"
								name="tan"
								value={data.client.tan || ''}
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white focus:border-indigo-500 focus:outline-none"
							/>
						</label>
					</div>

					<label class="block text-xs font-medium text-zinc-300">
						Notes
						<textarea
							name="notes"
							rows="2"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
						>{data.client.notes || ''}</textarea>
					</label>

					<button
						type="submit"
						disabled={saving}
						class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-zinc-200 disabled:opacity-60"
					>
						{saving ? 'Saving...' : 'Update Client'}
					</button>
				</form>
			</div>

			<!-- Client Compliance Documents -->
			<div class="lg:col-span-7">
				<div class="rounded-2xl border border-white/10 bg-[#14141a]">
					<div class="border-b border-white/10 px-5 py-4 text-sm font-medium text-white">
						Compliance Filings & Drafts ({data.documents.length})
					</div>

					{#if data.documents.length === 0}
						<div class="p-12 text-center text-xs text-zinc-400">
							No documents filed for {data.client.name} yet. Use the quick buttons above to start a draft.
						</div>
					{:else}
						<div class="divide-y divide-white/5">
							{#each data.documents as doc (doc.id)}
								<div class="flex items-center justify-between gap-4 px-5 py-4">
									<div class="min-w-0">
										<div class="flex items-center gap-2">
											<a href="/documents/{doc.id}" class="truncate text-sm font-medium text-white hover:text-indigo-300">
												{doc.title}
											</a>
											<span class="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300">
												{TYPE_LABELS[doc.type] || doc.type}
											</span>
											<span class="rounded px-2 py-0.5 text-[10px] uppercase {doc.status === 'filed' ? 'bg-emerald-500/15 text-emerald-300' : doc.status === 'reviewed' ? 'bg-indigo-500/15 text-indigo-300' : 'bg-zinc-800 text-zinc-400'}">
												{doc.status}
											</span>
										</div>
										<div class="mt-1 text-xs text-zinc-500">
											{doc.filename} · {doc.wordCount} words · Updated {formatDate(doc.updatedAt)}
										</div>
									</div>
									<a
										href="/documents/{doc.id}"
										class="shrink-0 rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
									>
										Open Editor
									</a>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
