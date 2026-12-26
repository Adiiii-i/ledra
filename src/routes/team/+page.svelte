<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let submitting = $state(false);

	function handleEnhance(resetForm = true) {
		submitting = true;
		return async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) => {
			submitting = false;
			await update({ reset: resetForm });
		};
	}
</script>

<svelte:head>
	<title>CA Firm Team & RBAC — Ledra</title>
</svelte:head>

<div class="min-h-screen bg-[#0c0c10] px-4 pt-24 pb-16 sm:px-8">
	<div class="mx-auto max-w-4xl space-y-8">
		<div class="border-b border-white/10 pb-6">
			<a href="/dashboard" class="text-xs text-zinc-400 hover:text-white">← Back to Workspace</a>
			<h1 class="mt-2 text-3xl font-medium tracking-tight text-white">CA Firm & Team RBAC</h1>
			<p class="mt-1 text-sm text-zinc-400">
				Share clients and drafts across Partners, Managers, and Articles with Partner Sign-off controls.
			</p>
		</div>

		{#if form?.message}
			<div class="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
				{form.message}
			</div>
		{/if}

		{#if data.requiresAccount}
			<div class="rounded-2xl border border-white/10 bg-[#14141a] p-8 text-center">
				<h2 class="text-lg font-medium text-white">Sign in to manage a CA Firm</h2>
				<p class="mt-2 text-xs text-zinc-400">
					You are currently using a temporary Access Code session. Sign in with Google or Email to create a shared firm workspace.
				</p>
				<a
					href="/auth/login?next=/team"
					class="mt-5 inline-block rounded-lg bg-white px-5 py-2.5 text-xs font-medium text-black hover:bg-zinc-200"
				>
					Sign in / Continue with Google →
				</a>
			</div>
		{:else if !data.firm}
			<form
				method="post"
				action="?/createFirm"
				use:enhance={() => handleEnhance(true)}
				class="max-w-md rounded-2xl border border-white/10 bg-[#14141a] p-6 space-y-4"
			>
				<h2 class="text-base font-medium text-white">Create Your CA Firm Workspace</h2>
				<p class="text-xs text-zinc-400">
					Your existing clients and documents will automatically migrate into the shared firm workspace.
				</p>
				<label class="block text-xs font-medium text-zinc-300">
					Firm Name *
					<input
						type="text"
						name="name"
						required
						placeholder="Mehta & Associates, Chartered Accountants"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
					/>
				</label>
				<label class="block text-xs font-medium text-zinc-300">
					ICAI Firm Registration No. (FRN - Optional)
					<input
						type="text"
						name="frn"
						placeholder="123456W"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm uppercase text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
					/>
				</label>
				<button
					type="submit"
					disabled={submitting}
					class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-zinc-200 disabled:opacity-60"
				>
					{submitting ? 'Creating Firm...' : 'Create CA Firm'}
				</button>
			</form>
		{:else}
			<div class="rounded-2xl border border-white/10 bg-[#14141a] p-6">
				<div class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
					<div>
						<span class="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-indigo-300">
							Your Role: {data.role}
						</span>
						<h2 class="mt-2 text-xl font-medium text-white">{data.firm.name}</h2>
						{#if data.firm.frn}
							<p class="text-xs text-zinc-400">FRN: {data.firm.frn}</p>
						{/if}
					</div>
					<div class="text-xs text-zinc-400">
						{data.role === 'article'
							? 'Articles can Draft & Review; Partners approve Filed status.'
							: 'Partner Sign-off enabled for Filed status.'}
					</div>
				</div>

				{#if data.role === 'partner' || data.role === 'manager'}
					<form
						method="post"
						action="?/inviteMember"
						use:enhance={() => handleEnhance(true)}
						class="mt-5 flex flex-col gap-3 sm:flex-row"
					>
						<input
							type="email"
							name="email"
							required
							placeholder="article@firm.in"
							class="flex-1 rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
						<select
							name="role"
							class="rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
						>
							<option value="article">Article / Staff (Draft & Review)</option>
							<option value="manager">Manager (Can Mark Filed)</option>
							<option value="partner">Partner (Full Admin & Sign-off)</option>
						</select>
						<button
							type="submit"
							disabled={submitting}
							class="rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200"
						>
							Invite Member
						</button>
					</form>
				{/if}

				<div class="mt-6 divide-y divide-white/5">
					{#each data.members as member (member.id)}
						<div class="flex flex-wrap items-center justify-between gap-3 py-3">
							<div>
								<div class="text-sm font-medium text-white">{member.email}</div>
								<div class="text-[11px] text-zinc-500 uppercase">
									{member.role} · {member.status}
								</div>
							</div>

							{#if data.role === 'partner' && member.userId !== data.user?.id}
								<div class="flex items-center gap-2">
									<form method="post" action="?/updateRole" use:enhance class="flex items-center gap-1.5">
										<input type="hidden" name="memberId" value={member.id} />
										<select
											name="role"
											value={member.role}
											onchange={(e) => (e.currentTarget.form?.requestSubmit())}
											class="rounded border border-white/10 bg-black/40 px-2 py-1 text-xs text-zinc-200"
										>
											<option value="article">article</option>
											<option value="manager">manager</option>
											<option value="partner">partner</option>
										</select>
									</form>
									<form method="post" action="?/removeMember" use:enhance>
										<input type="hidden" name="memberId" value={member.id} />
										<button
											type="submit"
											class="rounded border border-red-500/20 px-2.5 py-1 text-xs text-red-400 hover:bg-red-500/10"
										>
											Remove
										</button>
									</form>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			</div>

			<!-- Firm Letterhead & Signatory Settings -->
			<form
				method="post"
				action="?/updateLetterhead"
				use:enhance={() => handleEnhance(false)}
				class="rounded-2xl border border-white/10 bg-[#14141a] p-6 space-y-4"
			>
				<div class="flex items-center justify-between border-b border-white/10 pb-3">
					<div>
						<h3 class="text-base font-medium text-white">Firm Letterhead & CA Signatory</h3>
						<p class="text-xs text-zinc-400">
							Automatically injected into every `.docx` export and Insert → CA Signature Block.
						</p>
					</div>
					{#if form?.letterheadSaved}
						<span class="rounded bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300">Saved ✓</span>
					{/if}
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<label class="block text-xs font-medium text-zinc-300">
						Partner / Signatory Name
						<input
							type="text"
							name="partnerName"
							value={data.firm.partnerName || ''}
							placeholder="CA Aarav Mehta"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
					</label>
					<label class="block text-xs font-medium text-zinc-300">
						ICAI Membership No.
						<input
							type="text"
							name="membershipNo"
							value={data.firm.membershipNo || ''}
							placeholder="145892"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
					</label>
					<label class="block text-xs font-medium text-zinc-300">
						FRN
						<input
							type="text"
							name="frn"
							value={data.firm.frn || ''}
							placeholder="123456W"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs uppercase text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
					</label>
					<label class="block text-xs font-medium text-zinc-300">
						Letterhead Subtitle / Tagline
						<input
							type="text"
							name="letterheadTagline"
							value={data.firm.letterheadTagline || ''}
							placeholder="Chartered Accountants"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
						/>
					</label>
				</div>

				<label class="block text-xs font-medium text-zinc-300">
					Office Address
					<input
						type="text"
						name="address"
						value={data.firm.address || ''}
						placeholder="402, Maker Chambers V, Nariman Point, Mumbai - 400021"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
					/>
				</label>

				{#if data.role === 'partner' || data.role === 'manager'}
					<button
						type="submit"
						disabled={submitting}
						class="rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-60"
					>
						{submitting ? 'Saving...' : 'Save Letterhead Settings'}
					</button>
				{/if}
			</form>
		{/if}
	</div>
</div>
