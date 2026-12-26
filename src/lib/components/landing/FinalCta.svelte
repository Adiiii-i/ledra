<script lang="ts">
	let {
		user,
		accessGranted = false
	}: { user: import('better-auth/types').User | null; accessGranted?: boolean } = $props();
	let hasAccess = $derived(Boolean(user || accessGranted));
</script>

<section class="py-16 text-center sm:py-28">
	<div class="mx-auto max-w-3xl px-4 sm:px-6">
		<h2 class="text-3xl font-medium tracking-tight text-white sm:text-6xl">Try Ledra now.</h2>
		<div class="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-10">
			<a href={hasAccess ? '/dashboard' : '/auth/login'} class="inline-flex min-h-[44px] items-center justify-center rounded-md bg-white px-6 py-3 text-sm font-medium transition hover:bg-zinc-200" style="color: black;">
				{hasAccess ? 'Open dashboard' : 'Open workspace'}
			</a>
			{#if !hasAccess}
				<a href="/access" class="inline-flex min-h-[44px] items-center justify-center rounded-md border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-white transition hover:bg-white/10">
					Enter access code
				</a>
			{/if}
		</div>
	</div>
</section>
