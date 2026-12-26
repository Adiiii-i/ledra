<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);

	function handleEnhance() {
		loading = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			loading = false;
			await update();
		};
	}
</script>

<svelte:head>
	<title>Early Access Gate — Ledra</title>
</svelte:head>

<section class="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 pt-24 pb-16 sm:px-6">
	<div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.16),transparent_60%)]"></div>

	<div class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900/75 p-8 text-center shadow-2xl backdrop-blur-xl">
		<div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-400">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6">
				<rect x="3" y="11" width="18" height="11" rx="2" />
				<path d="M7 11V7a5 5 0 0 1 10 0v4" />
			</svg>
		</div>

		<h1 class="mt-5 text-2xl font-medium tracking-tight text-white sm:text-3xl">
			Enter Special Access Code
		</h1>
		<p class="mt-2 text-sm text-zinc-400">
			Ledra's AI drafting workspaces are gated by invite code for public access. Enter your code or sign in with your firm account.
		</p>

		{#if form?.message}
			<div class="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-left text-xs text-red-300">
				{form.message}
			</div>
		{/if}

		<form method="post" use:enhance={handleEnhance} class="mt-6 space-y-4 text-left">
			<input type="hidden" name="next" value={data.next} />
			<label class="block text-xs font-medium tracking-wide text-zinc-400 uppercase">
				Invite / Access Code
				<input
					type="text"
					name="code"
					required
					autocomplete="off"
					placeholder="e.g. LEDRA-CA-2026"
					class="mt-2 block w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium uppercase tracking-widest text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
				/>
			</label>
			<button
				type="submit"
				disabled={loading}
				class="w-full rounded-lg bg-white px-4 py-3 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:opacity-60"
			>
				{loading ? 'Verifying...' : 'Unlock Workspace'}
			</button>
		</form>

		<div class="mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-zinc-400">
			<a href="/auth/login?next={encodeURIComponent(data.next)}" class="hover:text-white">
				Sign in with account →
			</a>
			<a href="/join-waitlist" class="hover:text-white">
				Request a code
			</a>
		</div>
	</div>
</section>
