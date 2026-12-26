<script lang="ts">
	import IntakePreview from './IntakePreview.svelte';
	import DraftingPreview from './DraftingPreview.svelte';
	import EditingPreview from './EditingPreview.svelte';
	import CompliancePreview from './CompliancePreview.svelte';
	import SecurityPreview from './SecurityPreview.svelte';

	let { fileName = 'Dashboard.tsx', variant = 'intake' }: { fileName?: string; variant?: string } = $props();

	let el = $state<HTMLElement>();
	let visible = $state(false);
	let previewScale = $state(1);

	const DESKTOP_W = 760;
	const DESKTOP_H = 475;

	$effect(() => {
		if (!el) return;
		const updateScale = () => {
			if (!el) return;
			previewScale = Math.min(1, el.clientWidth / DESKTOP_W);
		};
		updateScale();
		const ro = new ResizeObserver(updateScale);
		ro.observe(el);

		const observer = new IntersectionObserver(
			([entry]) => { if (entry.isIntersecting) visible = true; },
			{ threshold: 0.05 }
		);
		observer.observe(el);
		return () => {
			ro.disconnect();
			observer.disconnect();
		};
	});
</script>

<div
	bind:this={el}
	class="w-full overflow-hidden rounded-xl border border-white/10 bg-zinc-900/80 shadow-lg sm:rounded-2xl"
>
	<div class="flex h-10 items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/60 px-3 sm:h-11 sm:px-4">
		<div class="flex shrink-0 items-center gap-1.5">
			<div class="h-2.5 w-2.5 rounded-full bg-red-500/80 sm:h-3 sm:w-3"></div>
			<div class="h-2.5 w-2.5 rounded-full bg-yellow-500/80 sm:h-3 sm:w-3"></div>
			<div class="h-2.5 w-2.5 rounded-full bg-emerald-500/80 sm:h-3 sm:w-3"></div>
		</div>
		<div
			class="flex min-w-0 items-center gap-1.5 rounded-t border-x border-t border-white/10 bg-zinc-800/80 px-2.5 py-1 text-[11px] font-medium text-zinc-100 sm:ml-2 sm:px-3 sm:py-1.5 sm:text-xs"
		>
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="h-3.5 w-3.5 shrink-0 text-blue-400">
				<path
					d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"
					stroke-width="1.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<path d="M14 2v6h6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
			<span class="truncate">{fileName}</span>
			<span class="ml-1 hidden text-zinc-600 sm:inline">✕</span>
		</div>
		<div class="ml-auto flex shrink-0 items-center justify-end">
			<a
				href="/join-waitlist"
				class="shrink-0 whitespace-nowrap rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-black transition hover:bg-zinc-200 sm:px-3 sm:text-xs"
				style="color: black;"
			>
				Try Ledra
			</a>
		</div>
	</div>
	<div
		class="relative overflow-hidden bg-zinc-950/60"
		style={previewScale < 0.995
			? `height: ${Math.round(DESKTOP_H * previewScale)}px;`
			: 'aspect-ratio: 16 / 10;'}
	>
		<div
			class={previewScale < 0.995 ? 'relative' : 'h-full w-full'}
			style={previewScale < 0.995
				? `width: ${DESKTOP_W}px; height: ${DESKTOP_H}px; transform: scale(${previewScale}); transform-origin: top left;`
				: ''}
		>
			{#if visible}
				{#if variant === 'intake'}
					<IntakePreview />
				{:else if variant === 'drafting'}
					<DraftingPreview />
				{:else if variant === 'editing'}
					<EditingPreview />
				{:else if variant === 'compliance'}
					<CompliancePreview />
				{:else if variant === 'security'}
					<SecurityPreview />
				{/if}
			{/if}
		</div>
	</div>
</div>
