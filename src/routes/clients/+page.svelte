<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let saving = $state(false);

	function handleEnhance() {
		saving = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			saving = false;
			await update();
		};
	}
</script>

<svelte:head>
	<title>Clients — Ledra</title>
</svelte:head>

<div class="min-h-screen bg-black px-4 pt-24 pb-16 sm:px-8">
	<div class="mx-auto max-w-6xl space-y-8">
		<div class="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
			<div>
				<a href="/dashboard" class="text-xs text-zinc-400 hover:text-white">← Back to Dashboard</a>
				<h1 class="mt-2 text-3xl font-medium tracking-tight text-white">Client Master</h1>
				<p class="mt-1 text-sm text-zinc-400">
					Save client PAN, GSTIN, and TAN once — Ledra automatically injects them into every AI draft.
				</p>
			</div>
		</div>

		<div class="grid gap-8 lg:grid-cols-12">
			<!-- Add Client Form -->
			<div class="lg:col-span-5">
				<form
					method="post"
					action="?/createClient"
					use:enhance={handleEnhance}
					class="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-4"
				>
					<h2 class="text-base font-medium text-white">Add New Client</h2>

					{#if form?.message}
						<div class="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
							{form.message}
						</div>
					{/if}
					{#if form?.created}
						<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
							Client added to workspace.
						</div>
					{/if}

					<label class="block text-xs font-medium text-zinc-300">
						Client / Company Name *
						<input
							type="text"
							name="name"
							required
							placeholder="Acme Manufacturing Pvt Ltd"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
					</label>

					<div class="grid grid-cols-2 gap-3">
						<label class="block text-xs font-medium text-zinc-300">
							Entity Type
							<select
								name="entityType"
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
								value="FY 2025-26"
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
								placeholder="AABCA1234F"
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
							/>
						</label>
						<label class="block text-xs font-medium text-zinc-300">
							GSTIN
							<input
								type="text"
								name="gstin"
								placeholder="27AABCA1234F1Z5"
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
							/>
						</label>
						<label class="block text-xs font-medium text-zinc-300">
							TAN
							<input
								type="text"
								name="tan"
								placeholder="MUMA12345B"
								class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
							/>
						</label>
					</div>

					<label class="block text-xs font-medium text-zinc-300">
						Notes (Optional)
						<textarea
							name="notes"
							rows="2"
							placeholder="Retainer scope, assessment circle, etc."
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
						></textarea>
					</label>

					<button
						type="submit"
						disabled={saving}
						class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:opacity-60"
					>
						{saving ? 'Saving...' : 'Save Client'}
					</button>
				</form>
			</div>

			<!-- Client List -->
			<div class="lg:col-span-7 space-y-4">
				{#if data.clients.length === 0}
					<div class="rounded-2xl border border-dashed border-white/15 p-12 text-center">
						<p class="text-sm text-zinc-400">No clients added yet.</p>
						<p class="mt-1 text-xs text-zinc-500">Add your first client on the left to start organizing filings.</p>
					</div>
				{:else}
					{#each data.clients as client (client.id)}
						<div class="rounded-2xl border border-white/10 bg-zinc-900/50 p-5">
							<div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
								<div>
									<div class="flex items-center gap-2">
										<a href="/clients/{client.id}" class="text-base font-medium text-white hover:text-indigo-300">{client.name}</a>
										<span class="rounded bg-white/5 px-2 py-0.5 text-[10px] text-zinc-400">
											{client.entityType}
										</span>
										<a href="/clients/{client.id}" class="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-300 hover:bg-indigo-500/25">
											{data.docCounts[client.id] || 0} docs →
										</a>
									</div>
									<div class="mt-2 flex flex-wrap gap-3 text-xs text-zinc-400">
										<span>FY: <strong class="text-zinc-200">{client.financialYear}</strong></span>
										{#if client.pan}<span>PAN: <strong class="text-zinc-200">{client.pan}</strong></span>{/if}
										{#if client.gstin}<span>GSTIN: <strong class="text-zinc-200">{client.gstin}</strong></span>{/if}
										{#if client.tan}<span>TAN: <strong class="text-zinc-200">{client.tan}</strong></span>{/if}
									</div>
									{#if client.notes}
										<p class="mt-2 text-xs text-zinc-500">{client.notes}</p>
									{/if}
								</div>

								<form method="post" action="?/deleteClient" use:enhance>
									<input type="hidden" name="id" value={client.id} />
									<button
										type="submit"
										class="rounded-md border border-red-500/20 bg-red-500/5 px-2.5 py-1 text-xs text-red-400 hover:bg-red-500/15"
									>
										Remove
									</button>
								</form>
							</div>

							<div class="mt-4 flex flex-wrap gap-2 border-t border-white/5 pt-3">
								<a href="/draft-gst?clientId={client.id}" class="rounded-md bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
									+ GST Return
								</a>
								<a href="/draft-reply?clientId={client.id}" class="rounded-md bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
									+ Notice Reply
								</a>
								<a href="/draft-audit?clientId={client.id}" class="rounded-md bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
									+ Form 3CD
								</a>
								<a href="/draft-tds?clientId={client.id}" class="rounded-md bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
									+ TDS Return
								</a>
								<a href="/draft-mis?clientId={client.id}" class="rounded-md bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
									+ MIS Memo
								</a>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
</div>
