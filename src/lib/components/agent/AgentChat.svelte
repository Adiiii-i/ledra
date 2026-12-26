<script lang="ts">
	import PdfUploader from './PdfUploader.svelte';

	export type ChatMessage = {
		role: 'user' | 'agent';
		content: string;
		timestamp: number;
		attachmentName?: string;
	};

	let {
		messages = [],
		onSend,
		loading = false,
		model = $bindable('GPT-4o'),
		mode = $bindable('Draft'),
	}: {
		messages: ChatMessage[];
		onSend: (text: string, pdfText?: string, pdfName?: string) => void;
		loading: boolean;
		model: string;
		mode: string;
	} = $props();

	const MODELS = ['GPT-4o', 'GPT-4o Mini', 'Claude 3.5'];
	const MODES = ['Draft', 'Review'];

	let inputText = $state('');
	let chatContainer: HTMLDivElement;
	let modelOpen = $state(false);
	let modeOpen = $state(false);
	let pendingPdfText = $state('');
	let pendingPdfName = $state('');

	function handleSend() {
		const text = inputText.trim();
		if (!text && !pendingPdfText) return;

		const finalText = pendingPdfName
			? `${text}\n\n[Attached: ${pendingPdfName}]`
			: text;

		onSend(finalText, pendingPdfText || undefined, pendingPdfName || undefined);
		inputText = '';
		pendingPdfText = '';
		pendingPdfName = '';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			handleSend();
		}
	}

	function handlePdfExtracted(text: string, filename: string) {
		pendingPdfText = text;
		pendingPdfName = filename;
	}

	function scrollToBottom() {
		if (chatContainer) {
			chatContainer.scrollTop = chatContainer.scrollHeight;
		}
	}

	$effect(() => {
		// Scroll to bottom whenever messages change
		if (messages.length > 0) {
			setTimeout(scrollToBottom, 50);
		}
	});

	function closeDropdowns(e: MouseEvent) {
		const target = e.target as HTMLElement;
		if (!target.closest('.dropdown')) {
			modelOpen = false;
			modeOpen = false;
		}
	}
</script>

<svelte:window on:click={closeDropdowns} />

<div class="agent-chat">
	<!-- Header -->
	<div class="chat-header">
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
		</svg>
		<span>Agent Chat</span>
	</div>

	<!-- Messages -->
	<div class="chat-messages" bind:this={chatContainer}>
		{#each messages as msg, i}
			<div class="message-group">
				<span class="message-role">
					{#if msg.role === 'agent'}
						<span class="agent-dot"></span>
					{/if}
					{msg.role === 'user' ? 'You' : 'Agent'}
				</span>
				<div class="message-bubble {msg.role}">
					{msg.content}
				</div>
			</div>

			{#if msg.role === 'user' && i < messages.length - 1 && messages[i + 1].role === 'agent'}
				<!-- Show thinking indicator between user message and agent response -->
			{/if}
		{/each}

		{#if loading}
			<div class="message-group">
				<span class="message-role thinking-label">
					Agent is thinking
					<span class="thinking-dots">
						<span class="dot"></span>
						<span class="dot"></span>
						<span class="dot"></span>
					</span>
				</span>
				<div class="thinking-bars">
					<div class="bar bar-1"></div>
					<div class="bar bar-2"></div>
					<div class="bar bar-3"></div>
				</div>
			</div>
		{/if}
	</div>

	<!-- Bottom Controls -->
	<div class="chat-controls">
		<!-- Dropdowns -->
		<div class="dropdowns-row">
			<div class="dropdown" class:open={modelOpen}>
				<button class="dropdown-trigger" onclick={() => { modelOpen = !modelOpen; modeOpen = false; }}>
					{model}
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
				</button>
				{#if modelOpen}
					<div class="dropdown-menu">
						{#each MODELS as m}
							<button class="dropdown-item" class:active={model === m} onclick={() => { model = m; modelOpen = false; }}>
								{m}
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<div class="dropdown" class:open={modeOpen}>
				<button class="dropdown-trigger" onclick={() => { modeOpen = !modeOpen; modelOpen = false; }}>
					{mode}
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
				</button>
				{#if modeOpen}
					<div class="dropdown-menu">
						{#each MODES as m}
							<button class="dropdown-item" class:active={mode === m} onclick={() => { mode = m; modeOpen = false; }}>
								{m}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<!-- Input Bar -->
		<div class="input-bar">
			{#if pendingPdfName}
				<div class="pdf-badge">
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
					{pendingPdfName}
					<button class="pdf-remove" onclick={() => { pendingPdfText = ''; pendingPdfName = ''; }}>×</button>
				</div>
			{/if}
			<div class="input-row">
				<PdfUploader onExtracted={handlePdfExtracted} />
				<input
					type="text"
					class="chat-input"
					placeholder="Type a message..."
					bind:value={inputText}
					onkeydown={handleKeydown}
					disabled={loading}
				/>
				<button class="send-btn" aria-label="Send message" onclick={handleSend} disabled={loading || (!inputText.trim() && !pendingPdfText)}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
						<path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
					</svg>
				</button>
			</div>
		</div>
	</div>
</div>

<style>
	.agent-chat {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--color-surface);
		border-right: 1px solid var(--color-border);
	}

	.chat-header {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 14px 16px;
		font-size: 13px;
		font-weight: 500;
		color: var(--color-text-secondary);
		border-bottom: 1px solid var(--color-border);
	}
	.chat-header svg {
		color: var(--color-text-muted);
	}

	.chat-messages {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 16px;
		scrollbar-width: none;
	}
	.chat-messages::-webkit-scrollbar { display: none; }

	.message-group {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.message-role {
		font-size: 11px;
		font-weight: 500;
		color: var(--color-text-muted);
		text-transform: capitalize;
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.agent-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--color-indigo-400);
	}

	.message-bubble {
		padding: 12px 14px;
		border-radius: 10px;
		font-size: 13px;
		line-height: 1.55;
		color: var(--color-text-secondary);
		max-width: 100%;
		word-wrap: break-word;
		white-space: pre-wrap;
	}

	.message-bubble.user {
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
	}

	.message-bubble.agent {
		background: var(--color-surface-overlay);
		border: 1px solid var(--color-border-subtle);
	}

	/* Thinking indicator */
	.thinking-label {
		color: var(--color-text-muted);
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.thinking-dots {
		display: inline-flex;
		gap: 3px;
		align-items: center;
	}

	.dot {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--color-indigo-400);
		animation: dotPulse 1.4s ease-in-out infinite;
	}
	.dot:nth-child(2) { animation-delay: 0.2s; }
	.dot:nth-child(3) { animation-delay: 0.4s; }

	@keyframes dotPulse {
		0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
		40% { opacity: 1; transform: scale(1); }
	}

	.thinking-bars {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 4px 0;
	}

	.bar {
		height: 8px;
		border-radius: 4px;
		background: linear-gradient(90deg, var(--color-surface-raised), var(--color-surface-overlay), var(--color-surface-raised));
		background-size: 200% 100%;
		animation: shimmer 1.8s ease-in-out infinite;
	}
	.bar-1 { width: 85%; }
	.bar-2 { width: 65%; }
	.bar-3 { width: 45%; }
	.bar-2 { animation-delay: 0.2s; }
	.bar-3 { animation-delay: 0.4s; }

	@keyframes shimmer {
		0% { background-position: 200% 0; }
		100% { background-position: -200% 0; }
	}

	/* Bottom controls */
	.chat-controls {
		padding: 12px 16px 16px;
		border-top: 1px solid var(--color-border);
	}

	.dropdowns-row {
		display: flex;
		gap: 8px;
		margin-bottom: 10px;
	}

	.dropdown {
		position: relative;
	}

	.dropdown-trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px;
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: 8px;
		color: var(--color-text-secondary);
		font-size: 13px;
		font-family: inherit;
		cursor: pointer;
		transition: border-color 0.15s;
	}
	.dropdown-trigger:hover {
		border-color: var(--color-border-subtle);
	}
	.dropdown-trigger svg {
		color: var(--color-text-muted);
		transition: transform 0.15s;
	}
	.dropdown.open .dropdown-trigger svg {
		transform: rotate(180deg);
	}

	.dropdown-menu {
		position: absolute;
		bottom: calc(100% + 4px);
		left: 0;
		min-width: 140px;
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: 8px;
		padding: 4px;
		z-index: 50;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
	}

	.dropdown-item {
		display: block;
		width: 100%;
		padding: 8px 12px;
		background: none;
		border: none;
		color: var(--color-text-muted);
		font-size: 13px;
		font-family: inherit;
		text-align: left;
		border-radius: 6px;
		cursor: pointer;
		transition: all 0.1s;
	}
	.dropdown-item:hover {
		background: var(--color-surface-overlay);
		color: var(--color-text-primary);
	}
	.dropdown-item.active {
		background: var(--color-indigo-900);
		color: var(--color-text-primary);
	}

	/* Input bar */
	.input-bar {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.pdf-badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		background: var(--color-indigo-900);
		border: 1px solid var(--color-indigo-600);
		border-radius: 6px;
		color: var(--color-text-primary);
		font-size: 11px;
		width: fit-content;
	}
	.pdf-remove {
		background: none;
		border: none;
		color: var(--color-text-muted);
		cursor: pointer;
		font-size: 14px;
		line-height: 1;
		padding: 0 2px;
	}
	.pdf-remove:hover { color: #f87171; }

	.input-row {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: 10px;
		padding: 4px 4px 4px 12px;
	}

	.chat-input {
		flex: 1;
		background: transparent;
		border: none;
		outline: none;
		color: var(--color-text-primary);
		font-size: 13px;
		font-family: inherit;
		padding: 8px 0;
	}
	.chat-input::placeholder {
		color: var(--color-text-muted);
	}
	.chat-input:disabled {
		opacity: 0.5;
	}

	.send-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		border-radius: 8px;
		border: none;
		background: var(--color-indigo-600);
		color: var(--color-text-primary);
		cursor: pointer;
		transition: opacity 0.15s, transform 0.1s;
		flex-shrink: 0;
	}
	.send-btn:hover:not(:disabled) {
		opacity: 0.9;
		transform: scale(1.03);
	}
	.send-btn:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
</style>
