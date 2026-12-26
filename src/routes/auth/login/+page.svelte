<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let activeTab = $state<'signin' | 'signup' | 'code'>('signin');
	let loading = $state(false);
	let googleError = $state('');

	$effect(() => {
		if (form?.mode === 'signin' || form?.mode === 'signup' || form?.mode === 'code') {
			activeTab = form.mode;
		}
	});

	async function signInWithGoogle() {
		googleError = '';
		if (!data.googleEnabled) {
			googleError = 'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env (or use Email / Access Code below).';
			return;
		}
		loading = true;
		try {
			const res = await fetch('/api/auth/sign-in/social', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					provider: 'google',
					callbackURL: data.next || '/dashboard'
				})
			});
			const payload = await res.json().catch(() => ({}));
			if (payload?.url) {
				window.location.href = payload.url;
				return;
			}
			googleError = payload?.message || 'Google sign-in could not be started.';
		} catch {
			googleError = 'Network error starting Google sign-in.';
		} finally {
			loading = false;
		}
	}

	function handleEnhance() {
		loading = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			loading = false;
			await update();
		};
	}
</script>

<svelte:head>
	<title>Sign In — Ledra</title>
</svelte:head>

<section class="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 pt-24 pb-16 sm:px-6">
	<div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_60%)]"></div>

	<div class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900/70 p-8 shadow-2xl backdrop-blur-xl">
		<div class="text-center">
			<span class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-zinc-300">
				Ledra Workspace
			</span>
			<h1 class="mt-4 text-3xl font-medium tracking-tight text-white">
				{#if activeTab === 'signin'}
					Welcome back
				{:else if activeTab === 'signup'}
					Create your firm account
				{:else}
					Public Access Code
				{/if}
			</h1>
			<p class="mt-2 text-sm text-zinc-400">
				{#if activeTab === 'code'}
					Enter your special access code to unlock all 5 AI accounting workspaces instantly.
				{:else}
					Access your clients, saved drafts, tax audits, and compliance tools.
				{/if}
			</p>
		</div>

		<!-- Tabs -->
		<div class="mt-6 grid grid-cols-3 rounded-lg border border-white/10 bg-black/50 p-1 text-xs font-medium">
			<button
				type="button"
				onclick={() => (activeTab = 'signin')}
				class="rounded-md py-2 transition {activeTab === 'signin'
					? 'bg-white text-black'
					: 'text-zinc-400 hover:text-white'}"
			>
				Sign In
			</button>
			<button
				type="button"
				onclick={() => (activeTab = 'signup')}
				class="rounded-md py-2 transition {activeTab === 'signup'
					? 'bg-white text-black'
					: 'text-zinc-400 hover:text-white'}"
			>
				Sign Up
			</button>
			<button
				type="button"
				onclick={() => (activeTab = 'code')}
				class="rounded-md py-2 transition {activeTab === 'code'
					? 'bg-white text-black'
					: 'text-zinc-400 hover:text-white'}"
			>
				Access Code
			</button>
		</div>

		{#if form?.message || googleError}
			<div class="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
				{googleError || form?.message}
			</div>
		{/if}

		<!-- Google Auth Button -->
		<button
			type="button"
			disabled={loading}
			onclick={signInWithGoogle}
			class="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-60"
		>
			<svg viewBox="0 0 24 24" class="h-4 w-4">
				<path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/>
			</svg>
			Continue with Google
		</button>

		<div class="my-4 flex items-center gap-3 text-[11px] text-zinc-500">
			<div class="h-px flex-1 bg-white/10"></div>
			<span>OR</span>
			<div class="h-px flex-1 bg-white/10"></div>
		</div>

		{#if activeTab === 'signin'}
			<form method="post" action="?/signInEmail" use:enhance={handleEnhance} class="mt-6 space-y-4">
				<input type="hidden" name="next" value={data.next} />
				<label class="block text-sm font-medium text-zinc-300">
					Work Email
					<input
						type="email"
						name="email"
						required
						value={form?.email ?? ''}
						placeholder="ca@firm.in"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				<label class="block text-sm font-medium text-zinc-300">
					Password
					<input
						type="password"
						name="password"
						required
						placeholder="••••••••"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:opacity-60"
				>
					{loading ? 'Signing in...' : 'Sign in to workspace'}
				</button>
			</form>
		{:else if activeTab === 'signup'}
			<form method="post" action="?/signUpEmail" use:enhance={handleEnhance} class="mt-6 space-y-4">
				<input type="hidden" name="next" value={data.next} />
				<label class="block text-sm font-medium text-zinc-300">
					Full Name / Firm Name
					<input
						type="text"
						name="name"
						required
						value={form?.name ?? ''}
						placeholder="CA Aarav Mehta"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				<label class="block text-sm font-medium text-zinc-300">
					Email
					<input
						type="email"
						name="email"
						required
						value={form?.email ?? ''}
						placeholder="aarav@firm.in"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				<label class="block text-sm font-medium text-zinc-300">
					Password <span class="text-xs text-zinc-500">(min 8 chars)</span>
					<input
						type="password"
						name="password"
						required
						minlength="8"
						placeholder="••••••••"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				{#if !data.accessGranted}
					<label class="block text-sm font-medium text-zinc-300">
						Special Access Code
						<input
							type="text"
							name="accessCode"
							required
							placeholder="e.g. LEDRA-CA-2026"
							class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm uppercase tracking-wider text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
						/>
					</label>
				{/if}
				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:opacity-60"
				>
					{loading ? 'Creating account...' : 'Create account'}
				</button>
			</form>
		{:else}
			<form method="post" action="?/unlockWithCode" use:enhance={handleEnhance} class="mt-6 space-y-4">
				<input type="hidden" name="next" value={data.next} />
				<label class="block text-sm font-medium text-zinc-300">
					Special Access Code
					<input
						type="text"
						name="code"
						required
						placeholder="Enter code (e.g. LEDRA-CA-2026)"
						class="mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm uppercase tracking-wider text-white placeholder-zinc-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</label>
				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:opacity-60"
				>
					{loading ? 'Verifying...' : 'Unlock Ledra Workspace'}
				</button>
			</form>
		{/if}

		<div class="mt-6 border-t border-white/10 pt-5 text-center text-xs text-zinc-500">
			Don't have an access code yet?
			<a href="/join-waitlist" class="ml-1 font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline">
				Join the waitlist
			</a>
		</div>
	</div>
</section>
