<script lang="ts">
	import type { User } from 'better-auth/types';
	import { page } from '$app/stores';

	let { user, accessGranted = false }: { user: User | null; accessGranted?: boolean } = $props();
	let showMobileNav = $state(false);
	let hasAccess = $derived(Boolean(user || accessGranted));

	let isWorkspaceRoute = $derived(
		['/dashboard', '/clients', '/documents', '/draft-', '/activity', '/team'].some((prefix) =>
			$page.url.pathname.startsWith(prefix)
		)
	);

	function closeMobileNav() {
		showMobileNav = false;
	}
</script>

<nav class="fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-white/10 bg-black/85 px-4 py-3 backdrop-blur-md sm:px-6">
	<div class="flex items-center gap-6">
		<a href={hasAccess ? '/dashboard' : '/'} class="flex items-center gap-2 text-sm font-semibold text-white">
			<img src="/favicon.png" alt="Ledra" class="h-5 w-5" />
			Ledra
		</a>

		{#if isWorkspaceRoute && hasAccess}
			<div class="hidden items-center gap-4 text-xs md:flex">
				<a href="/dashboard" class="transition {$page.url.pathname === '/dashboard' ? 'text-white font-medium' : 'text-zinc-400 hover:text-white'}">Workspace</a>
				<a href="/clients" class="transition {$page.url.pathname === '/clients' ? 'text-white font-medium' : 'text-zinc-400 hover:text-white'}">Clients</a>
				<a href="/team" class="transition {$page.url.pathname === '/team' ? 'text-white font-medium' : 'text-zinc-400 hover:text-white'}">Team</a>
				<a href="/activity" class="transition {$page.url.pathname === '/activity' ? 'text-white font-medium' : 'text-zinc-400 hover:text-white'}">Audit Logs</a>
				<span class="text-white/15">|</span>
				<a href="/draft-gst" class="transition {$page.url.pathname === '/draft-gst' ? 'text-amber-300 font-medium' : 'text-zinc-400 hover:text-white'}">GST</a>
				<a href="/draft-audit" class="transition {$page.url.pathname === '/draft-audit' ? 'text-sky-300 font-medium' : 'text-zinc-400 hover:text-white'}">Form 3CD</a>
				<a href="/draft-reply" class="transition {$page.url.pathname === '/draft-reply' ? 'text-indigo-300 font-medium' : 'text-zinc-400 hover:text-white'}">Notice Reply</a>
				<a href="/draft-tds" class="transition {$page.url.pathname === '/draft-tds' ? 'text-emerald-300 font-medium' : 'text-zinc-400 hover:text-white'}">TDS</a>
				<a href="/draft-mis" class="transition {$page.url.pathname === '/draft-mis' ? 'text-violet-300 font-medium' : 'text-zinc-400 hover:text-white'}">MIS</a>
			</div>
		{:else}
			<div class="hidden items-center gap-6 md:flex">
				<a href="/#features" class="text-sm text-zinc-300 transition hover:text-white">Features</a>
				<a href="/#benefits" class="text-sm text-zinc-300 transition hover:text-white">Benefits</a>
				<a href="/#pricing" class="text-sm text-zinc-300 transition hover:text-white">Pricing</a>
			</div>
		{/if}
	</div>

	<div class="hidden items-center gap-3 md:flex">
		{#if hasAccess}
			{#if !isWorkspaceRoute}
				<a href="/dashboard" class="text-sm text-zinc-300 hover:text-white">Dashboard</a>
				<a href="/clients" class="text-sm text-zinc-300 hover:text-white">Clients</a>
			{/if}
			{#if !user}
				<a href="/auth/login" class="text-xs text-zinc-400 hover:text-white">Sign in</a>
			{:else}
				<span class="text-xs text-zinc-400">{user.name}</span>
			{/if}
			<form method="post" action="/auth/login?/signOut">
				<button class="rounded-md bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-zinc-200" style="color: black;">
					{user ? 'Sign out' : 'Lock access'}
				</button>
			</form>
		{:else if $page.url.pathname === '/join-waitlist'}
			<a href="/" class="rounded-md bg-white px-3 py-1.5 text-sm font-medium transition hover:bg-zinc-200" style="color: black;">Back to home</a>
		{:else}
			<a href="/access" class="text-sm text-zinc-300 hover:text-white">Access Code</a>
			<a href="/auth/login" class="rounded-md bg-white px-3 py-1.5 text-sm font-medium transition hover:bg-zinc-200" style="color: black;">Try Ledra now</a>
		{/if}
	</div>

	<button
		type="button"
		onclick={() => (showMobileNav = !showMobileNav)}
		aria-label="Toggle navigation menu"
		aria-expanded={showMobileNav}
		class="inline-flex h-11 w-11 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white md:hidden"
	>
		{#if showMobileNav}
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
				<path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" />
			</svg>
		{:else}
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
				<path d="M3 12h18M3 6h18M3 18h18" stroke-linecap="round" />
			</svg>
		{/if}
	</button>
</nav>

{#if showMobileNav}
	<button
		type="button"
		onclick={closeMobileNav}
		aria-label="Close navigation menu"
		class="fixed inset-0 z-30 bg-black/80 md:hidden"
	></button>
	<div class="fixed inset-x-0 top-[57px] z-40 max-h-[calc(100vh-57px)] overflow-y-auto border-b border-white/10 bg-black/95 px-4 py-4 md:hidden">
		<div class="flex flex-col gap-1">
			{#if isWorkspaceRoute && hasAccess}
				<a href="/dashboard" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Workspace</a>
				<a href="/clients" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Clients</a>
				<a href="/team" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Team & RBAC</a>
				<a href="/activity" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Audit Logs</a>
				<div class="my-1.5 border-t border-white/10"></div>
				<a href="/draft-gst" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-amber-300 transition hover:bg-white/5">GST Return</a>
				<a href="/draft-audit" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-sky-300 transition hover:bg-white/5">Form 3CD</a>
				<a href="/draft-reply" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-indigo-300 transition hover:bg-white/5">Notice Reply</a>
				<a href="/draft-tds" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-emerald-300 transition hover:bg-white/5">TDS Return</a>
				<a href="/draft-mis" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-violet-300 transition hover:bg-white/5">Client MIS</a>
			{:else}
				<a href="/#features" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Features</a>
				<a href="/#benefits" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Benefits</a>
				<a href="/#pricing" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Pricing</a>
			{/if}
			<div class="my-2 border-t border-white/10"></div>
			{#if hasAccess}
				{#if !user}
					<a href="/auth/login" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Sign in</a>
				{:else}
					<div class="px-3 py-1.5 text-xs text-zinc-500">Signed in as {user.name}</div>
				{/if}
				<form method="post" action="/auth/login?/signOut">
					<button type="submit" class="flex min-h-[44px] w-full items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">
						{user ? 'Sign out' : 'Lock access'}
					</button>
				</form>
			{:else if $page.url.pathname === '/join-waitlist'}
				<a href="/" onclick={closeMobileNav} class="flex min-h-[44px] items-center justify-center rounded-md bg-white px-3 text-base font-medium transition hover:bg-zinc-200" style="color: black;">Back to home</a>
			{:else}
				<a href="/access" onclick={closeMobileNav} class="flex min-h-[44px] items-center rounded-md px-3 text-base text-zinc-300 transition hover:bg-white/5 hover:text-white">Access Code</a>
				<a href="/auth/login" onclick={closeMobileNav} class="flex min-h-[44px] items-center justify-center rounded-md bg-white px-3 text-base font-medium transition hover:bg-zinc-200" style="color: black;">Try Ledra now</a>
			{/if}
		</div>
	</div>
{/if}
